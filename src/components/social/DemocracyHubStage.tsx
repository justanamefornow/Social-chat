import React, { useMemo, useState } from 'react';
import {
  ArrowBigDown,
  ArrowBigUp,
  ArrowLeft,
  BadgeCheck,
  Check,
  FileText,
  Flag,
  Landmark,
  Layers,
  Lightbulb,
  MessageSquare,
  Plus,
  Repeat2,
  Scale,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
  Vote,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../store/WorkspaceContext';
import {
  CommentStance,
  DemocracyState,
  PolicyCategory,
  PolicyItemKind,
  PolicyWallItem,
} from '../../types/social';
import {
  addPolicyComment,
  addPoliticalThreadComment,
  computePeopleMandate,
  computePolicyScore,
  createPoliticalParty,
  createVerifiedPoliticalThread,
  getPartyWallItems,
  POLICY_CATEGORIES,
  publishPolicyWallItem,
  repostPolicyToSupport,
  togglePartyMembership,
  togglePolicyVote,
  togglePoliticalThreadVote,
} from '../../engine/democracy';
import { createSeededDemocracyState } from '../../data/broadcastDemocracySeedData';
import { formatRelativeTime } from '../../engine/socialActions';
import { DemocraticVotingView } from './DemocraticVotingView';
import { uid } from '../../utils/id';

const PARTY_COLORS = [
  '#2563eb',
  '#7c3aed',
  '#059669',
  '#dc2626',
  '#d97706',
  '#0891b2',
];

const PARTY_EMBLEMS = ['🏛️', '🌿', '⚡', '🤝', '🌍', '⚖️', '🛠️', '☀️'];

const KIND_META: Record<
  PolicyItemKind,
  { label: string; short: string; icon: React.FC<{ size?: number }>; badgeClass: string }
> = {
  package: {
    label: 'Policy Package',
    short: 'Package',
    icon: Layers,
    badgeClass: 'bg-blue-500/12 text-blue-600 dark:text-blue-400 border-blue-500/25',
  },
  policy: {
    label: 'Policy',
    short: 'Policy',
    icon: FileText,
    badgeClass: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
  },
  idea: {
    label: 'Policy Idea',
    short: 'Idea',
    icon: Lightbulb,
    badgeClass: 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/25',
  },
};

export const DemocracyHubStage: React.FC = () => {
  const { state, updateSocial, showToast } = useWorkspace();
  const social = state.social;
  const democracy: DemocracyState = social?.democracy || createSeededDemocracyState();
  const currentUserId = social?.currentUserId || 'usr_me';
  const currentUser = social?.users[currentUserId];
  const currentUserName = currentUser?.displayName || 'Alex Rivera';

  const [searchQuery, setSearchQuery] = useState('');
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [commentStances, setCommentStances] = useState<Record<string, CommentStance>>({});
  const [wallFilter, setWallFilter] = useState<'all' | PolicyItemKind | 'reposts'>('all');
  const [repostMenuForId, setRepostMenuForId] = useState<string | null>(null);

  // Create Party Modal
  const [partyModalOpen, setPartyModalOpen] = useState(false);
  const [partyName, setPartyName] = useState('');
  const [partyEmblem, setPartyEmblem] = useState('🏛️');
  const [partyColor, setPartyColor] = useState(PARTY_COLORS[0]);
  const [partyTagline, setPartyTagline] = useState('');
  const [partyCharter, setPartyCharter] = useState('');
  const [partyFocus, setPartyFocus] = useState<PolicyCategory[]>(['Civic Reform']);

  // Publish Policy on Party Wall Composer
  const [policyKind, setPolicyKind] = useState<PolicyItemKind>('package');
  const [policyTitle, setPolicyTitle] = useState('');
  const [policySummary, setPolicySummary] = useState('');
  const [policyCategory, setPolicyCategory] = useState<PolicyCategory>('Housing & Transit');
  const [policyBulletsText, setPolicyBulletsText] = useState('');

  // Create Verified Thread Modal
  const [threadModalOpen, setThreadModalOpen] = useState(false);
  const [threadTitle, setThreadTitle] = useState('');
  const [threadBody, setThreadBody] = useState('');
  const [threadCategory, setThreadCategory] = useState<PolicyCategory>('Civic Reform');
  const [threadLinkedPartyId, setThreadLinkedPartyId] = useState<string>('');

  const patchDemocracy = (updater: (prev: DemocracyState) => DemocracyState) => {
    updateSocial((s) => ({
      ...s,
      democracy: updater(s.democracy || createSeededDemocracyState()),
    }));
  };

  const myJoinedParties = useMemo(
    () => democracy.parties.filter((p) => p.memberIds.includes(currentUserId)),
    [democracy.parties, currentUserId]
  );

  const mandateData = useMemo(
    () =>
      computePeopleMandate(democracy.policyItems, democracy.parties, {
        category: democracy.selectedCategory,
        kind: democracy.selectedPolicyKind,
        query: searchQuery,
      }),
    [
      democracy.policyItems,
      democracy.parties,
      democracy.selectedCategory,
      democracy.selectedPolicyKind,
      searchQuery,
    ]
  );

  const activeParty = useMemo(
    () => democracy.parties.find((p) => p.id === democracy.activePartyId) || null,
    [democracy.parties, democracy.activePartyId]
  );

  const partyWallItems = useMemo(() => {
    if (!activeParty) return [];
    const raw = getPartyWallItems(democracy.policyItems, activeParty.id);
    return raw.filter((item) => {
      if (wallFilter === 'all') return true;
      if (wallFilter === 'reposts') return item.partyId !== activeParty.id;
      return item.kind === wallFilter;
    });
  }, [activeParty, democracy.policyItems, wallFilter]);

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return democracy.threads.filter((t) => {
      if (democracy.selectedCategory !== 'All' && t.category !== democracy.selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.body.toLowerCase().includes(q) ||
        t.authorName.toLowerCase().includes(q)
      );
    });
  }, [democracy.threads, democracy.selectedCategory, searchQuery]);

  const requireVerified = (actionLabel: string): boolean => {
    if (democracy.isCurrentUserVerified) return true;
    showToast(`Verify your Civic ID first to ${actionLabel}.`);
    return false;
  };

  const handleToggleVerification = () => {
    patchDemocracy((prev) => ({
      ...prev,
      isCurrentUserVerified: !prev.isCurrentUserVerified,
    }));
    showToast(
      democracy.isCurrentUserVerified
        ? 'Switched to Unverified Guest preview (political publishing locked)'
        : `Civic ID verified (${democracy.verifiedBadgeId})`
    );
  };

  const handleCreateParty = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireVerified('start a political party or movement')) return;
    const res = createPoliticalParty(democracy.parties, {
      id: uid('party'),
      name: partyName,
      emblem: partyEmblem,
      accentColor: partyColor,
      tagline: partyTagline,
      charter: partyCharter,
      founderId: currentUserId,
      founderName: currentUserName,
      isVerifiedFounder: democracy.isCurrentUserVerified,
      focusAreas: partyFocus,
      nowIso: new Date().toISOString(),
    });
    if (res.error || !res.created) {
      showToast(res.error || 'Unable to create party');
      return;
    }
    const createdId = res.created.id;
    patchDemocracy((prev) => ({
      ...prev,
      parties: res.parties,
      activeTab: 'parties',
      activePartyId: createdId,
    }));
    setPartyName('');
    setPartyTagline('');
    setPartyCharter('');
    setPartyModalOpen(false);
    showToast(`Founded ${res.created.name} — Party Wall is live!`);
  };

  const handlePublishPolicyToWall = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeParty) return;
    if (!requireVerified('publish policies or policy packages')) return;
    const bullets = policyBulletsText
      .split('\n')
      .map((line) => line.replace(/^[-•*]\s*/, '').trim())
      .filter(Boolean);
    const res = publishPolicyWallItem(democracy.policyItems, {
      id: uid('pol'),
      kind: policyKind,
      partyId: activeParty.id,
      authorId: currentUserId,
      authorName: currentUserName,
      isVerifiedAuthor: democracy.isCurrentUserVerified,
      title: policyTitle,
      summary: policySummary,
      bulletPoints: bullets,
      category: policyCategory,
      nowIso: new Date().toISOString(),
    });
    if (res.error || !res.created) {
      showToast(res.error || 'Could not publish policy');
      return;
    }
    patchDemocracy((prev) => ({ ...prev, policyItems: res.items }));
    setPolicyTitle('');
    setPolicySummary('');
    setPolicyBulletsText('');
    showToast(`Published ${KIND_META[policyKind].label} to ${activeParty.name} wall & Mandate!`);
  };

  const handleRepostPolicy = (itemId: string, targetPartyId?: string) => {
    if (!requireVerified('repost and endorse policies')) return;
    const res = repostPolicyToSupport(democracy.policyItems, itemId, currentUserId, targetPartyId);
    patchDemocracy((prev) => ({ ...prev, policyItems: res.items }));
    setRepostMenuForId(null);
    if (targetPartyId) {
      const targetParty = democracy.parties.find((p) => p.id === targetPartyId);
      showToast(
        res.reposted
          ? `Reposted to ${targetParty?.name || 'Party'} Wall — Mandate score boosted`
          : `Removed repost from ${targetParty?.name || 'Party'} Wall`
      );
    } else {
      showToast(
        res.reposted
          ? 'Reposted to support — People’s Mandate updated'
          : 'Removed your repost endorsement'
      );
    }
  };

  const handleCreateVerifiedThread = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireVerified('open a verified political thread')) return;
    const res = createVerifiedPoliticalThread(democracy.threads, {
      id: uid('vthread'),
      title: threadTitle,
      body: threadBody,
      category: threadCategory,
      authorId: currentUserId,
      authorName: currentUserName,
      isVerifiedAuthor: democracy.isCurrentUserVerified,
      linkedPartyId: threadLinkedPartyId || undefined,
      nowIso: new Date().toISOString(),
    });
    if (res.error || !res.created) {
      showToast(res.error || 'Could not publish verified thread');
      return;
    }
    patchDemocracy((prev) => ({
      ...prev,
      threads: res.threads,
      activeTab: 'threads',
    }));
    setThreadTitle('');
    setThreadBody('');
    setThreadModalOpen(false);
    showToast('Published Verified Political Thread');
  };

  const renderPolicyCard = (
    item: PolicyWallItem,
    opts?: { rank?: number; viewingPartyId?: string }
  ) => {
    const score = computePolicyScore(item);
    const originParty = democracy.parties.find((p) => p.id === item.partyId);
    const hasUp = item.upvotes.includes(currentUserId);
    const hasDown = item.downvotes.includes(currentUserId);
    const hasUserRepost = item.repostedByUserIds.includes(currentUserId);
    const isRepostOnThisWall = Boolean(
      opts?.viewingPartyId && item.partyId !== opts.viewingPartyId
    );
    const kindInfo = KIND_META[item.kind];
    const KindIcon = kindInfo.icon;
    const isCommentsOpen = Boolean(expandedComments[item.id]);
    const endorsingParties = democracy.parties.filter((p) =>
      item.repostedByPartyIds.includes(p.id)
    );

    return (
      <article
        key={`${opts?.viewingPartyId || 'mandate'}_${item.id}`}
        data-testid={`policy-card-${item.id}`}
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/35 hover:border-[var(--border-strong)] transition-colors p-4 space-y-3"
      >
        {isRepostOnThisWall && originParty && (
          <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-emerald-600 dark:text-emerald-400">
            <Repeat2 size={13} />
            <span>
              Reposted in support from <strong>{originParty.name}</strong>
            </span>
          </div>
        )}

        <div className="flex items-start gap-3.5">
          {/* Up / Down Consensus Voting Column */}
          <div className="flex flex-col items-center gap-0.5 shrink-0 bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-lg px-1.5 py-1.5 min-w-[48px]">
            <button
              type="button"
              data-testid={`policy-upvote-${item.id}`}
              onClick={() =>
                patchDemocracy((p) => ({
                  ...p,
                  policyItems: togglePolicyVote(p.policyItems, item.id, currentUserId, 'up'),
                }))
              }
              className={`p-0.5 rounded transition-colors cursor-pointer ${
                hasUp
                  ? 'text-emerald-500 bg-emerald-500/12'
                  : 'text-[var(--text-muted)] hover:text-emerald-500'
              }`}
              title="Vote up"
            >
              <ArrowBigUp size={18} />
            </button>
            <span className="text-[12.5px] font-bold font-mono text-[var(--text-primary)]">
              {score.netVotes >= 0 ? `+${score.netVotes}` : score.netVotes}
            </span>
            <button
              type="button"
              data-testid={`policy-downvote-${item.id}`}
              onClick={() =>
                patchDemocracy((p) => ({
                  ...p,
                  policyItems: togglePolicyVote(p.policyItems, item.id, currentUserId, 'down'),
                }))
              }
              className={`p-0.5 rounded transition-colors cursor-pointer ${
                hasDown
                  ? 'text-rose-500 bg-rose-500/12'
                  : 'text-[var(--text-muted)] hover:text-rose-500'
              }`}
              title="Vote down"
            >
              <ArrowBigDown size={18} />
            </button>
          </div>

          {/* Policy Body */}
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
                {opts?.rank !== undefined && (
                  <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-[var(--text-primary)] text-[var(--bg-primary)] font-mono font-bold text-[11px]">
                    #{opts.rank}
                  </span>
                )}
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold ${kindInfo.badgeClass}`}
                >
                  <KindIcon size={11} />
                  {kindInfo.label}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] text-[11px]">
                  {item.category}
                </span>
                {originParty && (
                  <button
                    type="button"
                    onClick={() =>
                      patchDemocracy((p) => ({
                        ...p,
                        activeTab: 'parties',
                        activePartyId: originParty.id,
                      }))
                    }
                    className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium cursor-pointer"
                  >
                    <span>{originParty.emblem}</span>
                    <span>{originParty.name}</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 text-[11px]">
                <span
                  className={`font-semibold ${
                    score.consensusTier === 'Strong Mandate'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : score.consensusTier === 'Growing Support'
                      ? 'text-blue-600 dark:text-blue-400'
                      : score.consensusTier === 'Low Support'
                      ? 'text-rose-500'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  {score.approvalPercent}% approval · {score.consensusTier}
                </span>
                <span className="font-mono text-[var(--text-muted)]">
                  Score {score.mandateScore.toFixed(1)}
                </span>
              </div>
            </div>

            <h3 className="text-[15.5px] font-semibold text-[var(--text-primary)] leading-snug">
              {item.title}
            </h3>
            <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
              {item.summary}
            </p>

            {item.bulletPoints.length > 0 && (
              <ul className="space-y-1 pt-0.5 pl-1">
                {item.bulletPoints.map((pt, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-[12.5px] text-[var(--text-primary)]"
                  >
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            )}

            {/* Approval Consensus Progress Bar */}
            <div className="pt-1">
              <div className="h-1.5 w-full rounded-full bg-[var(--bg-primary)] overflow-hidden border border-[var(--border-subtle)]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${score.approvalPercent}%`,
                    backgroundColor:
                      score.approvalPercent >= 70
                        ? '#10b981'
                        : score.approvalPercent >= 50
                        ? '#3b82f6'
                        : '#f43f5e',
                  }}
                />
              </div>
            </div>

            {/* Meta + Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-[11.5px] text-[var(--text-muted)]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[var(--text-secondary)] font-medium">
                  <BadgeCheck size={13} className="text-blue-500" />
                  {item.authorName}
                </span>
                <span>·</span>
                <span>{formatRelativeTime(item.createdAt)}</span>
                {endorsingParties.length > 0 && (
                  <>
                    <span>·</span>
                    <span className="text-emerald-600 dark:text-emerald-400">
                      Endorsed by {endorsingParties.map((p) => p.name).join(', ')}
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2 relative">
                <button
                  type="button"
                  data-testid={`policy-repost-${item.id}`}
                  onClick={() => handleRepostPolicy(item.id)}
                  className={`h-7 px-2.5 rounded-lg border text-[11.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    hasUserRepost
                      ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Repeat2 size={13} />
                  <span>{hasUserRepost ? 'Reposted' : 'Repost to Support'}</span>
                  <span className="font-mono text-[11px] opacity-80">
                    ({score.totalReposts})
                  </span>
                </button>

                {myJoinedParties.some((p) => p.id !== item.partyId) && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() =>
                        setRepostMenuForId((cur) => (cur === item.id ? null : item.id))
                      }
                      className="h-7 px-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      title="Repost onto one of your party walls"
                    >
                      + Party Wall
                    </button>
                    {repostMenuForId === item.id && (
                      <div className="absolute right-0 bottom-8 z-30 w-52 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] shadow-xl p-1.5 space-y-0.5">
                        <div className="px-2 py-1 text-[10.5px] font-semibold uppercase text-[var(--text-muted)]">
                          Repost to Party Wall
                        </div>
                        {myJoinedParties
                          .filter((p) => p.id !== item.partyId)
                          .map((p) => {
                            const already = item.repostedByPartyIds.includes(p.id);
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => handleRepostPolicy(item.id, p.id)}
                                className="w-full text-left px-2 py-1.5 rounded-lg text-[12px] hover:bg-[var(--bg-hover)] flex items-center justify-between gap-2 text-[var(--text-primary)] cursor-pointer"
                              >
                                <span className="truncate">
                                  {p.emblem} {p.name}
                                </span>
                                {already && <Check size={12} className="text-emerald-500 shrink-0" />}
                              </button>
                            );
                          })}
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() =>
                    setExpandedComments((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                  }
                  className="h-7 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[11.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                >
                  <MessageSquare size={12} />
                  <span>{item.comments.length}</span>
                </button>
              </div>
            </div>

            {/* Expandable Verified Citizen Comments */}
            {isCommentsOpen && (
              <div className="mt-2 pt-3 border-t border-[var(--border-subtle)] space-y-2.5">
                {item.comments.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-lg bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3 py-2 space-y-1"
                  >
                    <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--text-primary)]">
                        {c.verified && <BadgeCheck size={12} className="text-blue-500" />}
                        {c.authorName}
                      </span>
                      {c.stance && (
                        <span
                          className={`px-1.5 py-0.2 rounded text-[10px] font-semibold uppercase ${
                            c.stance === 'for'
                              ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                              : c.stance === 'against'
                              ? 'bg-rose-500/12 text-rose-500'
                              : 'bg-neutral-500/12 text-[var(--text-muted)]'
                          }`}
                        >
                          {c.stance}
                        </span>
                      )}
                      <span>{formatRelativeTime(c.createdAt)}</span>
                    </div>
                    <p className="text-[12.5px] text-[var(--text-secondary)]">{c.content}</p>
                  </div>
                ))}

                <div className="flex items-center gap-2">
                  <select
                    value={commentStances[item.id] || 'for'}
                    onChange={(e) =>
                      setCommentStances((prev) => ({
                        ...prev,
                        [item.id]: e.target.value as CommentStance,
                      }))
                    }
                    className="h-8 px-2 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[11.5px] text-[var(--text-primary)]"
                  >
                    <option value="for">For</option>
                    <option value="neutral">Note</option>
                    <option value="against">Against</option>
                  </select>
                  <input
                    value={commentDrafts[item.id] || ''}
                    onChange={(e) =>
                      setCommentDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    placeholder="Add a verified policy comment..."
                    className="flex-1 h-8 px-2.5 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!requireVerified('comment on policy proposals')) return;
                      const draft = commentDrafts[item.id] || '';
                      if (!draft.trim()) return;
                      patchDemocracy((p) => ({
                        ...p,
                        policyItems: addPolicyComment(p.policyItems, item.id, {
                          id: uid('pcom'),
                          authorId: currentUserId,
                          authorName: currentUserName,
                          verified: democracy.isCurrentUserVerified,
                          content: draft,
                          stance: commentStances[item.id] || 'for',
                          createdAt: new Date().toISOString(),
                        }),
                      }));
                      setCommentDrafts((prev) => ({ ...prev, [item.id]: '' }));
                    }}
                    className="h-8 px-3 rounded-lg bg-[var(--text-primary)] text-[var(--bg-primary)] text-[12px] font-medium cursor-pointer"
                  >
                    Post
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div
      className="flex-1 flex flex-col min-w-0 min-h-0 bg-[var(--bg-primary)] overflow-hidden"
      data-testid="democracy-hub-stage"
    >
      {/* Top Civic Header + Verification Badge + 4-Tab Bar */}
      <div className="shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-primary)] px-6 pt-4 pb-3">
        <div className="max-w-5xl mx-auto flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-blue-500/12 text-blue-500 flex items-center justify-center shrink-0">
                <Landmark size={18} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="text-[17px] font-semibold tracking-tight text-[var(--text-primary)] truncate">
                    Verified Democracy &amp; Parties
                  </h1>
                  <button
                    type="button"
                    data-testid="civic-verification-toggle"
                    onClick={handleToggleVerification}
                    title="Click to toggle verified status (preview verified citizen enforcement)"
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-[11px] font-semibold cursor-pointer transition-colors ${
                      democracy.isCurrentUserVerified
                        ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
                        : 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/30'
                    }`}
                  >
                    {democracy.isCurrentUserVerified ? (
                      <>
                        <ShieldCheck size={12} />
                        Verified · {democracy.verifiedBadgeId}
                      </>
                    ) : (
                      <>
                        <ShieldAlert size={12} />
                        Unverified · Click to Verify
                      </>
                    )}
                  </button>
                </div>
                <p className="text-[12px] text-[var(--text-muted)]">
                  Grassroots political parties, policy walls, verified threads, and algorithmic consensus on what people want.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="start-party-btn"
                onClick={() => {
                  if (!requireVerified('start a grassroots political party')) return;
                  setPartyModalOpen(true);
                }}
                className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Flag size={13} />
                Start a Party
              </button>
              <button
                type="button"
                data-testid="new-verified-thread-btn"
                onClick={() => {
                  if (!requireVerified('open a verified political thread')) return;
                  setThreadModalOpen(true);
                }}
                className="h-8 px-3 rounded-lg bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus size={13} />
                Verified Thread
              </button>
            </div>
          </div>

          {/* 4 Primary Tabs + Search */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
              {(
                [
                  { id: 'mandate', label: "People's Mandate", icon: Sparkles },
                  {
                    id: 'parties',
                    label: `Parties & Movements (${democracy.parties.length})`,
                    icon: Flag,
                  },
                  {
                    id: 'threads',
                    label: `Verified Threads (${democracy.threads.length})`,
                    icon: BadgeCheck,
                  },
                  { id: 'ballots', label: 'Official Ballots', icon: Vote },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = democracy.activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`democracy-tab-${tab.id}`}
                    onClick={() =>
                      patchDemocracy((p) => ({
                        ...p,
                        activeTab: tab.id,
                        activePartyId: tab.id === 'parties' ? p.activePartyId : null,
                      }))
                    }
                    className={`h-7 px-3 rounded-md text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[var(--bg-primary)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon size={13} />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {democracy.activeTab !== 'ballots' && !activeParty && (
              <div className="relative w-56">
                <Search
                  size={13}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search policies, parties, threads..."
                  className="w-full h-8 pl-8 pr-3 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Scrollable Stage */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {democracy.activeTab === 'ballots' ? (
          <div className="max-w-4xl mx-auto px-6 py-5" data-testid="democracy-ballots-panel">
            <DemocraticVotingView />
          </div>
        ) : democracy.activeTab === 'mandate' ? (
          /* PEOPLE'S MANDATE — Algorithmic Democratic Consensus */
          <div className="max-w-5xl mx-auto px-6 py-5 space-y-5" data-testid="democracy-mandate-panel">
            {/* Compact Consensus Summary Banner */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/45 p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-0.5 max-w-xl">
                <div className="flex items-center gap-2 text-[12px] font-semibold text-blue-600 dark:text-blue-400">
                  <Scale size={14} />
                  <span>Live Consensus Algorithm</span>
                </div>
                <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                  Vote any <strong>Policy Package</strong>, <strong>Policy</strong>, or{' '}
                  <strong>Idea</strong> up or down — or repost to endorse. The algorithm weighs net support, approval ratio, and cross-party endorsements to surface what the people actually want.
                </p>
              </div>
              <div className="flex items-center gap-5 shrink-0">
                <div>
                  <div className="text-[18px] font-bold font-mono text-[var(--text-primary)]">
                    {mandateData.summary.totalVotesCast}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">Verified Votes</div>
                </div>
                <div>
                  <div className="text-[18px] font-bold font-mono text-emerald-600 dark:text-emerald-400">
                    {mandateData.summary.totalReposts}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">Repost Endorsements</div>
                </div>
                <div>
                  <div className="text-[18px] font-bold font-mono text-blue-600 dark:text-blue-400">
                    {mandateData.summary.strongMandateCount}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">Strong Mandates</div>
                </div>
              </div>
            </div>

            {/* Type + Category Filters */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex max-w-full overflow-x-auto no-scrollbar items-center gap-1 p-0.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
                {(
                  [
                    { id: 'all', label: 'All Proposals' },
                    { id: 'package', label: 'Policy Packages' },
                    { id: 'policy', label: 'Policies' },
                    { id: 'idea', label: 'Policy Ideas' },
                  ] as const
                ).map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => patchDemocracy((p) => ({ ...p, selectedPolicyKind: k.id }))}
                    className={`h-7 px-2.5 rounded-md text-[11.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      democracy.selectedPolicyKind === k.id
                        ? 'bg-[var(--bg-primary)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {k.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {(['All', ...POLICY_CATEGORIES] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => patchDemocracy((p) => ({ ...p, selectedCategory: cat }))}
                    className={`h-7 px-2.5 rounded-md text-[11.5px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      democracy.selectedCategory === cat
                        ? 'bg-[var(--text-primary)] text-[var(--bg-primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Ranked Consensus Feed */}
            <div className="space-y-3">
              {mandateData.ranked.length === 0 ? (
                <div className="text-center py-12 text-[13px] text-[var(--text-muted)] border border-dashed border-[var(--border-subtle)] rounded-xl">
                  No policies match this filter yet.
                </div>
              ) : (
                mandateData.ranked.map((entry) =>
                  renderPolicyCard(entry.item, { rank: entry.rank })
                )
              )}
            </div>
          </div>
        ) : democracy.activeTab === 'parties' ? (
          /* GRASSROOTS PARTIES — Directory OR Facebook-Wall Style Party Page */
          activeParty ? (
            <div className="max-w-5xl mx-auto px-6 py-5 space-y-5" data-testid="party-wall-view">
              {/* Back to directory */}
              <button
                type="button"
                onClick={() => patchDemocracy((p) => ({ ...p, activePartyId: null }))}
                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <ArrowLeft size={14} />
                Back to All Parties &amp; Movements
              </button>

              {/* Facebook-Wall Style Party Cover Banner */}
              <div className="rounded-2xl overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/35">
                <div
                  className="h-28 w-full relative"
                  style={{
                    background: `linear-gradient(125deg, ${activeParty.accentColor}, ${activeParty.accentColor}99 55%, #0f172a)`,
                  }}
                >
                  <div className="absolute top-3 right-4 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/45 backdrop-blur-sm text-white text-[11px] font-semibold">
                    <BadgeCheck size={13} className="text-emerald-300" />
                    Verified Grassroots Movement
                  </div>
                </div>
                <div className="px-5 pb-5 -mt-8 flex flex-wrap items-end justify-between gap-4 relative">
                  <div className="flex items-end gap-4 min-w-0">
                    <div
                      className="w-16 h-16 rounded-2xl border-4 border-[var(--bg-primary)] flex items-center justify-center text-3xl shadow-md shrink-0"
                      style={{ backgroundColor: activeParty.accentColor }}
                    >
                      {activeParty.emblem}
                    </div>
                    <div className="pt-8 min-w-0">
                      <div className="flex items-center gap-2">
                        <h2 className="text-[20px] font-bold tracking-tight text-[var(--text-primary)] truncate">
                          {activeParty.name}
                        </h2>
                        <span className="text-[12px] text-[var(--text-muted)]">
                          @{activeParty.handle}
                        </span>
                      </div>
                      <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
                        {activeParty.tagline}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[12px] font-medium text-[var(--text-secondary)]">
                      <Users size={13} />
                      {activeParty.memberIds.length} verified members
                    </span>
                    <button
                      type="button"
                      data-testid="party-join-toggle"
                      onClick={() =>
                        patchDemocracy((p) => ({
                          ...p,
                          parties: togglePartyMembership(p.parties, activeParty.id, currentUserId),
                        }))
                      }
                      className={`h-8 px-4 rounded-lg text-[12px] font-semibold cursor-pointer transition-colors ${
                        activeParty.memberIds.includes(currentUserId)
                          ? 'bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)]'
                          : 'bg-blue-600 hover:bg-blue-500 text-white'
                      }`}
                    >
                      {activeParty.memberIds.includes(currentUserId)
                        ? 'Joined Movement ✓'
                        : 'Join Party'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Two-Column Facebook-Wall Layout: Charter Sidebar + Live Policy Wall */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left Column: About & Founding Charter */}
                <aside className="lg:col-span-4 space-y-4">
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/35 p-4 space-y-3">
                    <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
                      Founding Charter
                    </h3>
                    <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                      {activeParty.charter}
                    </p>
                    <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1.5 text-[11.5px] text-[var(--text-muted)]">
                      <div className="flex items-center justify-between">
                        <span>Founded by</span>
                        <span className="font-medium text-[var(--text-primary)] inline-flex items-center gap-1">
                          <BadgeCheck size={12} className="text-blue-500" />
                          {activeParty.founderName}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Wall proposals</span>
                        <span className="font-mono font-medium text-[var(--text-primary)]">
                          {getPartyWallItems(democracy.policyItems, activeParty.id).length}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/35 p-4 space-y-2.5">
                    <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
                      Core Focus Areas
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {activeParty.focusAreas.map((area) => (
                        <span
                          key={area}
                          className="px-2.5 py-1 rounded-md bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[11.5px] font-medium text-[var(--text-secondary)]"
                        >
                          {area}
                        </span>
                      ))}
                    </div>
                  </div>
                </aside>

                {/* Right Column: Wall Composer + Policy Packages, Policies, Ideas & Reposts */}
                <div className="lg:col-span-8 space-y-4">
                  {/* Inline Party Wall Composer */}
                  <form
                    onSubmit={handlePublishPolicyToWall}
                    data-testid="party-wall-composer"
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/45 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                        Publish to {activeParty.name} Wall
                      </span>
                      <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-subtle)]">
                        {(['package', 'policy', 'idea'] as const).map((k) => (
                          <button
                            key={k}
                            type="button"
                            data-testid={`wall-composer-kind-${k}`}
                            onClick={() => setPolicyKind(k)}
                            className={`h-6 px-2.5 rounded text-[11px] font-medium cursor-pointer transition-colors ${
                              policyKind === k
                                ? 'bg-[var(--text-primary)] text-[var(--bg-primary)]'
                                : 'text-[var(--text-secondary)]'
                            }`}
                          >
                            {KIND_META[k].label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        value={policyTitle}
                        onChange={(e) => setPolicyTitle(e.target.value)}
                        data-testid="wall-policy-title"
                        placeholder={`Title your ${KIND_META[policyKind].label.toLowerCase()}...`}
                        className="sm:col-span-2 h-9 px-3 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[12.5px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                        required
                      />
                      <select
                        value={policyCategory}
                        onChange={(e) => setPolicyCategory(e.target.value as PolicyCategory)}
                        className="h-9 px-2.5 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[12px] text-[var(--text-primary)]"
                      >
                        {POLICY_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>

                    <textarea
                      value={policySummary}
                      onChange={(e) => setPolicySummary(e.target.value)}
                      data-testid="wall-policy-summary"
                      rows={2}
                      placeholder="Explain what this proposal achieves and why voters should support it..."
                      className="w-full px-3 py-2 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[12.5px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                      required
                    />

                    <textarea
                      value={policyBulletsText}
                      onChange={(e) => setPolicyBulletsText(e.target.value)}
                      rows={2}
                      placeholder="Key policy planks (one per line, optional)"
                      className="w-full px-3 py-2 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />

                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Automatically ranked in the People&apos;s Mandate algorithm
                      </span>
                      <button
                        type="submit"
                        data-testid="wall-policy-publish-btn"
                        className="h-8 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Send size={12} />
                        Publish {KIND_META[policyKind].short}
                      </button>
                    </div>
                  </form>

                  {/* Wall Filter Strip */}
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {(
                      [
                        { id: 'all', label: 'All Wall Posts' },
                        { id: 'package', label: 'Policy Packages' },
                        { id: 'policy', label: 'Policies' },
                        { id: 'idea', label: 'Ideas' },
                        { id: 'reposts', label: 'Endorsed Reposts' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setWallFilter(f.id)}
                        className={`h-7 px-2.5 rounded-md text-[11.5px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
                          wallFilter === f.id
                            ? 'bg-[var(--text-primary)] text-[var(--bg-primary)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  {/* Party Wall Feed */}
                  <div className="space-y-3">
                    {partyWallItems.length === 0 ? (
                      <div className="text-center py-10 text-[12.5px] text-[var(--text-muted)] rounded-xl border border-dashed border-[var(--border-subtle)]">
                        No posts on this wall yet. Publish the first Policy Package or repost an allied policy!
                      </div>
                    ) : (
                      partyWallItems.map((item) =>
                        renderPolicyCard(item, { viewingPartyId: activeParty.id })
                      )
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Grassroots Political Parties & Movements Directory */
            <div className="max-w-5xl mx-auto px-6 py-5 space-y-5" data-testid="democracy-parties-directory">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[15.5px] font-semibold text-[var(--text-primary)]">
                    Grassroots Political Parties &amp; Movements
                  </h2>
                  <p className="text-[12px] text-[var(--text-muted)]">
                    Open any party wall to browse their Policy Packages, publish ideas, join, or repost policies in solidarity.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!requireVerified('start a political party')) return;
                    setPartyModalOpen(true);
                  }}
                  className="h-8 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus size={13} />
                  Found a New Party
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {democracy.parties
                  .filter((p) => {
                    const q = searchQuery.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      p.name.toLowerCase().includes(q) ||
                      p.tagline.toLowerCase().includes(q) ||
                      p.focusAreas.some((f) => f.toLowerCase().includes(q))
                    );
                  })
                  .map((party) => {
                    const wallCount = getPartyWallItems(democracy.policyItems, party.id).length;
                    const joined = party.memberIds.includes(currentUserId);
                    return (
                      <div
                        key={party.id}
                        data-testid={`party-card-${party.id}`}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/35 overflow-hidden flex flex-col hover:border-[var(--border-strong)] transition-colors"
                      >
                        <div
                          className="h-16 w-full relative"
                          style={{
                            background: `linear-gradient(125deg, ${party.accentColor}, ${party.accentColor}88)`,
                          }}
                        />
                        <div className="px-4 pb-4 -mt-6 flex-1 flex flex-col gap-3">
                          <div className="flex items-end justify-between gap-2">
                            <div
                              className="w-12 h-12 rounded-xl border-2 border-[var(--bg-primary)] flex items-center justify-center text-2xl shadow-sm"
                              style={{ backgroundColor: party.accentColor }}
                            >
                              {party.emblem}
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                patchDemocracy((p) => ({
                                  ...p,
                                  parties: togglePartyMembership(
                                    p.parties,
                                    party.id,
                                    currentUserId
                                  ),
                                }))
                              }
                              className={`h-7 px-3 rounded-lg text-[11.5px] font-medium cursor-pointer transition-colors ${
                                joined
                                  ? 'bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)]'
                                  : 'bg-[var(--text-primary)] text-[var(--bg-primary)]'
                              }`}
                            >
                              {joined ? 'Joined ✓' : 'Join'}
                            </button>
                          </div>

                          <div className="space-y-1 flex-1">
                            <div className="flex items-center gap-1.5">
                              <h3 className="text-[15px] font-semibold text-[var(--text-primary)] truncate">
                                {party.name}
                              </h3>
                              {party.verified && (
                                <BadgeCheck size={14} className="text-blue-500 shrink-0" />
                              )}
                            </div>
                            <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed line-clamp-2">
                              {party.tagline}
                            </p>
                          </div>

                          <div className="flex flex-wrap gap-1">
                            {party.focusAreas.slice(0, 3).map((area) => (
                              <span
                                key={area}
                                className="px-2 py-0.5 rounded bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[10.5px] text-[var(--text-muted)]"
                              >
                                {area}
                              </span>
                            ))}
                          </div>

                          <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11.5px]">
                            <span className="text-[var(--text-muted)]">
                              {party.memberIds.length} members · {wallCount} policies
                            </span>
                            <button
                              type="button"
                              data-testid={`open-party-wall-${party.id}`}
                              onClick={() =>
                                patchDemocracy((p) => ({ ...p, activePartyId: party.id }))
                              }
                              className="font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                            >
                              Open Wall →
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )
        ) : (
          /* VERIFIED POLITICAL THREADS */
          <div className="max-w-4xl mx-auto px-6 py-5 space-y-4" data-testid="democracy-threads-panel">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {(['All', ...POLICY_CATEGORIES] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => patchDemocracy((p) => ({ ...p, selectedCategory: cat }))}
                    className={`h-7 px-2.5 rounded-md text-[11.5px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      democracy.selectedCategory === cat
                        ? 'bg-[var(--text-primary)] text-[var(--bg-primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!requireVerified('open a verified political thread')) return;
                  setThreadModalOpen(true);
                }}
                className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus size={13} />
                New Verified Thread
              </button>
            </div>

            <div className="space-y-3">
              {filteredThreads.map((thread) => {
                const net = thread.upvotes.length - thread.downvotes.length;
                const hasUp = thread.upvotes.includes(currentUserId);
                const hasDown = thread.downvotes.includes(currentUserId);
                const linkedParty = democracy.parties.find((p) => p.id === thread.linkedPartyId);
                const open = Boolean(expandedComments[thread.id]);

                return (
                  <article
                    key={thread.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/35 p-4 flex items-start gap-3.5"
                  >
                    <div className="flex flex-col items-center gap-0.5 shrink-0 bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-lg px-1.5 py-1.5 min-w-[44px]">
                      <button
                        type="button"
                        onClick={() =>
                          patchDemocracy((p) => ({
                            ...p,
                            threads: togglePoliticalThreadVote(
                              p.threads,
                              thread.id,
                              currentUserId,
                              'up'
                            ),
                          }))
                        }
                        className={`p-0.5 rounded cursor-pointer ${
                          hasUp ? 'text-emerald-500' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        <ArrowBigUp size={17} />
                      </button>
                      <span className="text-[12px] font-mono font-bold text-[var(--text-primary)]">
                        {net}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          patchDemocracy((p) => ({
                            ...p,
                            threads: togglePoliticalThreadVote(
                              p.threads,
                              thread.id,
                              currentUserId,
                              'down'
                            ),
                          }))
                        }
                        className={`p-0.5 rounded cursor-pointer ${
                          hasDown ? 'text-rose-500' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        <ArrowBigDown size={17} />
                      </button>
                    </div>

                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[var(--text-muted)]">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-500/12 text-blue-600 dark:text-blue-400 font-semibold">
                          <BadgeCheck size={12} />
                          Verified Political Thread
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                          {thread.category}
                        </span>
                        {linkedParty && (
                          <button
                            type="button"
                            onClick={() =>
                              patchDemocracy((p) => ({
                                ...p,
                                activeTab: 'parties',
                                activePartyId: linkedParty.id,
                              }))
                            }
                            className="font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                          >
                            {linkedParty.emblem} {linkedParty.name}
                          </button>
                        )}
                      </div>

                      <h3 className="text-[15px] font-semibold text-[var(--text-primary)] leading-snug">
                        {thread.title}
                      </h3>
                      <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                        {thread.body}
                      </p>

                      <div className="flex items-center justify-between pt-1 text-[11.5px] text-[var(--text-muted)]">
                        <span className="inline-flex items-center gap-1">
                          <BadgeCheck size={12} className="text-blue-500" />
                          {thread.authorName} · {formatRelativeTime(thread.createdAt)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedComments((prev) => ({
                              ...prev,
                              [thread.id]: !prev[thread.id],
                            }))
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          <MessageSquare size={12} />
                          {thread.comments.length} verified replies
                        </button>
                      </div>

                      {open && (
                        <div className="pt-2.5 mt-2 border-t border-[var(--border-subtle)] space-y-2">
                          {thread.comments.map((c) => (
                            <div
                              key={c.id}
                              className="rounded-lg bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3 py-2 space-y-1"
                            >
                              <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                                <span className="inline-flex items-center gap-1 font-semibold text-[var(--text-primary)]">
                                  <BadgeCheck size={12} className="text-blue-500" />
                                  {c.authorName}
                                </span>
                                <span>{formatRelativeTime(c.createdAt)}</span>
                              </div>
                              <p className="text-[12.5px] text-[var(--text-secondary)]">
                                {c.content}
                              </p>
                            </div>
                          ))}

                          <div className="flex items-center gap-2">
                            <input
                              value={commentDrafts[thread.id] || ''}
                              onChange={(e) =>
                                setCommentDrafts((prev) => ({
                                  ...prev,
                                  [thread.id]: e.target.value,
                                }))
                              }
                              placeholder="Add a verified reply..."
                              className="flex-1 h-8 px-2.5 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (!requireVerified('reply to verified political threads')) return;
                                const draft = commentDrafts[thread.id] || '';
                                if (!draft.trim()) return;
                                patchDemocracy((p) => ({
                                  ...p,
                                  threads: addPoliticalThreadComment(p.threads, thread.id, {
                                    id: uid('vtcom'),
                                    authorId: currentUserId,
                                    authorName: currentUserName,
                                    verified: democracy.isCurrentUserVerified,
                                    content: draft,
                                    createdAt: new Date().toISOString(),
                                  }),
                                }));
                                setCommentDrafts((prev) => ({ ...prev, [thread.id]: '' }));
                              }}
                              className="h-8 px-3 rounded-lg bg-[var(--text-primary)] text-[var(--bg-primary)] text-[12px] font-medium cursor-pointer"
                            >
                              Reply
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Start a Grassroots Political Party Modal */}
      {partyModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPartyModalOpen(false)}
        >
          <div
            data-testid="create-party-modal"
            className="w-full max-w-lg rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] shadow-2xl p-5 space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flag size={16} className="text-blue-500" />
                <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                  Start a Grassroots Political Party or Movement
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPartyModalOpen(false)}
                className="p-1 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-muted)] cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleCreateParty} className="space-y-3">
              <div>
                <label className="block text-[11.5px] font-medium text-[var(--text-secondary)] mb-1">
                  Party or Movement Name
                </label>
                <input
                  value={partyName}
                  onChange={(e) => setPartyName(e.target.value)}
                  data-testid="party-name-input"
                  placeholder="e.g. Neighborhood Makers Party"
                  className="w-full h-9 px-3 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11.5px] font-medium text-[var(--text-secondary)] mb-1">
                    Emblem
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {PARTY_EMBLEMS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setPartyEmblem(em)}
                        className={`w-8 h-8 rounded-lg border text-base flex items-center justify-center cursor-pointer ${
                          partyEmblem === em
                            ? 'border-blue-500 bg-blue-500/12'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]'
                        }`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-[11.5px] font-medium text-[var(--text-secondary)] mb-1">
                    Banner Color
                  </label>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {PARTY_COLORS.map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => setPartyColor(col)}
                        className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                          partyColor === col ? 'ring-2 ring-offset-2 ring-blue-500 scale-110' : ''
                        }`}
                        style={{ backgroundColor: col }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11.5px] font-medium text-[var(--text-secondary)] mb-1">
                  Tagline
                </label>
                <input
                  value={partyTagline}
                  onChange={(e) => setPartyTagline(e.target.value)}
                  data-testid="party-tagline-input"
                  placeholder="One-line summary of your movement's mission"
                  className="w-full h-9 px-3 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[12.5px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                  required
                />
              </div>

              <div>
                <label className="block text-[11.5px] font-medium text-[var(--text-secondary)] mb-1">
                  Founding Charter
                </label>
                <textarea
                  value={partyCharter}
                  onChange={(e) => setPartyCharter(e.target.value)}
                  rows={2}
                  placeholder="Describe your values, governance model, and key policy goals..."
                  className="w-full px-3 py-2 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[12.5px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div>
                <label className="block text-[11.5px] font-medium text-[var(--text-secondary)] mb-1">
                  Focus Areas
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {POLICY_CATEGORIES.map((cat) => {
                    const active = partyFocus.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() =>
                          setPartyFocus((prev) =>
                            prev.includes(cat)
                              ? prev.length > 1
                                ? prev.filter((c) => c !== cat)
                                : prev
                              : [...prev, cat]
                          )
                        }
                        className={`px-2.5 py-1 rounded-md border text-[11.5px] cursor-pointer ${
                          active
                            ? 'border-blue-500 bg-blue-500/12 text-blue-600 dark:text-blue-400 font-medium'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPartyModalOpen(false)}
                  className="h-8 px-3 rounded-lg border border-[var(--border-subtle)] text-[12px] text-[var(--text-secondary)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  data-testid="party-submit-btn"
                  className="h-8 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[12px] font-medium cursor-pointer"
                >
                  Launch Party Wall
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Verified Political Thread Modal */}
      {threadModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setThreadModalOpen(false)}
        >
          <div
            data-testid="create-verified-thread-modal"
            className="w-full max-w-lg rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BadgeCheck size={16} className="text-blue-500" />
                <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                  Start Verified Political Thread
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setThreadModalOpen(false)}
                className="p-1 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-muted)] cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            <form onSubmit={handleCreateVerifiedThread} className="space-y-3">
              <div>
                <label className="block text-[11.5px] font-medium text-[var(--text-secondary)] mb-1">
                  Thread Headline
                </label>
                <input
                  value={threadTitle}
                  onChange={(e) => setThreadTitle(e.target.value)}
                  data-testid="verified-thread-title"
                  placeholder="Ask a civic policy question or propose a public hearing..."
                  className="w-full h-9 px-3 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11.5px] font-medium text-[var(--text-secondary)] mb-1">
                    Category
                  </label>
                  <select
                    value={threadCategory}
                    onChange={(e) => setThreadCategory(e.target.value as PolicyCategory)}
                    className="w-full h-9 px-2.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[12px] text-[var(--text-primary)]"
                  >
                    {POLICY_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11.5px] font-medium text-[var(--text-secondary)] mb-1">
                    Link to Party (Optional)
                  </label>
                  <select
                    value={threadLinkedPartyId}
                    onChange={(e) => setThreadLinkedPartyId(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[12px] text-[var(--text-primary)]"
                  >
                    <option value="">Independent Citizen</option>
                    {democracy.parties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.emblem} {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[11.5px] font-medium text-[var(--text-secondary)] mb-1">
                  Policy Context &amp; Statement
                </label>
                <textarea
                  value={threadBody}
                  onChange={(e) => setThreadBody(e.target.value)}
                  data-testid="verified-thread-body"
                  rows={3}
                  placeholder="Share context, tradeoffs, or draft language for verified citizens to debate..."
                  className="w-full px-3 py-2 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[12.5px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                  required
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setThreadModalOpen(false)}
                  className="h-8 px-3 rounded-lg border border-[var(--border-subtle)] text-[12px] text-[var(--text-secondary)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  data-testid="verified-thread-submit"
                  className="h-8 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[12px] font-medium cursor-pointer"
                >
                  Publish Verified Thread
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
