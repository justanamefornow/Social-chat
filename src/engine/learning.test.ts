import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  LEARNING_SUBJECT_CATALOG,
  PROPOSAL_MAX_CHARS,
  addLearningComment,
  buildNotionProposalPayload,
  buildWikiGraph3D,
  buildWikiGraphLayout,
  computeDisciplineProgress,
  computeFocusAnglesFor3DNode,
  countLearningComments,
  doesArticleMatchSubjects,
  formatProposalAsMarkdown,
  generateCosmosStars,
  prioritizeDisciplinesBySubjects,
  project3DPoint,
  reorderListItems,
  resolveMatchingDisciplinesForSubjects,
  rotate3DPoint,
  toggleLearningCommentReaction,
  validateProposalInput,
} from './learning';
import {
  collectPublicDeliberativePosts,
  computePollSummary,
  toggleForumPollVote,
} from './forum';
import { createSeededLearningState } from '../data/learningSeedData';
import { createStarterWorkspace } from '../data/seedData';
import {
  canEditServerWebsite,
  deleteStatusHistoryEntry,
  ensureSocialInitialized,
  recordUserStatus,
} from './socialActions';
import { ForumPost, LearningProposal } from '../types/social';

describe('Official Learning, WikiGraph & Proposal Pipeline Engine', () => {
  it('computes accurate discipline progress across courses (lessons) and wiki articles', () => {
    const learning = createSeededLearningState();
    const phil = computeDisciplineProgress(
      learning.items,
      'philosophy',
      learning.completedLessonIds
    );
    assert.ok(phil.total >= 5, 'Philosophy should include nested lessons and wiki articles');
    assert.ok(phil.completed >= 1, 'Seeded progress should include at least 1 completed unit');
    assert.equal(phil.percent, Math.round((phil.completed / phil.total) * 100));

    // Completing all units yields 100%
    const allIds: string[] = [];
    for (const item of learning.items) {
      if (item.disciplineId !== 'philosophy') continue;
      if (item.lessons && item.lessons.length > 0) {
        allIds.push(...item.lessons.map((l) => l.id));
      } else {
        allIds.push(item.id);
      }
    }
    const full = computeDisciplineProgress(learning.items, 'philosophy', allIds);
    assert.equal(full.percent, 100);
    assert.equal(full.completed, full.total);
  });

  it('builds a 6-discipline Starry Cosmos WikiGraph with hubs, orbiting nodes, cross-edges, and deterministic stars', () => {
    const learning = createSeededLearningState();
    const graph = buildWikiGraphLayout(learning.disciplines, learning.items);

    const hubs = graph.nodes.filter((n) => n.kind === 'hub');
    const contentNodes = graph.nodes.filter((n) => n.kind === 'course' || n.kind === 'wiki');
    const orbitEdges = graph.edges.filter((e) => e.kind === 'orbit');
    const crossEdges = graph.edges.filter((e) => e.kind === 'cross');

    assert.equal(hubs.length, 6);
    assert.ok(hubs.some((h) => h.disciplineId === 'history_culture'));
    assert.ok(hubs.some((h) => h.disciplineId === 'design_craft'));
    assert.ok(contentNodes.length >= 20, `Expected >= 20 content nodes, got ${contentNodes.length}`);
    assert.equal(orbitEdges.length, contentNodes.length);
    assert.ok(crossEdges.length >= 12, 'Should include cross-disciplinary WikiGraph edges');

    const starsA = generateCosmosStars(180, 42);
    const starsB = generateCosmosStars(180, 42);
    assert.equal(starsA.length, 180);
    assert.deepEqual(starsA, starsB, 'Procedural cosmos stars must be deterministic');
    assert.ok(starsA.every((s) => s.r >= 0.6 && s.r <= 2.1 && s.opacity >= 0.15 && s.opacity <= 0.8));
  });

  it('validates proposal constraints including 50,000-character limit and mandatory sources', () => {
    const emptyRes = validateProposalInput({
      proposalType: 'update_existing',
      targetTitle: '   ',
      bodyMarkdown: 'Too short',
      sources: [],
    });
    assert.equal(emptyRes.valid, false);
    assert.ok(emptyRes.errors.length >= 2);

    const noSourceRes = validateProposalInput({
      proposalType: 'adapt_section',
      targetTitle: 'Add Virtue Epistemology Module',
      bodyMarkdown: 'This section expands epistemology with Sosa and Zagzebski on intellectual virtues.',
      sources: [{ id: 's1', title: '   ', reference: '', note: '' }],
    });
    assert.equal(noSourceRes.valid, false);
    assert.match(noSourceRes.errors.join(' '), /source/i);

    const tooLongRes = validateProposalInput({
      proposalType: 'new_course_article',
      targetTitle: 'Massive Treatise',
      bodyMarkdown: 'a'.repeat(PROPOSAL_MAX_CHARS + 1),
      sources: [{ id: 's1', title: 'SEP', reference: 'https://plato.stanford.edu', note: '' }],
    });
    assert.equal(tooLongRes.valid, false);
    assert.match(tooLongRes.errors.join(' '), /50,000/);

    const ok = validateProposalInput({
      proposalType: 'adapt_section',
      targetTitle: 'Add Virtue Epistemology Module',
      bodyMarkdown: 'A rigorous expansion covering reliabilism, responsibilism, and epistemic humility.',
      sources: [
        {
          id: 's1',
          title: 'Stanford Encyclopedia of Philosophy — Virtue Epistemology',
          reference: 'https://plato.stanford.edu/entries/epistemology-virtue/',
          note: 'Primary overview',
        },
      ],
    });
    assert.equal(ok.valid, true);
    assert.equal(ok.errors.length, 0);
  });

  it('formats proposal Markdown and chunks long bodies into Notion v1 paragraph blocks', () => {
    const longBody = Array.from(
      { length: 4 },
      (_, i) => `Section ${i + 1}: ` + 'x'.repeat(1850)
    ).join('\n\n');

    const proposal: LearningProposal = {
      id: 'prop_test_1',
      proposalType: 'adapt_section',
      disciplineId: 'philosophy',
      targetItemId: 'wiki_epistemology',
      targetTitle: 'Expand Foundationalism vs Coherentism',
      bodyMarkdown: longBody,
      sources: [
        {
          id: 'src_1',
          title: 'BonJour, The Structure of Empirical Knowledge (1985)',
          reference: 'Harvard University Press',
          note: 'Ch. 2–5',
        },
      ],
      authorName: 'Alex Rivera',
      createdAt: '2026-12-01T12:00:00.000Z',
      status: 'Local Queue Only',
    };

    const md = formatProposalAsMarkdown(proposal, 'Philosophy');
    assert.match(md, /# Expand Foundationalism vs Coherentism/);
    assert.match(md, /## Sources & Citations/);
    assert.match(md, /BonJour, The Structure of Empirical Knowledge/);

    const payload = buildNotionProposalPayload(proposal, 'db_inbox_123', 'Philosophy') as {
      parent: { database_id: string };
      children: Array<{ type: string; paragraph?: { rich_text: Array<{ text: { content: string } }> } }>;
    };
    assert.equal(payload.parent.database_id, 'db_inbox_123');

    const bodyParagraphs = payload.children.filter((c) => c.type === 'paragraph');
    assert.ok(bodyParagraphs.length >= 4, 'Long 7k+ body must split into <=1900-char Notion paragraph blocks');
    for (const block of bodyParagraphs) {
      const len = block.paragraph?.rich_text[0]?.text.content.length || 0;
      assert.ok(len <= 1900, `Each Notion rich_text chunk must stay <=1900 chars, got ${len}`);
    }
  });

  it('supports live deliberative poll voting, quorum calculation, and public deliberative feed collection', () => {
    const samplePost: ForumPost = {
      id: 'fpost_poll_test',
      channelId: 'ch_test',
      authorId: 'u_me',
      title: 'Adopt quarterly public roadmap audits?',
      content: 'Proposal to publish quarterly audits on the server website.',
      flair: 'Proposal',
      createdAt: '2026-12-02T10:00:00.000Z',
      upvotes: ['u_me'],
      downvotes: [],
      awards: [],
      comments: [],
      poll: {
        question: 'Should we publish quarterly public roadmap audits?',
        quorum: 3,
        options: [
          { id: 'opt_a', label: 'Yes — quarterly', votes: ['u_1', 'u_2'] },
          { id: 'opt_b', label: 'No — annually', votes: [] },
        ],
      },
    };

    const before = computePollSummary(samplePost.poll!);
    assert.equal(before.totalVotes, 2);
    assert.equal(before.quorumReached, false);

    // User votes for option B -> reaches quorum of 3
    const voted = toggleForumPollVote(samplePost, 'opt_b', 'u_me');
    const afterVote = computePollSummary(voted.poll!);
    assert.equal(afterVote.totalVotes, 3);
    assert.equal(afterVote.quorumReached, true);
    assert.equal(afterVote.options[0].percent, 67);
    assert.equal(afterVote.options[1].percent, 33);

    // Switching vote to option A moves u_me without double-counting
    const switched = toggleForumPollVote(voted, 'opt_a', 'u_me');
    const afterSwitch = computePollSummary(switched.poll!);
    assert.equal(afterSwitch.totalVotes, 3);
    assert.equal(afterSwitch.options[0].count, 3);
    assert.equal(afterSwitch.options[1].count, 0);

    // Clicking option A again retracts vote
    const retracted = toggleForumPollVote(switched, 'opt_a', 'u_me');
    assert.equal(computePollSummary(retracted.poll!).totalVotes, 2);

    // Public deliberative feed collection respects channel.isPublic
    const ws = ensureSocialInitialized(createStarterWorkspace());
    const publicEntries = collectPublicDeliberativePosts(ws.social);
    assert.ok(publicEntries.length >= 2, 'Seeded public democratic channels should surface in global feed');

    // Marking all democratic channels private hides them from public collection
    const privateSocial = structuredClone(ws.social!);
    for (const sid of privateSocial.serverOrder) {
      privateSocial.servers[sid].channels = privateSocial.servers[sid].channels.map((ch) =>
        ch.type === 'democratic' ? { ...ch, isPublic: false } : ch
      );
    }
    assert.equal(collectPublicDeliberativePosts(privateSocial).length, 0);
  });

  it('enforces EDIT_SERVER_WEBSITE role permissions and hydrates legacy workspace states cleanly', () => {
    const seeded = createStarterWorkspace();
    const legacy = structuredClone(seeded);
    if (legacy.social) {
      const mutableSocial = legacy.social as unknown as Record<string, unknown>;
      delete mutableSocial.learning;
      delete mutableSocial.feedPosts;
      delete mutableSocial.statuses;
      delete mutableSocial.aboutTrajectory;
      // Strip websitePageId on first server to test backward-compatible hydration
      const firstId = legacy.social.serverOrder[0];
      if (firstId && legacy.social.servers[firstId]) {
        delete (legacy.social.servers[firstId] as unknown as Record<string, unknown>).websitePageId;
      }
    }

    const migrated = ensureSocialInitialized(legacy);
    assert.ok(migrated.social);
    assert.equal(migrated.social.learning.disciplines.length, 6);
    assert.ok(migrated.social.feedPosts.length >= 3);
    assert.ok(migrated.social.statuses.length >= 3);
    assert.ok(migrated.social.aboutTrajectory.milestones.length >= 3);

    const server = migrated.social.servers[migrated.social.serverOrder[0]];
    assert.ok(server.websitePageId, 'Hydration should ensure every server has a websitePageId');
    assert.ok(migrated.pages[server.websitePageId!], 'Website page must exist in workspace pages');

    // Owner always has permission
    assert.equal(canEditServerWebsite(server, server.ownerId), true);
    // Role with EDIT_SERVER_WEBSITE has permission
    const adminRole = server.roles.find((r) => r.permissions.includes('EDIT_SERVER_WEBSITE'));
    assert.ok(adminRole, 'Seeded server should include an EDIT_SERVER_WEBSITE role');
    const customServer = {
      ...server,
      memberRoles: { ...server.memberRoles, u_editor: [adminRole!.id], u_guest: [] },
    };
    assert.equal(canEditServerWebsite(customServer, 'u_editor'), true);
    assert.equal(canEditServerWebsite(customServer, 'u_guest'), false);
  });

  it('projects True 3D WikiGraph constellation nodes with perspective depth and focus-orbit angles', () => {
    const learning = createSeededLearningState();
    const graph3d = buildWikiGraph3D(learning.disciplines, learning.items);

    const hubs = graph3d.nodes.filter((n) => n.kind === 'hub');
    assert.equal(hubs.length, 6);
    assert.ok(graph3d.nodes.length >= 26);

    for (const node of graph3d.nodes) {
      assert.ok(Number.isFinite(node.x) && Number.isFinite(node.y) && Number.isFinite(node.z));
    }

    // Perspective projection scales closer (+z) nodes larger than distant (-z) nodes
    const near = project3DPoint(0, 0, 220, 0, 0, 1, 600, 400);
    const far = project3DPoint(0, 0, -220, 0, 0, 1, 600, 400);
    assert.ok(near.scale > far.scale, 'Closer 3D node must project larger than distant node');
    assert.ok(near.opacity > far.opacity, 'Closer 3D node must have higher depth opacity');

    // Focusing any node rotates it cleanly to the front (+Z, near center X/Y)
    const sampleNode = graph3d.nodes.find((n) => n.kind !== 'hub')!;
    const { yaw, pitch } = computeFocusAnglesFor3DNode(sampleNode.x, sampleNode.y, sampleNode.z);
    const rotated = rotate3DPoint(sampleNode.x, sampleNode.y, sampleNode.z, yaw, pitch);
    assert.ok(rotated.z > 0, `Focused node should rotate to front (+z), got z=${rotated.z}`);
    assert.ok(Math.abs(rotated.x) < 1e-4, `Focused node should center on X, got x=${rotated.x}`);
    assert.ok(Math.abs(rotated.y) < 1e-4, `Focused node should center on Y, got y=${rotated.y}`);
  });

  it('supports nested Learning comment threads, reactions, and recursive counting', () => {
    const initial = createSeededLearningState().comments || {};
    const targetId = 'learn_epistemology';
    const beforeCount = countLearningComments(initial[targetId] || []);
    assert.ok(beforeCount >= 2, 'Seeded learning item should include starter discussion comments');

    const afterRoot = addLearningComment(
      initial[targetId] || [],
      null,
      'u_me',
      'How does Bayesian updating handle zero-prior hypotheses?',
      '2026-12-02T16:00:00.000Z'
    );
    assert.equal(countLearningComments(afterRoot), beforeCount + 1);
    const rootId = afterRoot[0].id;

    const afterReply = addLearningComment(
      afterRoot,
      rootId,
      'u_maya',
      'Cromwell’s rule advises avoiding strict 0 or 1 priors for empirical claims.',
      '2026-12-02T16:05:00.000Z'
    );
    assert.equal(countLearningComments(afterReply), beforeCount + 2);
    const replyId = afterReply[0].replies[0].id;

    // Toggle reaction on nested reply
    const reacted = toggleLearningCommentReaction(afterReply, replyId, '💡', 'u_me');
    assert.equal(reacted[0].replies[0].reactions.length, 1);
    assert.equal(reacted[0].replies[0].reactions[0].emoji, '💡');

    // Toggling again removes reaction
    const unreacted = toggleLearningCommentReaction(reacted, replyId, '💡', 'u_me');
    assert.equal(unreacted[0].replies[0].reactions.length, 0);
  });

  it('records, deduplicates, and deletes timestamped user Status History entries', () => {
    const ws = ensureSocialInitialized(createStarterWorkspace());
    const social = ws.social!;
    const me = social.users[social.currentUserId];
    const beforeLen = me.statusHistory?.length || 0;
    assert.ok(beforeLen >= 1, 'Hydration should seed starter status history');

    const updated = recordUserStatus(me, '🌌 Deep work on 3D WikiGraph', '2026-12-02T16:10:00.000Z');
    assert.equal(updated.customStatus, '🌌 Deep work on 3D WikiGraph');
    assert.equal(updated.statusHistory!.length, beforeLen + 1);
    assert.equal(updated.statusHistory![0].text, '🌌 Deep work on 3D WikiGraph');

    // Recording same status deduplicates cleanly
    const deduped = recordUserStatus(updated, '🌌 Deep work on 3D WikiGraph', '2026-12-02T16:12:00.000Z');
    assert.equal(deduped.statusHistory!.length, beforeLen + 1);

    // Deleting the newest entry removes it cleanly
    const newestId = deduped.statusHistory![0].id;
    const deleted = deleteStatusHistoryEntry(deduped, newestId);
    assert.equal(deleted.statusHistory!.length, beforeLen);
    assert.ok(!deleted.statusHistory!.some((e) => e.id === newestId));
  });

  it('maps Learning subject interests to disciplines, prioritizes matching courses, and reorders schema items safely', () => {
    const learning = createSeededLearningState();
    assert.equal(LEARNING_SUBJECT_CATALOG.length, 9);

    const matched = resolveMatchingDisciplinesForSubjects(['Stoicism', 'Design & Craft']);
    assert.equal(matched.has('philosophy'), true);
    assert.equal(matched.has('design_craft'), true);
    assert.equal(matched.has('law_politics'), false);

    const prioritized = prioritizeDisciplinesBySubjects(learning.disciplines, ['Design & Craft']);
    assert.equal(prioritized[0].id, 'design_craft', 'Selected subject discipline must float to the top');

    const designItem = learning.items.find((i) => i.disciplineId === 'design_craft')!;
    const lawItem = learning.items.find((i) => i.disciplineId === 'law_politics')!;
    assert.equal(doesArticleMatchSubjects(designItem, ['Design & Craft']), true);
    assert.equal(doesArticleMatchSubjects(lawItem, ['Design & Craft']), false);

    // Pure list reordering helper for Database properties & views
    const reordered = reorderListItems(['title', 'status', 'priority', 'due'], 3, 1);
    assert.deepEqual(reordered, ['title', 'due', 'status', 'priority']);
    // Out-of-bounds indices leave list intact
    assert.deepEqual(reorderListItems(['a', 'b'], -1, 1), ['a', 'b']);
  });

  it('autofills inclusive learning metrics from optional age and ranks without locking out other levels', async () => {
    const {
      addLearningTag,
      autofillLearnerMetricsFromAge,
      rankAndFilterLearningItems,
      removeLearningTag,
    } = await import('./learning');

    const learning = createSeededLearningState();

    // Tag add/remove normalization and deduplication
    const t1 = addLearningTag(['philosophy'], '  #Design  ');
    assert.deepEqual(t1, ['philosophy', 'design']);
    assert.deepEqual(addLearningTag(t1, 'DESIGN'), ['philosophy', 'design']);
    assert.deepEqual(removeLearningTag(t1, 'philosophy'), ['design']);

    // Age autofill gently suggests starter metrics while keeping strictFilter false
    const teenMetrics = autofillLearnerMetricsFromAge(14);
    assert.equal(teenMetrics.age, 14);
    assert.equal(teenMetrics.depth, 'Foundational');
    assert.equal(teenMetrics.sessionLength, 'quick');
    assert.equal(teenMetrics.paceStyle, 'plain');
    assert.equal(teenMetrics.strictFilter, false);
    assert.equal(teenMetrics.autofilledFromAge, true);

    const adultMetrics = autofillLearnerMetricsFromAge(34);
    assert.equal(adultMetrics.age, 34);
    assert.equal(adultMetrics.depth, 'any');
    assert.equal(adultMetrics.strictFilter, false);

    // Non-discriminatory default keeps ALL items accessible while ranking matching tags/levels first
    const rankedInclusive = rankAndFilterLearningItems(learning.items, {
      selectedTags: ['design'],
      metrics: teenMetrics,
    });
    assert.equal(rankedInclusive.length, learning.items.length, 'Inclusive mode must never hide other levels');
    assert.equal(rankedInclusive[0].item.disciplineId, 'design_craft', 'Matching interest must rank first');

    // Optional strict filter narrows cleanly when explicitly opted in
    const rankedStrict = rankAndFilterLearningItems(learning.items, {
      selectedTags: ['design'],
      metrics: { ...teenMetrics, strictFilter: true },
    });
    assert.ok(rankedStrict.length > 0 && rankedStrict.length < learning.items.length);
    assert.ok(rankedStrict.every((r) => r.matchedTags.includes('design')));
  });
});



