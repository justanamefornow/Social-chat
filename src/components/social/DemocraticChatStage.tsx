import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowBigDown,
  ArrowBigUp,
  ArrowLeft,
  Award,
  BookmarkCheck,
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  Flame,
  Globe,
  Image as ImageIcon,
  Lock,
  MessageSquare,
  Plus,
  Share2,
  Shield,
  Sparkles,
  TrendingUp,
  Upload,
  Vote,
  X,
  Zap,
} from 'lucide-react';
import {
  CommentStance,
  ForumComment,
  ForumPost,
  ForumSortMode,
  Server,
  ServerChannel,
} from '../../types/workspace';
import { useWorkspace } from '../../store/WorkspaceContext';
import {
  addNestedComment,
  addPostAward,
  computeVoteScore,
  countAllComments,
  sortForumPosts,
  toggleCommentVote,
  toggleForumPollVote,
  togglePostVote,
} from '../../engine/forum';
import { FORUM_AWARD_EMOJIS } from '../../data/fluentEmojis';
import { compressImageToBase64, readFileAsDataUrl, uid } from '../../utils/id';
import { FluentEmoji } from '../FluentEmoji';
import { UserAvatar } from './UserAvatar';
import { DeliberativePollCard } from './DeliberativePollCard';

interface DemocraticChatStageProps {
  server: Server;
  channel: ServerChannel;
}

const FLAIR_PRESETS = ['RFC / Proposal', 'Debate', 'Research', 'Showcase', 'Question'];

const BANNER_PRESETS = [
  'linear-gradient(135deg, #111113 0%, #1e3a8a 52%, #0f172a 100%)',
  'linear-gradient(135deg, #111113 0%, #065f46 55%, #0f172a 100%)',
  'linear-gradient(135deg, #18181b 0%, #581c87 55%, #111113 100%)',
  'linear-gradient(135deg, #1c1917 0%, #9a3412 55%, #111113 100%)',
];

