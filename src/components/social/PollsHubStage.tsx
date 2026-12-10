import React, { useMemo, useState } from 'react';
import {
  ArrowBigDown,
  ArrowBigUp,
  Award,
  Bookmark,
  Clock,
  ExternalLink,
  Flame,
  Landmark,
  MessageSquare,
  Plus,
  Scale,
  Search,
  Send,
  TrendingUp,
  Vote,
  X,
} from 'lucide-react';
import { CommentStance, ForumComment, ForumPost, ForumSortMode } from '../../types/social';
import { useWorkspace } from '../../store/WorkspaceContext';
import {
  addNestedComment,
  addPostAward,
  collectPublicDeliberativePosts,
  computeVoteScore,
  countAllComments,
  sortForumPosts,
  toggleCommentVote,
  toggleForumPollVote,
  togglePostVote,
} from '../../engine/forum';
import { matchesPollsTypeFilter } from '../../engine/spaceStudio';
import { formatRelativeTime } from '../../engine/socialActions';
import { uid } from '../../utils/id';
import { FluentEmoji } from '../FluentEmoji';
import { UserAvatar } from './UserAvatar';
import { DeliberativePollCard } from './DeliberativePollCard';

const FLAIRS = ['RFC / Proposal', 'Debate', 'Research', 'Question', 'Showcase'] as const;

