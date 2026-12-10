import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addNestedComment,
  addPostAward,
  computeControversyScore,
  computeVoteScore,
  countAllComments,
  sortForumPosts,
  toggleCommentVote,
  togglePostVote,
} from './forum';
import {
  generateStrangerReply,
  getStrangerOpener,
  normalizeInterests,
  pickStrangerMatch,
  STRANGER_PERSONAS,
} from './randomMatch';
import {
  FLUENT_EMOJI_LIST,
  getFluentEmojiEntry,
  getFluentEmojiUrls,
  normalizeEmojiKey,
  searchFluentEmojis,
} from '../data/fluentEmojis';
import {
  addStrangerToFriendsAndDm,
  createServerChannel,
  ensureSocialInitialized,
  saveForumPostToWorkspace,
} from './socialActions';
import { createStarterWorkspace } from '../data/seedData';
import { ForumPost } from '../types/social';

describe('Democratic Chat Forum Engine (forum.ts)', () => {
  const now = new Date('2026-12-01T12:00:00.000Z').getTime();

  const makePost = (overrides: Partial<ForumPost>): ForumPost => ({
    id: overrides.id || 'fp_1',
    channelId: 'ch_debates',
    authorId: 'user_me',
    title: overrides.title || 'Sample Post',
    content: overrides.content || 'Body text',
    flair: overrides.flair || 'Proposal',
    createdAt: overrides.createdAt || new Date(now - 3_600_000).toISOString(),
    upvotes: overrides.upvotes || [],
    downvotes: overrides.downvotes || [],
    awards: overrides.awards || [],
    comments: overrides.comments || [],
  });

  it('computes net vote scores and toggles up/down votes cleanly', () => {
    let post = makePost({ upvotes: ['u1', 'u2'], downvotes: ['u3'] });
    assert.equal(computeVoteScore(post.upvotes, post.downvotes), 1);

    // Upvote by new user
    post = togglePostVote(post, 'u4', 'up');
    assert.equal(computeVoteScore(post.upvotes, post.downvotes), 2);
    assert.ok(post.upvotes.includes('u4'));

    // Switch same user from upvote to downvote
    post = togglePostVote(post, 'u4', 'down');
    assert.equal(computeVoteScore(post.upvotes, post.downvotes), 0);
    assert.ok(!post.upvotes.includes('u4'));
    assert.ok(post.downvotes.includes('u4'));

    // Untoggle downvote
    post = togglePostVote(post, 'u4', 'down');
    assert.equal(computeVoteScore(post.upvotes, post.downvotes), 1);
    assert.ok(!post.downvotes.includes('u4'));
  });

  it('sorts posts by top, new, hot, and controversial accurately', () => {
    const pTopOld = makePost({
      id: 'p_top_old',
      createdAt: new Date(now - 72 * 3_600_000).toISOString(),
      upvotes: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
      downvotes: [],
    });
    const pNewLow = makePost({
      id: 'p_new_low',
      createdAt: new Date(now - 600_000).toISOString(),
      upvotes: ['1', '2'],
      downvotes: [],
    });
    const pControversial = makePost({
      id: 'p_controversial',
      createdAt: new Date(now - 4 * 3_600_000).toISOString(),
      upvotes: ['1', '2', '3', '4', '5', '6'],
      downvotes: ['7', '8', '9', '10', '11', '12'],
    });

    assert.ok(computeControversyScore(pControversial.upvotes, pControversial.downvotes) > 10);
    assert.equal(computeControversyScore(pTopOld.upvotes, pTopOld.downvotes), 0);

    const byTop = sortForumPosts([pNewLow, pControversial, pTopOld], 'top', now);
    assert.equal(byTop[0].id, 'p_top_old');

    const byNew = sortForumPosts([pTopOld, pControversial, pNewLow], 'new', now);
    assert.equal(byNew[0].id, 'p_new_low');

    const byControversial = sortForumPosts([pTopOld, pNewLow, pControversial], 'controversial', now);
    assert.equal(byControversial[0].id, 'p_controversial');

    const byHot = sortForumPosts([pTopOld, pControversial, pNewLow], 'hot', now);
    assert.equal(byHot.length, 3);
    assert.ok(byHot[0].id === 'p_top_old' || byHot[0].id === 'p_new_low');
  });

  it('supports infinitely nested comments, recursive counts, deep voting, and awards', () => {
    let tree = addNestedComment([], null, 'u1', 'Level 1 comment');
    const l1Id = tree[0].id;

    tree = addNestedComment(tree, l1Id, 'u2', 'Level 2 reply');
    const l2Id = tree[0].replies[0].id;

    tree = addNestedComment(tree, l2Id, 'u3', 'Level 3 deep reply');
    const l3Id = tree[0].replies[0].replies[0].id;

    assert.equal(countAllComments(tree), 3);

    tree = toggleCommentVote(tree, l3Id, 'u1', 'up');
    const deep = tree[0].replies[0].replies[0];
    assert.equal(computeVoteScore(deep.upvotes, deep.downvotes), 2);

    let post = makePost({ awards: [] });
    post = addPostAward(post, '🏆');
    post = addPostAward(post, '🏆');
    post = addPostAward(post, '🔥');
    assert.equal(post.awards.find((a) => a.emoji === '🏆')?.count, 2);
    assert.equal(post.awards.find((a) => a.emoji === '🔥')?.count, 1);
  });
});