function formatRelativeTime(iso: string): string {
  const diffMins = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));
  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const hrs = Math.floor(diffMins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function renderSimpleMarkdown(text: string): React.ReactNode {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5">
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} className="h-1" />;
        const html = line
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
          .replace(/\*(.+?)\*/g, '<em>$1</em>')
          .replace(
            /`([^`]+)`/g,
            '<code class="px-1 py-0.5 rounded bg-neutral-100 dark:bg-[#232329] font-mono text-[12px]">$1</code>'
          );
        return (
          <p
            key={i}
            className="leading-relaxed"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      })}
    </div>
  );
}

export const DemocraticChatStage: React.FC<DemocraticChatStageProps> = ({
  server,
  channel,
}) => {
  const { state, updateSocial, saveForumPostToWorkspace, openUserProfile, showToast } =
    useWorkspace();
  const social = state.social;

  const [sortMode, setSortMode] = useState<ForumSortMode>('hot');
  const [flairFilter, setFlairFilter] = useState<string>('All');
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [rulesExpanded, setRulesExpanded] = useState(false);
  const [bannerMenuOpen, setBannerMenuOpen] = useState(false);
  const [awardPickerPostId, setAwardPickerPostId] = useState<string | null>(null);

  // Create Post modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newFlair, setNewFlair] = useState(FLAIR_PRESETS[0]);
  const [newBody, setNewBody] = useState('');
  const [newMediaUrl, setNewMediaUrl] = useState('');
  const [newMediaType, setNewMediaType] = useState<'image' | 'gif' | 'video' | undefined>(
    undefined
  );
  const [attachPoll, setAttachPoll] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['Approve proposal', 'Revise & reconsider']);
  const [pollQuorum, setPollQuorum] = useState(4);

  // Comment state
  const [rootCommentDraft, setRootCommentDraft] = useState('');
  const [rootStance, setRootStance] = useState<CommentStance>('neutral');
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [replyStance, setReplyStance] = useState<CommentStance>('neutral');
  const [collapsedComments, setCollapsedComments] = useState<Record<string, boolean>>({});

  const bannerFileRef = useRef<HTMLInputElement>(null);
  const postMediaRef = useRef<HTMLInputElement>(null);

  const posts = useMemo(
    () => (social?.forumPosts?.[channel.id] || []),
    [social?.forumPosts, channel.id]
  );

  const sortedPosts = useMemo(() => {
    const filtered =
      flairFilter === 'All' ? posts : posts.filter((p) => p.flair === flairFilter);
    return sortForumPosts(filtered, sortMode);
  }, [posts, flairFilter, sortMode]);

  const selectedPost = useMemo(
    () => (selectedPostId ? posts.find((p) => p.id === selectedPostId) || null : null),
    [posts, selectedPostId]
  );

  if (!social) return null;

  const currentUserId = social.currentUserId;
  const memberCount = Object.keys(server.memberRoles).length;
  const onlineCount = Object.keys(server.memberRoles).filter(
    (uid) => social.users[uid]?.status === 'online'
  ).length;

  const getAuthorRole = (userId: string) => {
    const roleIds = server.memberRoles[userId] || [];
    const roles = roleIds
      .map((rid) => server.roles.find((r) => r.id === rid))
      .filter(Boolean)
      .sort((a, b) => (a!.position || 99) - (b!.position || 99));
    return roles[0] || null;
  };

  const updateChannelPosts = (updater: (list: ForumPost[]) => ForumPost[]) => {
    updateSocial((s) => ({
      ...s,
      forumPosts: {
        ...(s.forumPosts || {}),
        [channel.id]: updater(s.forumPosts?.[channel.id] || []),
      },
    }));
  };

  const updateChannelMeta = (updater: (c: ServerChannel) => ServerChannel) => {
    updateSocial((s) => {
      const srv = s.servers[server.id];
      if (!srv) return s;
      return {
        ...s,
        servers: {
          ...s.servers,
          [server.id]: {
            ...srv,
            channels: srv.channels.map((c) => (c.id === channel.id ? updater(c) : c)),
          },
        },
      };
    });
  };

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressImageToBase64(file, 1400, 0.82);
    updateChannelMeta((c) => ({ ...c, banner: dataUrl }));
    setBannerMenuOpen(false);
    showToast('Updated community banner');
    e.target.value = '';
  };

  const handlePostMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type.startsWith('video/')) {
      const url = await readFileAsDataUrl(file);
      setNewMediaUrl(url);
      setNewMediaType('video');
    } else if (file.type === 'image/gif') {
      const url = await readFileAsDataUrl(file);
      setNewMediaUrl(url);
      setNewMediaType('gif');
    } else {
      const url = await compressImageToBase64(file, 1200, 0.84);
      setNewMediaUrl(url);
      setNewMediaType('image');
    }
    e.target.value = '';
  };

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const validPollOpts = pollOptions.map((o) => o.trim()).filter(Boolean);
    const poll =
      attachPoll && validPollOpts.length >= 2
        ? {
            question: pollQuestion.trim() || newTitle.trim(),
            quorum: Math.max(1, Number(pollQuorum) || 3),
            options: validPollOpts.map((label) => ({
              id: uid('popt'),
              label,
              votes: [],
            })),
          }
        : undefined;

    const post: ForumPost = {
      id: uid('fp'),
      channelId: channel.id,
      authorId: currentUserId,
      title: newTitle.trim(),
      content: newBody.trim() || 'Open for community discussion and votes.',
      flair: newFlair,
      mediaUrl: newMediaUrl || undefined,
      mediaType: newMediaType,
      upvotes: [currentUserId],
      downvotes: [],
      awards: [],
      poll,
      comments: [],
      createdAt: new Date().toISOString(),
    };
    updateChannelPosts((list) => [post, ...list]);
    setCreateOpen(false);
    setNewTitle('');
    setNewBody('');
    setNewMediaUrl('');
    setNewMediaType(undefined);
    setAttachPoll(false);
    setPollQuestion('');
    setPollOptions(['Approve proposal', 'Revise & reconsider']);
    setPollQuorum(4);
    showToast(poll ? 'Published deliberative poll' : 'Published post to Democratic Chat');
  };

  const handleVotePost = (postId: string, dir: 'up' | 'down') => {
    updateChannelPosts((list) =>
      list.map((p) => (p.id === postId ? togglePostVote(p, currentUserId, dir) : p))
    );
  };

  const handleVotePoll = (postId: string, optionId: string) => {
    updateChannelPosts((list) =>
      list.map((p) => (p.id === postId ? toggleForumPollVote(p, optionId, currentUserId) : p))
    );
  };

  const handleAwardPost = (postId: string, emoji: string) => {
    updateChannelPosts((list) =>
      list.map((p) => (p.id === postId ? addPostAward(p, emoji) : p))
    );
    setAwardPickerPostId(null);
    showToast(`Awarded ${emoji} reaction`);
  };

  const handleAddComment = (
    postId: string,
    parentCommentId: string | null,
    text: string,
    stance: CommentStance = 'neutral'
  ) => {
    if (!text.trim()) return;
    updateChannelPosts((list) =>
      list.map((p) =>
        p.id === postId
          ? {
              ...p,
              comments: addNestedComment(p.comments, parentCommentId, currentUserId, text, stance),
            }
          : p
      )
    );
    if (parentCommentId) {
      setReplyingToId(null);
      setReplyDraft('');
      setReplyStance('neutral');
    } else {
      setRootCommentDraft('');
      setRootStance('neutral');
    }
  };

  const handleVoteComment = (postId: string, commentId: string, dir: 'up' | 'down') => {
    updateChannelPosts((list) =>
      list.map((p) =>
        p.id === postId
          ? { ...p, comments: toggleCommentVote(p.comments, commentId, currentUserId, dir) }
          : p
      )
    );
  };

  const handleSharePost = (post: ForumPost) => {
    const shareText = `[${channel.name}] ${post.title} — ${computeVoteScore(post.upvotes, post.downvotes)} votes`;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shareText).catch(() => {});
    }
    showToast('Copied post summary to clipboard');
  };

  const renderCommentTree = (comment: ForumComment, postId: string, depth = 0) => {
    const author = social.users[comment.authorId];
    const role = getAuthorRole(comment.authorId);
    const score = computeVoteScore(comment.upvotes, comment.downvotes);
    const upvoted = comment.upvotes.includes(currentUserId);
    const downvoted = comment.downvotes.includes(currentUserId);
    const isCollapsed = Boolean(collapsedComments[comment.id]);
    const hiddenReplies = countAllComments(comment.replies);

    return (
      <div key={comment.id} className={depth > 0 ? 'mt-3' : 'mt-4'}>
        <div className="flex gap-2.5">
          {/* Left Avatar + Clickable Vertical Collapse Thread Line */}
          <div className="flex flex-col items-center shrink-0">
            <button
              type="button"
              onClick={() => author && openUserProfile(author.id, false)}
              className="focus:outline-none"
            >
              <UserAvatar user={author} size="xs" />
            </button>
            <button
              type="button"
              aria-label={isCollapsed ? 'Expand comment thread' : 'Collapse comment thread'}
              title={isCollapsed ? 'Expand thread' : 'Click line to collapse thread'}
              onClick={() =>
                setCollapsedComments((prev) => ({ ...prev, [comment.id]: !prev[comment.id] }))
              }
              className="flex-1 w-4 mt-1.5 flex justify-center group/line cursor-pointer"
            >
              <span className="w-[2px] h-full rounded-full bg-neutral-200 dark:bg-[#27272E] group-hover/line:bg-[var(--accent)] transition-colors" />
            </button>
          </div>

          {/* Comment Body & Nested Replies */}
          <div className="flex-1 min-w-0 pb-1">
            <div className="flex items-center gap-2 flex-wrap text-xs">
              <button
                type="button"
                onClick={() => author && openUserProfile(author.id, false)}
                className="font-semibold text-neutral-900 dark:text-[#ECECEF] hover:underline"
              >
                {author?.displayName || 'Member'}
              </button>
              {role && (
                <span
                  className="text-[10px] font-medium"
                  style={{ color: role.color }}
                >
                  {role.name}
                </span>
              )}
              {comment.stance && comment.stance !== 'neutral' && (
                <span
                  className={`text-[10px] font-mono uppercase tracking-wider font-semibold ${
                    comment.stance === 'for'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  · {comment.stance === 'for' ? 'For' : 'Against'}
                </span>
              )}
              <span className="text-neutral-400 dark:text-[#666672] font-mono text-[11px]">
                · {formatRelativeTime(comment.createdAt)}
              </span>
              {isCollapsed && (
                <button
                  type="button"
                  onClick={() =>
                    setCollapsedComments((prev) => ({ ...prev, [comment.id]: false }))
                  }
                  className="text-[11px] font-mono text-[var(--accent)] hover:underline"
                >
                  [+ {hiddenReplies + 1} collapsed]
                </button>
              )}
            </div>

            {!isCollapsed && (
              <>
                <div className="mt-1 text-sm text-neutral-800 dark:text-[#ECECEF]">
                  {renderSimpleMarkdown(comment.content)}
                </div>

                {/* Per-comment Vote & Inline Reply Controls */}
                <div className="mt-2 flex items-center gap-3 text-xs text-neutral-500 dark:text-[#9A9AA6]">
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Upvote comment"
                      onClick={() => handleVoteComment(postId, comment.id, 'up')}
                      className={`p-0.5 rounded hover:bg-neutral-100 dark:hover:bg-[#232329] ${
                        upvoted ? 'text-orange-500' : ''
                      }`}
                    >
                      <ArrowBigUp className={`w-4 h-4 ${upvoted ? 'fill-current' : ''}`} />
                    </button>
                    <span
                      className={`font-mono tabular-nums font-semibold ${
                        upvoted
                          ? 'text-orange-500'
                          : downvoted
                          ? 'text-blue-500'
                          : 'text-neutral-700 dark:text-[#ECECEF]'
                      }`}
                    >
                      {score}
                    </span>
                    <button
                      type="button"
                      aria-label="Downvote comment"
                      onClick={() => handleVoteComment(postId, comment.id, 'down')}
                      className={`p-0.5 rounded hover:bg-neutral-100 dark:hover:bg-[#232329] ${
                        downvoted ? 'text-blue-500' : ''
                      }`}
                    >
                      <ArrowBigDown className={`w-4 h-4 ${downvoted ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setReplyingToId(replyingToId === comment.id ? null : comment.id);
                      setReplyDraft('');
                    }}
                    className="inline-flex items-center gap-1 hover:text-neutral-900 dark:hover:text-[#ECECEF] font-medium"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Reply</span>
                  </button>
                </div>

                {/* Inline Reply Composer */}
                {replyingToId === comment.id && (
                  <div className="mt-2.5 space-y-2 max-w-xl">
                    <textarea
                      rows={2}
                      autoFocus
                      value={replyDraft}
                      onChange={(e) => setReplyDraft(e.target.value)}
                      placeholder={`Reply to ${author?.displayName || 'comment'}...`}
                      className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:border-[var(--accent)]"
                    />
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="inline-flex items-center gap-1 text-[11px]">
                        {(['for', 'neutral', 'against'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setReplyStance(st)}
                            className={`px-2 py-0.5 rounded-md border font-medium transition-colors ${
                              replyStance === st
                                ? st === 'for'
                                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                  : st === 'against'
                                  ? 'border-rose-500/60 bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                  : 'border-neutral-300 dark:border-[#3A3A46] bg-neutral-100 dark:bg-[#232329] text-neutral-800 dark:text-[#ECECEF]'
                                : 'border-transparent text-neutral-400 hover:text-neutral-700 dark:hover:text-[#ECECEF]'
                            }`}
                          >
                            {st === 'for' ? 'For' : st === 'against' ? 'Against' : 'Neutral'}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setReplyingToId(null)}
                          className="px-2.5 py-1 rounded-lg text-xs text-neutral-500 hover:bg-neutral-100 dark:hover:bg-[#232329]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddComment(postId, comment.id, replyDraft, replyStance)}
                          className="px-3 py-1 rounded-lg text-xs font-medium text-white"
                          style={{ backgroundColor: 'var(--accent)' }}
                        >
                          Post Reply
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Recursive Nested Replies */}
                {comment.replies.length > 0 && (
                  <div className="mt-1">
                    {comment.replies.map((reply) => renderCommentTree(reply, postId, depth + 1))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderPostCard = (post: ForumPost, fullView = false) => {
    const author = social.users[post.authorId];
    const role = getAuthorRole(post.authorId);
    const score = computeVoteScore(post.upvotes, post.downvotes);
    const upvoted = post.upvotes.includes(currentUserId);
    const downvoted = post.downvotes.includes(currentUserId);
    const totalComments = countAllComments(post.comments);

    return (
      <article
        key={post.id}
        className={`flex rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] transition-colors ${
          fullView ? '' : 'hover:border-neutral-300 dark:hover:border-[#363642]'
        }`}
      >
        {/* Left Vote Column */}
        <div className="w-12 shrink-0 flex flex-col items-center py-3 gap-1 border-r border-neutral-100 dark:border-[#27272E]/60 bg-neutral-50/50 dark:bg-[#131316] rounded-l-xl">
          <button
            type="button"
            aria-label={`Upvote ${post.title}`}
            onClick={(e) => {
              e.stopPropagation();
              handleVotePost(post.id, 'up');
            }}
            className={`p-1 rounded-md hover:bg-neutral-200/70 dark:hover:bg-[#232329] transition-colors ${
              upvoted ? 'text-orange-500' : 'text-neutral-400 dark:text-[#9A9AA6]'
            }`}
          >
            <ArrowBigUp className={`w-5 h-5 ${upvoted ? 'fill-current' : ''}`} />
          </button>
          <span
            className={`text-xs font-mono tabular-nums font-bold ${
              upvoted
                ? 'text-orange-500'
                : downvoted
                ? 'text-blue-500'
                : 'text-neutral-800 dark:text-[#ECECEF]'
            }`}
          >
            {score}
          </span>
          <button
            type="button"
            aria-label={`Downvote ${post.title}`}
            onClick={(e) => {
              e.stopPropagation();
              handleVotePost(post.id, 'down');
            }}
            className={`p-1 rounded-md hover:bg-neutral-200/70 dark:hover:bg-[#232329] transition-colors ${
              downvoted ? 'text-blue-500' : 'text-neutral-400 dark:text-[#9A9AA6]'
            }`}
          >
            <ArrowBigDown className={`w-5 h-5 ${downvoted ? 'fill-current' : ''}`} />
          </button>
        </div>

        {/* Post Content Body */}
        <div className="flex-1 min-w-0 p-4">
          {/* Meta Header */}
          <div className="flex items-center gap-2 flex-wrap text-xs text-neutral-500 dark:text-[#9A9AA6]">
            {post.flair && (
              <span className="font-semibold text-[var(--accent)]">[{post.flair}]</span>
            )}
            <button
              type="button"
              onClick={() => author && openUserProfile(author.id, false)}
              className="inline-flex items-center gap-1.5 hover:underline text-neutral-800 dark:text-[#ECECEF] font-medium"
            >
              <UserAvatar user={author} size="xs" />
              <span>{author?.displayName || 'Member'}</span>
            </button>
            {role && (
              <span className="text-[11px] font-medium" style={{ color: role.color }}>
                · {role.name}
              </span>
            )}
            <span className="font-mono text-[11px] text-neutral-400 dark:text-[#666672]">
              · {formatRelativeTime(post.createdAt)}
            </span>

            {/* Awards Strip */}
            {post.awards.length > 0 && (
              <div className="inline-flex items-center gap-1.5 ml-auto">
                {post.awards.map((aw) => (
                  <span
                    key={aw.emoji}
                    className="inline-flex items-center gap-1 text-[11px] font-mono tabular-nums text-neutral-600 dark:text-[#9A9AA6]"
                  >
                    <FluentEmoji emoji={aw.emoji} size={15} />
                    <span>{aw.count}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Title */}
          {fullView ? (
            <h2 className="mt-2 text-lg font-bold tracking-tight text-neutral-900 dark:text-[#ECECEF]">
              {post.title}
            </h2>
          ) : (
            <button
              type="button"
              onClick={() => setSelectedPostId(post.id)}
              className="mt-1.5 text-left block w-full text-base font-bold tracking-tight text-neutral-900 dark:text-[#ECECEF] hover:text-[var(--accent)] transition-colors"
            >
              {post.title}
            </button>
          )}

          {/* Markdown Content */}
          <div
            className={`mt-2 text-sm text-neutral-700 dark:text-[#ECECEF]/90 ${
              fullView ? '' : 'line-clamp-4'
            }`}
          >
            {renderSimpleMarkdown(post.content)}
          </div>

          {/* Embedded Deliberative Poll */}
          {post.poll && (
            <div className="mt-3 max-w-2xl">
              <DeliberativePollCard
                poll={post.poll}
                currentUserId={currentUserId}
                onVote={(optId) => handleVotePoll(post.id, optId)}
              />
            </div>
          )}

          {/* Embedded Image / GIF / Video */}
          {post.mediaUrl && (
            <div className="mt-3 rounded-xl overflow-hidden border border-neutral-200 dark:border-[#27272E] bg-neutral-950/90 max-w-2xl">
              {post.mediaType === 'video' ? (
                <video src={post.mediaUrl} controls className="w-full max-h-[380px] object-contain" />
              ) : (
                <img
                  src={post.mediaUrl}
                  alt={post.title}
                  referrerPolicy="no-referrer"
                  className={`w-full ${fullView ? 'max-h-[460px]' : 'max-h-[300px]'} object-cover`}
                />
              )}
            </div>
          )}

          {/* Bottom Action Bar */}
          <div className="mt-3.5 pt-2.5 border-t border-neutral-100 dark:border-[#27272E]/70 flex items-center gap-2 flex-wrap text-xs text-neutral-500 dark:text-[#9A9AA6]">
            <button
              type="button"
              onClick={() => setSelectedPostId(post.id)}
              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-neutral-100 dark:hover:bg-[#232329] hover:text-neutral-900 dark:hover:text-[#ECECEF] transition-colors"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span className="font-mono tabular-nums">{totalComments}</span>
              <span>{totalComments === 1 ? 'Comment' : 'Comments'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleSharePost(post)}
              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-neutral-100 dark:hover:bg-[#232329] hover:text-neutral-900 dark:hover:text-[#ECECEF] transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share</span>
            </button>

            <button
              type="button"
              onClick={() => saveForumPostToWorkspace(post)}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-neutral-100 dark:hover:bg-[#232329] transition-colors ${
                post.savedToWorkspace
                  ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                  : 'hover:text-neutral-900 dark:hover:text-[#ECECEF]'
              }`}
            >
              {post.savedToWorkspace ? (
                <BookmarkCheck className="w-3.5 h-3.5" />
              ) : (
                <BookmarkPlus className="w-3.5 h-3.5" />
              )}
              <span>{post.savedToWorkspace ? 'Saved to OS' : 'Save to Private OS'}</span>
            </button>

            {/* Award / 3D Fluent Emoji Reaction */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setAwardPickerPostId(awardPickerPostId === post.id ? null : post.id)
                }
                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-neutral-100 dark:hover:bg-[#232329] hover:text-neutral-900 dark:hover:text-[#ECECEF] transition-colors"
              >
                <Award className="w-3.5 h-3.5" />
                <span>Award</span>
              </button>

              {awardPickerPostId === post.id && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setAwardPickerPostId(null)}
                  />
                  <div className="absolute left-0 bottom-full mb-1.5 z-40 p-1.5 rounded-xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-xl flex items-center gap-1">
                    {FORUM_AWARD_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => handleAwardPost(post.id, em)}
                        className="w-8 h-8 rounded-lg hover:bg-neutral-100 dark:hover:bg-[#232329] flex items-center justify-center transition-transform hover:scale-115"
                      >
                        <FluentEmoji emoji={em} size={22} />
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </article>
    );
  };

  const bannerVal =
    channel.banner || 'linear-gradient(135deg, #111113 0%, #1e3a8a 52%, #0f172a 100%)';
  const isImageBanner = bannerVal.startsWith('data:image') || bannerVal.startsWith('http');

  return (
    <div className="h-full w-full overflow-y-auto bg-[#F8F8F9] dark:bg-[#111113]">
      <input
        ref={bannerFileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleBannerUpload}
      />

      {/* Full Post & Nested Comment View */}
      {selectedPost ? (
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 space-y-5 pb-20">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setSelectedPostId(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to {channel.name}</span>
            </button>
            <span className="text-xs font-mono tabular-nums text-neutral-400 dark:text-[#9A9AA6]">
              {countAllComments(selectedPost.comments)} comments
            </span>
          </div>

          {renderPostCard(selectedPost, true)}

          {/* Top-Level Comment Composer with For / Neutral / Against Stance */}
          <div className="rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label
                htmlFor="forum-root-comment"
                className="block text-xs font-semibold text-neutral-700 dark:text-[#ECECEF]"
              >
                Add argument to the deliberation
              </label>
              <div className="inline-flex items-center gap-1 text-[11px]">
                <span className="text-neutral-400 dark:text-[#666672] mr-1">Stance:</span>
                {(['for', 'neutral', 'against'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setRootStance(st)}
                    className={`px-2 py-0.5 rounded-md border font-medium transition-colors ${
                      rootStance === st
                        ? st === 'for'
                          ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : st === 'against'
                          ? 'border-rose-500/60 bg-rose-500/15 text-rose-600 dark:text-rose-400'
                          : 'border-neutral-300 dark:border-[#3A3A46] bg-neutral-100 dark:bg-[#232329] text-neutral-800 dark:text-[#ECECEF]'
                        : 'border-neutral-200 dark:border-[#27272E] text-neutral-500 dark:text-[#9A9AA6]'
                    }`}
                  >
                    {st === 'for' ? 'For' : st === 'against' ? 'Against' : 'Neutral'}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              id="forum-root-comment"
              rows={3}
              value={rootCommentDraft}
              onChange={(e) => setRootCommentDraft(e.target.value)}
              placeholder="Share your reasoning, evidence, or counter-argument (supports **bold** and `code`)..."
              className="w-full px-3 py-2 text-sm rounded-xl bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:border-[var(--accent)]"
            />
            <div className="flex justify-end">
              <button
                type="button"
                disabled={!rootCommentDraft.trim()}
                onClick={() => handleAddComment(selectedPost.id, null, rootCommentDraft, rootStance)}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white disabled:opacity-40"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Post Argument
              </button>
            </div>
          </div>

          {/* Infinitely Nested Collapsible Comment Tree */}
          <div className="rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] p-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-neutral-400 dark:text-[#9A9AA6] pb-2 border-b border-neutral-100 dark:border-[#27272E]">
              Nested Discussion Tree (Click vertical line to collapse branch)
            </div>
            {selectedPost.comments.length === 0 ? (
              <p className="py-8 text-center text-xs text-neutral-400 dark:text-[#666672]">
                No comments yet. Start the thread above.
              </p>
            ) : (
              <div>
                {selectedPost.comments.map((cmt) => renderCommentTree(cmt, selectedPost.id, 0))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Community Header + Scroll-Down Post Feed */
        <div className="pb-20">
          {/* Top Community Header with Customizable Banner */}
          <div className="border-b border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518]">
            <div
              className="h-32 sm:h-40 w-full relative overflow-hidden group"
              style={!isImageBanner ? { background: bannerVal } : undefined}
            >
              {isImageBanner && (
                <img
                  src={bannerVal}
                  alt={`${channel.name} banner`}
                  className="w-full h-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />

              {/* Customize Banner Control */}
              <div className="absolute right-4 top-3 z-20">
                <button
                  type="button"
                  onClick={() => setBannerMenuOpen((v) => !v)}
                  className="px-2.5 py-1 rounded-lg bg-black/50 hover:bg-black/70 text-white text-xs font-medium backdrop-blur-xs border border-white/15 inline-flex items-center gap-1.5"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Edit Banner</span>
                </button>
                {bannerMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setBannerMenuOpen(false)}
                    />
                    <div className="absolute right-0 top-full mt-1.5 z-40 w-64 rounded-xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl p-3 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-neutral-800 dark:text-[#ECECEF]">
                          Channel Banner
                        </span>
                        <button
                          type="button"
                          onClick={() => bannerFileRef.current?.click()}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-white"
                          style={{ backgroundColor: 'var(--accent)' }}
                        >
                          <Upload className="w-3 h-3" />
                          Upload
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {BANNER_PRESETS.map((bg, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              updateChannelMeta((c) => ({ ...c, banner: bg }));
                              setBannerMenuOpen(false);
                            }}
                            className="h-9 rounded-lg border border-neutral-200 dark:border-[#27272E] hover:ring-2 hover:ring-[var(--accent)]"
                            style={{ background: bg }}
                          />
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Community Identity Row */}
            <div className="max-w-4xl mx-auto px-4 sm:px-6 pb-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 -mt-6 relative z-10">
                <div className="flex items-end gap-3.5 min-w-0">
                  <div className="w-14 h-14 rounded-2xl bg-white dark:bg-[#1C1C20] border-2 border-white dark:border-[#151518] shadow-md flex items-center justify-center shrink-0">
                    <FluentEmoji emoji={channel.icon || '🗳️'} size={34} />
                  </div>
                  <div className="min-w-0 pb-0.5">
                    <h1 className="text-xl font-bold tracking-tight text-neutral-900 dark:text-[#ECECEF] truncate">
                      {channel.name}
                    </h1>
                    <div className="text-xs text-neutral-500 dark:text-[#9A9AA6] font-mono tabular-nums flex items-center gap-2 flex-wrap">
                      <span>{memberCount} members</span>
                      <span>·</span>
                      <span className="text-emerald-600 dark:text-emerald-400">
                        {onlineCount} online
                      </span>
                      <span>·</span>
                      <span>{posts.length} posts</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const nextPublic = !(channel.isPublic !== false);
                      updateChannelMeta((c) => ({ ...c, isPublic: nextPublic }));
                      showToast(
                        nextPublic
                          ? 'Channel is now Public in Global Feed'
                          : 'Channel set to Server-Only (Private)'
                      );
                    }}
                    title="Toggle visibility in Global Discovery Feed & Server Website"
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap ${
                      channel.isPublic !== false
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-600 dark:text-[#9A9AA6]'
                    }`}
                  >
                    {channel.isPublic !== false ? (
                      <>
                        <Globe className="w-3.5 h-3.5" />
                        <span>Public in Global Feed</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        <span>Server-Only</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setCreateOpen(true)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white shadow-sm hover:opacity-95 whitespace-nowrap shrink-0"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create Post</span>
                  </button>
                </div>
              </div>

              {/* Description & Collapsible Community Rules */}
              {(channel.topic || channel.rules) && (
                <div className="mt-3.5 pt-3 border-t border-neutral-100 dark:border-[#27272E]/70 space-y-2">
                  {channel.topic && (
                    <p className="text-xs text-neutral-600 dark:text-[#9A9AA6] leading-relaxed">
                      {channel.topic}
                    </p>
                  )}
                  {channel.rules && (
                    <div>
                      <button
                        type="button"
                        onClick={() => setRulesExpanded((v) => !v)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF]"
                      >
                        <Shield className="w-3.5 h-3.5 text-[var(--accent)]" />
                        <span>Community Charter &amp; Rules</span>
                        {rulesExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                      {rulesExpanded && (
                        <div className="mt-2 p-3 rounded-xl bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-xs text-neutral-700 dark:text-[#ECECEF] whitespace-pre-line leading-relaxed">
                          {channel.rules}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Sort Tabs + Flair Filter Bar + Feed */}
          <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {/* Sort Tabs */}
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#151518] border border-neutral-200 dark:border-[#27272E] self-start">
                {([
                  { id: 'hot', label: 'Hot', icon: Flame },
                  { id: 'top', label: 'Top', icon: TrendingUp },
                  { id: 'new', label: 'New', icon: Sparkles },
                  { id: 'controversial', label: 'Controversial', icon: Zap },
                ] as const).map((tab) => {
                  const Icon = tab.icon;
                  const active = sortMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSortMode(tab.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Flair Filter Buttons */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {['All', ...FLAIR_PRESETS].map((fl) => (
                  <button
                    key={fl}
                    type="button"
                    onClick={() => setFlairFilter(fl)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border whitespace-nowrap transition-colors ${
                      flairFilter === fl
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-neutral-900 dark:text-[#ECECEF]'
                        : 'border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF]'
                    }`}
                  >
                    {fl}
                  </button>
                ))}
              </div>
            </div>

            {/* Post Cards Feed */}
            {sortedPosts.length === 0 ? (
              <div className="rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] p-12 text-center space-y-3">
                <div className="flex justify-center">
                  <FluentEmoji emoji="🗳️" size={40} />
                </div>
                <div className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
                  No posts match this filter yet
                </div>
                <p className="text-xs text-neutral-500 dark:text-[#9A9AA6]">
                  Publish a proposal, debate, or visual showcase for the community to vote on.
                </p>
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create First Post</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3.5">
                {sortedPosts.map((post) => renderPostCard(post, false))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create Post Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setCreateOpen(false)}
        >
          <form
            role="dialog"
            aria-label="Create Democratic Post"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreatePost}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FluentEmoji emoji={channel.icon || '🗳️'} size={20} />
                <h3 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
                  Create Post in {channel.name}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setCreateOpen(false)}
                className="p-1 rounded text-neutral-400 hover:text-neutral-700 dark:hover:text-[#ECECEF]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="forum-post-title"
                className="block text-xs font-medium text-neutral-600 dark:text-[#9A9AA6]"
              >
                Title
              </label>
              <input
                id="forum-post-title"
                autoFocus
                required
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. RFC-015: Proposal for offline citation sync..."
                className="w-full px-3 py-2 text-sm rounded-xl bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-neutral-600 dark:text-[#9A9AA6]">
                Flair Tag
              </span>
              <div className="flex flex-wrap gap-1.5">
                {FLAIR_PRESETS.map((fl) => (
                  <button
                    key={fl}
                    type="button"
                    onClick={() => setNewFlair(fl)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                      newFlair === fl
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-neutral-900 dark:text-[#ECECEF]'
                        : 'border-neutral-200 dark:border-[#27272E] text-neutral-500 dark:text-[#9A9AA6]'
                    }`}
                  >
                    {fl}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="forum-post-body"
                className="block text-xs font-medium text-neutral-600 dark:text-[#9A9AA6]"
              >
                Markdown Body
              </label>
              <textarea
                id="forum-post-body"
                rows={4}
                value={newBody}
                onChange={(e) => setNewBody(e.target.value)}
                placeholder="Write your proposal, questions, or analysis (supports **bold**, *italic*, `code`)..."
                className="w-full px-3 py-2 text-sm rounded-xl bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            {/* Optional Deliberative Poll Builder */}
            <div className="rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#151518] p-3 space-y-2.5">
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-800 dark:text-[#ECECEF]">
                  <Vote className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>Attach Deliberative Poll</span>
                </span>
                <input
                  type="checkbox"
                  checked={attachPoll}
                  onChange={(e) => setAttachPoll(e.target.checked)}
                  className="accent-[var(--accent)] w-4 h-4"
                />
              </label>

              {attachPoll && (
                <div className="space-y-2 pt-1.5 border-t border-neutral-200/80 dark:border-[#27272E]">
                  <input
                    type="text"
                    value={pollQuestion}
                    onChange={(e) => setPollQuestion(e.target.value)}
                    placeholder="Poll question (defaults to post title)"
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF]"
                  />
                  <div className="space-y-1.5">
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
                          className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF]"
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
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    {pollOptions.length < 6 ? (
                      <button
                        type="button"
                        onClick={() => setPollOptions((prev) => [...prev, ''])}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent)] hover:underline"
                      >
                        <Plus className="w-3 h-3" /> Add Option
                      </button>
                    ) : (
                      <span />
                    )}
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-neutral-500 dark:text-[#9A9AA6]">
                      <span>Quorum:</span>
                      <input
                        type="number"
                        min={1}
                        max={500}
                        value={pollQuorum}
                        onChange={(e) => setPollQuorum(Number(e.target.value) || 3)}
                        className="w-16 px-2 py-0.5 font-mono text-xs rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF]"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* Optional Media Upload */}
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => postMediaRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-neutral-200 dark:border-[#27272E] text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{newMediaUrl ? 'Replace Media' : 'Attach Image / GIF / Video'}</span>
              </button>
              {newMediaUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setNewMediaUrl('');
                    setNewMediaType(undefined);
                  }}
                  className="text-xs text-rose-500 hover:underline"
                >
                  Remove attachment
                </button>
              )}
              <input
                ref={postMediaRef}
                type="file"
                accept="image/*,video/*"
                className="hidden"
                onChange={handlePostMediaUpload}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-neutral-200/80 dark:border-[#27272E]">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-3.5 py-1.5 rounded-lg text-xs text-neutral-500 hover:bg-neutral-100 dark:hover:bg-[#232329]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Publish Post
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