export const PollsHubStage: React.FC = () => {
  const {
    state,
    updateSocial,
    enterServerChannel,
    openUserProfile,
    saveMessageToWorkspace,
    showToast,
  } = useWorkspace();

  const [sortMode, setSortMode] = useState<ForumSortMode>('hot');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedPostIds, setExpandedPostIds] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [commentStances, setCommentStances] = useState<Record<string, CommentStance>>({});
  const [replyingTo, setReplyingTo] = useState<{ postId: string; commentId: string } | null>(null);
  const [replyDraft, setReplyDraft] = useState('');

  // Create Poll Modal State
  const [composerOpen, setComposerOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [newFlair, setNewFlair] = useState<string>('RFC / Proposal');
  const [newTargetChannelId, setNewTargetChannelId] = useState<string>('');
  const [includePoll, setIncludePoll] = useState(true);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollQuorum, setPollQuorum] = useState(5);
  const [pollOptions, setPollOptions] = useState<string[]>(['Support proposal', 'Revise & reconsider']);

  const social = state.social;

  const publicCommunities = useMemo(() => {
    if (!social) return [];
    const list: { serverId: string; serverName: string; serverIcon: string; channelId: string; channelName: string }[] = [];
    for (const sid of social.serverOrder) {
      const srv = social.servers[sid];
      if (!srv) continue;
      for (const ch of srv.channels) {
        if (ch.type === 'democratic' && ch.isPublic !== false) {
          list.push({
            serverId: srv.id,
            serverName: srv.name,
            serverIcon: srv.icon,
            channelId: ch.id,
            channelName: ch.name,
          });
        }
      }
    }
    return list;
  }, [social]);

  const entries = useMemo(() => {
    if (!social) return [];
    const allEntries = collectPublicDeliberativePosts(social);
    const communityFilter = social.pollsCommunityFilter || null;
    const typeFilter = social.pollsTypeFilter || 'all';
    const q = searchQuery.trim().toLowerCase();

    const filtered = allEntries.filter((entry) => {
      if (communityFilter && entry.channel.id !== communityFilter) return false;
      if (!matchesPollsTypeFilter(entry.post, typeFilter)) return false;
      if (!q) return true;
      return (
        entry.post.title.toLowerCase().includes(q) ||
        entry.post.content.toLowerCase().includes(q) ||
        entry.post.flair.toLowerCase().includes(q) ||
        entry.server.name.toLowerCase().includes(q) ||
        entry.channel.name.toLowerCase().includes(q)
      );
    });

    const sortedPosts = sortForumPosts(
      filtered.map((e) => e.post),
      sortMode
    );
    const entryByPostId = new Map(filtered.map((e) => [e.post.id, e]));
    return sortedPosts
      .map((p) => entryByPostId.get(p.id))
      .filter((e): e is NonNullable<typeof e> => Boolean(e));
  }, [social, searchQuery, sortMode]);

  if (!social) return null;

  const mutatePost = (channelId: string, postId: string, fn: (post: ForumPost) => ForumPost) => {
    updateSocial((s) => ({
      ...s,
      forumPosts: {
        ...s.forumPosts,
        [channelId]: (s.forumPosts[channelId] || []).map((p) => (p.id === postId ? fn(p) : p)),
      },
    }));
  };

  const handleAddComment = (channelId: string, postId: string, parentId: string | null) => {
    const content = parentId ? replyDraft : commentDrafts[postId] || '';
    if (!content.trim()) return;
    const stance = commentStances[postId] || 'neutral';
    mutatePost(channelId, postId, (p) => ({
      ...p,
      comments: addNestedComment(p.comments, parentId, social.currentUserId, content, undefined, stance),
    }));
    if (parentId) {
      setReplyDraft('');
      setReplyingTo(null);
    } else {
      setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
    }
  };

  const handleCreatePollPost = (e: React.FormEvent) => {
    e.preventDefault();
    const targetChId = newTargetChannelId || publicCommunities[0]?.channelId;
    if (!newTitle.trim() || !targetChId) return;

    const cleanOptions = pollOptions.map((o) => o.trim()).filter(Boolean);
    const created: ForumPost = {
      id: uid('fp'),
      channelId: targetChId,
      authorId: social.currentUserId,
      title: newTitle.trim(),
      content: newBody.trim() || 'Open for community deliberation and voting.',
      flair: newFlair,
      poll:
        includePoll && cleanOptions.length >= 2
          ? {
              question: pollQuestion.trim() || newTitle.trim(),
              quorum: Math.max(2, pollQuorum),
              closesLabel: `Open ballot · Quorum ${Math.max(2, pollQuorum)} votes`,
              options: cleanOptions.map((label) => ({
                id: uid('popt'),
                label,
                votes: [],
              })),
            }
          : undefined,
      upvotes: [social.currentUserId],
      downvotes: [],
      awards: [],
      createdAt: new Date().toISOString(),
      comments: [],
    };

    updateSocial((s) => ({
      ...s,
      forumPosts: {
        ...s.forumPosts,
        [targetChId]: [created, ...(s.forumPosts[targetChId] || [])],
      },
    }));

    setNewTitle('');
    setNewBody('');
    setPollQuestion('');
    setPollOptions(['Support proposal', 'Revise & reconsider']);
    setComposerOpen(false);
    showToast('Published to Democratic Polls');
  };

  const renderComment = (channelId: string, postId: string, comment: ForumComment, depth = 0) => {
    const author = social.users[comment.authorId];
    const score = computeVoteScore(comment.upvotes, comment.downvotes);
    const hasUp = comment.upvotes.includes(social.currentUserId);
    const hasDown = comment.downvotes.includes(social.currentUserId);
    const isReplying = replyingTo?.postId === postId && replyingTo?.commentId === comment.id;

    return (
      <div
        key={comment.id}
        className={`${depth > 0 ? 'ml-5 pl-3 border-l border-neutral-200 dark:border-[#27272E]' : ''} pt-2.5`}
      >
        <div className="flex items-start gap-2">
          <UserAvatar user={author} size="xs" showStatus={false} />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center flex-wrap gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => author && openUserProfile(author.id)}
                className="font-semibold text-neutral-800 dark:text-[#ECECEF] hover:underline"
              >
                {author?.displayName || 'Member'}
              </button>
              {comment.stance === 'for' && (
                <span className="text-[10px] font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                  FOR
                </span>
              )}
              {comment.stance === 'against' && (
                <span className="text-[10px] font-mono font-semibold text-rose-600 dark:text-rose-400">
                  AGAINST
                </span>
              )}
              <span className="text-neutral-400 dark:text-[#666672]">
                · {formatRelativeTime(comment.createdAt)}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-neutral-700 dark:text-[#D5D5DC]">
              {comment.content}
            </p>
            <div className="flex items-center gap-3 text-[11px] text-neutral-500 dark:text-[#8E8E9B]">
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Upvote comment"
                  onClick={() =>
                    mutatePost(channelId, postId, (p) => ({
                      ...p,
                      comments: toggleCommentVote(p.comments, comment.id, social.currentUserId, 'up'),
                    }))
                  }
                  className={hasUp ? 'text-[var(--accent)]' : 'hover:text-neutral-900 dark:hover:text-white'}
                >
                  <ArrowBigUp className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono tabular-nums">{score}</span>
                <button
                  type="button"
                  aria-label="Downvote comment"
                  onClick={() =>
                    mutatePost(channelId, postId, (p) => ({
                      ...p,
                      comments: toggleCommentVote(p.comments, comment.id, social.currentUserId, 'down'),
                    }))
                  }
                  className={hasDown ? 'text-rose-500' : 'hover:text-neutral-900 dark:hover:text-white'}
                >
                  <ArrowBigDown className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() =>
                  setReplyingTo(isReplying ? null : { postId, commentId: comment.id })
                }
                className="hover:text-neutral-900 dark:hover:text-[#ECECEF] font-medium"
              >
                Reply
              </button>
            </div>

            {isReplying && (
              <div className="pt-1.5 flex items-center gap-1.5">
                <input
                  type="text"
                  autoFocus
                  value={replyDraft}
                  onChange={(e) => setReplyDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddComment(channelId, postId, comment.id);
                  }}
                  placeholder="Write a reply..."
                  className="flex-1 px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                />
                <button
                  type="button"
                  onClick={() => handleAddComment(channelId, postId, comment.id)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-white"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  Reply
                </button>
              </div>
            )}
          </div>
        </div>
        {comment.replies.map((rep) => renderComment(channelId, postId, rep, depth + 1))}
      </div>
    );
  };

  return (
    <div
      data-testid="polls-hub-stage"
      className="flex-1 h-full overflow-y-auto bg-neutral-50/70 dark:bg-[#111113]"
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 space-y-4">
        {/* Clean Commentary Forums Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-neutral-200/80 dark:border-[#27272E]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-neutral-200/80 dark:bg-[#1E1E24] text-neutral-800 dark:text-[#ECECEF] flex items-center justify-center shrink-0">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="text-[15.5px] font-semibold text-neutral-900 dark:text-[#ECECEF] leading-tight">
                Commentary Forums
              </h1>
              <p className="text-xs text-neutral-500 dark:text-[#8E8E9B]">
                Open Reddit-style threads, nested debates, RFCs &amp; community polls
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              updateSocial(
                (s) => ({
                  ...s,
                  activeSpace: 'dm',
                  dmSubView: 'democracy',
                }),
                false
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-[#1A1A20] border border-neutral-200 dark:border-[#2B2B33] text-neutral-700 dark:text-[#D4D4DC] hover:border-[var(--accent)] transition-colors cursor-pointer"
          >
            <Landmark className="w-3.5 h-3.5 text-blue-500" />
            <span>Open Verified Democracy</span>
          </button>
        </div>
        {/* Top Action & Sort Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-neutral-200/70 dark:bg-[#18181D] border border-neutral-200/90 dark:border-[#27272E]">
            {([
              { id: 'hot', label: 'Hot', icon: <Flame className="w-3.5 h-3.5" /> },
              { id: 'top', label: 'Top', icon: <TrendingUp className="w-3.5 h-3.5" /> },
              { id: 'new', label: 'New', icon: <Clock className="w-3.5 h-3.5" /> },
              { id: 'controversial', label: 'Controversial', icon: <Scale className="w-3.5 h-3.5" /> },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                data-testid={`polls-sort-${tab.id}`}
                onClick={() => setSortMode(tab.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  sortMode === tab.id
                    ? 'bg-white dark:bg-[#23232C] text-neutral-900 dark:text-[#ECECEF] shadow-2xs'
                    : 'text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end">
            <div className="relative flex-1 sm:w-52">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Search polls and proposals"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter polls & debates..."
                className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-xl bg-white dark:bg-[#18181D] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
              />
            </div>

            <button
              type="button"
              data-testid="new-poll-btn"
              onClick={() => {
                setNewTargetChannelId(social.pollsCommunityFilter || publicCommunities[0]?.channelId || '');
                setComposerOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white whitespace-nowrap shadow-xs hover:opacity-95 shrink-0"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Poll</span>
            </button>
          </div>
        </div>

        {/* Reddit-Style Democratic Feed Stream */}
        {entries.length === 0 ? (
          <div className="rounded-2xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] p-10 text-center space-y-2">
            <Vote className="w-7 h-7 mx-auto text-neutral-400" />
            <p className="text-sm font-semibold text-neutral-800 dark:text-[#ECECEF]">
              No matching polls or proposals
            </p>
            <p className="text-xs text-neutral-500 dark:text-[#9A9AA6]">
              Adjust your filters or start a new community vote above.
            </p>
          </div>
        ) : (
          <div className="space-y-3.5 pb-16">
            {entries.map(({ post, server, channel }) => {
              const author = social.users[post.authorId];
              const score = computeVoteScore(post.upvotes, post.downvotes);
              const hasUp = post.upvotes.includes(social.currentUserId);
              const hasDown = post.downvotes.includes(social.currentUserId);
              const totalComments = countAllComments(post.comments);
              const isExpanded = Boolean(expandedPostIds[post.id]);

              return (
                <article
                  key={post.id}
                  data-testid={`poll-post-${post.id}`}
                  className="rounded-2xl border border-neutral-200/90 dark:border-[#27272E] bg-white dark:bg-[#151518] overflow-hidden flex transition-colors hover:border-neutral-300 dark:hover:border-[#343440]"
                >
                  {/* Reddit-Style Left Vote Rail */}
                  <div className="w-12 shrink-0 bg-neutral-50/70 dark:bg-[#121216] border-r border-neutral-100 dark:border-[#202028] py-3 flex flex-col items-center gap-1 select-none">
                    <button
                      type="button"
                      data-testid={`poll-upvote-${post.id}`}
                      aria-label={`Upvote ${post.title}`}
                      onClick={() =>
                        mutatePost(channel.id, post.id, (p) =>
                          togglePostVote(p, social.currentUserId, 'up')
                        )
                      }
                      className={`p-1 rounded-lg transition-colors ${
                        hasUp
                          ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'text-neutral-400 hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:bg-neutral-200/60 dark:hover:bg-[#232329]'
                      }`}
                    >
                      <ArrowBigUp className={`w-5 h-5 ${hasUp ? 'fill-current' : ''}`} />
                    </button>
                    <span
                      data-testid={`poll-score-${post.id}`}
                      className={`text-xs font-mono tabular-nums font-bold ${
                        hasUp
                          ? 'text-[var(--accent)]'
                          : hasDown
                          ? 'text-rose-500'
                          : 'text-neutral-700 dark:text-[#ECECEF]'
                      }`}
                    >
                      {score}
                    </span>
                    <button
                      type="button"
                      data-testid={`poll-downvote-${post.id}`}
                      aria-label={`Downvote ${post.title}`}
                      onClick={() =>
                        mutatePost(channel.id, post.id, (p) =>
                          togglePostVote(p, social.currentUserId, 'down')
                        )
                      }
                      className={`p-1 rounded-lg transition-colors ${
                        hasDown
                          ? 'text-rose-500 bg-rose-500/10'
                          : 'text-neutral-400 hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:bg-neutral-200/60 dark:hover:bg-[#232329]'
                      }`}
                    >
                      <ArrowBigDown className={`w-5 h-5 ${hasDown ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  {/* Post Content Column */}
                  <div className="flex-1 min-w-0 p-4 space-y-3">
                    {/* Community & Author Meta */}
                    <div className="flex items-center flex-wrap gap-2 text-xs text-neutral-500 dark:text-[#8E8E9B]">
                      <button
                        type="button"
                        onClick={() => enterServerChannel(server.id, channel.id)}
                        className="inline-flex items-center gap-1.5 font-semibold text-neutral-800 dark:text-[#ECECEF] hover:underline"
                      >
                        <FluentEmoji emoji={server.icon || server.shortCode} size={14} />
                        <span>
                          {server.name} / {channel.name}
                        </span>
                      </button>
                      <span>·</span>
                      <button
                        type="button"
                        onClick={() => author && openUserProfile(author.id)}
                        className="hover:underline"
                      >
                        u/{author?.handle || 'member'}
                      </button>
                      <span>·</span>
                      <span>{formatRelativeTime(post.createdAt)}</span>
                      <span className="ml-auto text-[11px] font-mono text-[var(--accent)]">
                        {post.flair}
                      </span>
                    </div>

                    {/* Title & Body */}
                    <div className="space-y-1.5">
                      <h2 className="text-[15px] font-semibold leading-snug text-neutral-900 dark:text-[#ECECEF]">
                        {post.title}
                      </h2>
                      <p className="text-[13px] leading-relaxed text-neutral-600 dark:text-[#B4B4C0] whitespace-pre-line">
                        {post.content}
                      </p>
                    </div>

                    {/* Optional Visual Attachment */}
                    {post.mediaUrl && (
                      <div className="rounded-xl overflow-hidden border border-neutral-200/80 dark:border-[#27272E] max-h-64 bg-neutral-100 dark:bg-[#0E0E11]">
                        <img
                          src={post.mediaUrl}
                          alt={post.title}
                          className="w-full h-full max-h-64 object-cover"
                        />
                      </div>
                    )}

                    {/* Live Interactive Deliberative Ballot */}
                    {post.poll && (
                      <DeliberativePollCard
                        poll={post.poll}
                        currentUserId={social.currentUserId}
                        onVote={(optionId) =>
                          mutatePost(channel.id, post.id, (p) =>
                            toggleForumPollVote(p, optionId, social.currentUserId)
                          )
                        }
                      />
                    )}

                    {/* Action Bar */}
                    <div className="pt-1 flex items-center flex-wrap gap-1.5 text-xs text-neutral-500 dark:text-[#9A9AA6]">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedPostIds((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                        }
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg transition-colors ${
                          isExpanded
                            ? 'bg-neutral-200/80 dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF] font-medium'
                            : 'hover:bg-neutral-100 dark:hover:bg-[#232329] hover:text-neutral-900 dark:hover:text-[#ECECEF]'
                        }`}
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>
                          {totalComments} {totalComments === 1 ? 'Comment' : 'Comments'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          mutatePost(channel.id, post.id, (p) => addPostAward(p, '🏆'));
                          showToast('Awarded 🏆 to proposal');
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-[#232329] hover:text-neutral-900 dark:hover:text-[#ECECEF] transition-colors"
                      >
                        <Award className="w-3.5 h-3.5" />
                        <span>
                          Award
                          {post.awards.length > 0
                            ? ` (${post.awards.reduce((s, a) => s + a.count, 0)})`
                            : ''}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          saveMessageToWorkspace({
                            id: post.id,
                            conversationId: channel.id,
                            authorId: post.authorId,
                            content: `**${post.title}**\n\n${post.content}`,
                            createdAt: post.createdAt,
                            reactions: [],
                            attachments: [],
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-[#232329] hover:text-neutral-900 dark:hover:text-[#ECECEF] transition-colors"
                      >
                        <Bookmark className="w-3.5 h-3.5" />
                        <span>Save to Journal</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => enterServerChannel(server.id, channel.id)}
                        className="ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-[#232329] hover:text-neutral-900 dark:hover:text-[#ECECEF] transition-colors"
                      >
                        <span>Open Forum</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </div>

                    {/* Expandable Inline Nested Stance Comments */}
                    {isExpanded && (
                      <div className="pt-3 border-t border-neutral-200/80 dark:border-[#27272E] space-y-3">
                        <div className="space-y-2">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] text-neutral-400">Stance:</span>
                            {(['neutral', 'for', 'against'] as const).map((st) => {
                              const active = (commentStances[post.id] || 'neutral') === st;
                              return (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() =>
                                    setCommentStances((prev) => ({ ...prev, [post.id]: st }))
                                  }
                                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium capitalize transition-colors ${
                                    active
                                      ? st === 'for'
                                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                        : st === 'against'
                                        ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                        : 'bg-neutral-200 dark:bg-[#27272E] text-neutral-900 dark:text-[#ECECEF]'
                                      : 'text-neutral-500 hover:bg-neutral-100 dark:hover:bg-[#232329]'
                                  }`}
                                >
                                  {st}
                                </button>
                              );
                            })}
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={commentDrafts[post.id] || ''}
                              onChange={(e) =>
                                setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleAddComment(channel.id, post.id, null);
                              }}
                              placeholder="Add your deliberation argument..."
                              className="flex-1 px-3 py-1.5 text-xs rounded-xl bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                            />
                            <button
                              type="button"
                              onClick={() => handleAddComment(channel.id, post.id, null)}
                              disabled={!(commentDrafts[post.id] || '').trim()}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium text-white disabled:opacity-40"
                              style={{ backgroundColor: 'var(--accent)' }}
                            >
                              <Send className="w-3 h-3" />
                              <span>Post</span>
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1">
                          {post.comments.length === 0 ? (
                            <p className="text-xs text-neutral-400 py-1">
                              No comments yet — share the first perspective.
                            </p>
                          ) : (
                            post.comments.map((c) => renderComment(channel.id, post.id, c, 0))
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Create New Democratic Poll / Proposal Modal */}
      {composerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onClick={() => setComposerOpen(false)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-label="Create New Democratic Poll"
            data-testid="create-poll-modal"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreatePollPost}
            className="w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
                Create Democratic Poll / Proposal
              </h3>
              <button
                type="button"
                aria-label="Close new poll modal"
                onClick={() => setComposerOpen(false)}
                className="p-1 rounded-md text-neutral-400 hover:text-neutral-900 dark:hover:text-[#ECECEF]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-neutral-500 mb-1">
                  Community
                </label>
                <select
                  value={newTargetChannelId || publicCommunities[0]?.channelId || ''}
                  onChange={(e) => setNewTargetChannelId(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
                >
                  {publicCommunities.map((c) => (
                    <option key={c.channelId} value={c.channelId}>
                      {c.serverName} / {c.channelName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-neutral-500 mb-1">
                  Flair
                </label>
                <select
                  value={newFlair}
                  onChange={(e) => setNewFlair(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
                >
                  {FLAIRS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-neutral-500 mb-1">
                Proposal Title
              </label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. RFC-018: Weekly open critique schedule"
                className="w-full px-3 py-2 text-xs rounded-lg bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-neutral-500 mb-1">
                Context &amp; Arguments
              </label>
              <textarea
                rows={3}
                value={newBody}
                onChange={(e) => setNewBody(e.target.value)}
                placeholder="Outline the trade-offs and what we're deciding..."
                className="w-full px-3 py-2 text-xs rounded-lg bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF] resize-none"
              />
            </div>

            <div className="p-3 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#141418] space-y-2.5">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs font-semibold text-neutral-800 dark:text-[#ECECEF]">
                  Attach Interactive Ballot
                </span>
                <input
                  type="checkbox"
                  checked={includePoll}
                  onChange={(e) => setIncludePoll(e.target.checked)}
                  className="accent-[var(--accent)] w-4 h-4"
                />
              </label>

              {includePoll && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={pollQuestion}
                      onChange={(e) => setPollQuestion(e.target.value)}
                      placeholder="Ballot question (defaults to title)"
                      className="flex-1 px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
                    />
                    <input
                      type="number"
                      min={2}
                      max={100}
                      value={pollQuorum}
                      onChange={(e) => setPollQuorum(Number(e.target.value) || 4)}
                      aria-label="Quorum votes"
                      title="Quorum votes"
                      className="w-16 px-2 py-1.5 text-xs font-mono rounded-lg bg-white dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
                    />
                  </div>

                  {pollOptions.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) =>
                          setPollOptions((prev) =>
                            prev.map((item, i) => (i === idx ? e.target.value : item))
                          )
                        }
                        placeholder={`Option ${idx + 1}`}
                        className="flex-1 px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF]"
                      />
                      {pollOptions.length > 2 && (
                        <button
                          type="button"
                          aria-label={`Remove option ${idx + 1}`}
                          onClick={() =>
                            setPollOptions((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1 text-neutral-400 hover:text-rose-500"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}

                  {pollOptions.length < 5 && (
                    <button
                      type="button"
                      onClick={() => setPollOptions((prev) => [...prev, ''])}
                      className="text-xs font-medium text-[var(--accent)] hover:underline"
                    >
                      + Add option
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-neutral-500 hover:bg-neutral-100 dark:hover:bg-[#232329]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!newTitle.trim()}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white disabled:opacity-45"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Publish Poll
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