describe('Random Match Engine (randomMatch.ts)', () => {
  it('normalizes interest tags cleanly', () => {
    assert.deepEqual(normalizeInterests([' #Design ', 'TYPOGRAPHY', 'design', '']), [
      'design',
      'typography',
    ]);
  });

  it('prioritizes personas with shared interests and respects excludeIds', () => {
    const first = pickStrangerMatch(['rust', 'typescript'], [], 0.1);
    assert.equal(first.persona.id, 'stranger_devon');
    assert.deepEqual(first.sharedInterests, ['rust', 'typescript']);

    const second = pickStrangerMatch(['rust', 'typescript'], ['stranger_devon'], 0.2);
    assert.notEqual(second.persona.id, 'stranger_devon');
    assert.ok(STRANGER_PERSONAS.some((p) => p.id === second.persona.id));
  });

  it('generates interest-aware openers and contextual replies', () => {
    const devon = STRANGER_PERSONAS.find((p) => p.id === 'stranger_devon')!;
    const opener = getStrangerOpener(devon, ['typescript'], 0);
    assert.ok(opener.includes('#typescript'));

    const cityReply = generateStrangerReply(devon, 'Where are you from?', ['typescript'], 0);
    assert.ok(cityReply.includes('Toronto'));

    const byeReply = generateStrangerReply(devon, 'Gotta go, bye!', [], 1);
    assert.ok(byeReply.toLowerCase().includes('add friend'));
  });
});

describe('3D Animated Fluent Emoji Dictionary (fluentEmojis.ts)', () => {
  it('contains >= 150 curated emojis and resolves variation selectors cleanly', () => {
    assert.ok(FLUENT_EMOJI_LIST.length >= 150, `Expected >=150 emojis, got ${FLUENT_EMOJI_LIST.length}`);
    assert.equal(normalizeEmojiKey('🗒️'), normalizeEmojiKey('🗒'));

    const ballot = getFluentEmojiUrls('🗳️');
    assert.ok(ballot);
    assert.ok(ballot.primary.startsWith('https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/'));
    assert.ok(ballot.mirror.startsWith('https://cdn.jsdelivr.net/gh/Tarikul-Islam-Anik/Animated-Fluent-Emojis@master/Emojis/'));
    assert.ok(ballot.primary.endsWith('.png'));

    const notepadWithoutVs = getFluentEmojiEntry('🗒');
    assert.ok(notepadWithoutVs);
    assert.equal(notepadWithoutVs.fileName, 'Spiral Notepad');

    const rocketSearch = searchFluentEmojis('rocket');
    assert.ok(rocketSearch.some((e) => e.char === '🚀'));
  });
});

describe('Social Upgrades Actions (socialActions.ts)', () => {
  it('creates a democratic channel, saves forum posts to Private OS, and adds matched strangers to DMs', () => {
    const base = ensureSocialInitialized(createStarterWorkspace());
    const atelier = base.social!.servers['srv_atelier'];
    assert.ok(atelier);
    assert.ok(atelier.channels.some((c) => c.type === 'democratic'));

    const catId = atelier.categories[0].id;
    const { state: s1, channel } = createServerChannel(base, {
      serverId: atelier.id,
      categoryId: catId,
      name: 'Feature Requests',
      type: 'democratic',
      topic: 'Vote on upcoming features',
    });
    assert.ok(channel);
    assert.equal(channel.type, 'democratic');
    assert.equal(channel.icon, '🗳️');
    assert.ok(Array.isArray(s1.social!.forumPosts[channel.id]));

    const seededDebates = Object.values(s1.social!.forumPosts).flat();
    assert.ok(seededDebates.length >= 3);
    const targetPost = seededDebates[0];

    const { state: s2, targetPageTitle } = saveForumPostToWorkspace(s1, targetPost);
    assert.ok(targetPageTitle.length > 0);
    const savedPage = Object.values(s2.pages).find((p) =>
      p.blocks.some((b) => b.type === 'callout' && b.content.includes(targetPost.title))
    );
    assert.ok(savedPage);

    const sora = STRANGER_PERSONAS[0];
    const { state: s3, dmId } = addStrangerToFriendsAndDm(s2, sora, [
      { sender: 'stranger', content: 'Hello from Kyoto!', createdAt: new Date().toISOString() },
      { sender: 'me', content: 'Hey Sora!', createdAt: new Date().toISOString() },
    ]);
    assert.ok(dmId);
    assert.ok(s3.social!.users[sora.id]);
    assert.ok(s3.social!.dms[dmId]);
    assert.equal(s3.social!.messages[dmId].length, 2);
  });
});
