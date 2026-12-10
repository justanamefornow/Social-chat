import React, { useState } from 'react';
import { CornerDownRight, MessageSquare, Send, Smile } from 'lucide-react';
import { LearningComment } from '../../types/social';
import { useWorkspace } from '../../store/WorkspaceContext';
import {
  addLearningComment,
  countLearningComments,
  toggleLearningCommentReaction,
} from '../../engine/learning';
import { UserAvatar } from '../social/UserAvatar';
import { FluentEmoji } from '../FluentEmoji';

const QUICK_EMOJIS = ['💡', '🔥', '👍', '✨', '🤔', '📚'];

function formatCommentTime(iso: string): string {
  try {
    const diffMs = Date.now() - new Date(iso).getTime();
    const mins = Math.max(0, Math.floor(diffMs / 60_000));
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return `${days}d ago`;
  } catch {
    return '';
  }
}

interface LearningCommentThreadProps {
  threadKey: string;
  titleLabel: string;
}

export const LearningCommentThread: React.FC<LearningCommentThreadProps> = ({
  threadKey,
  titleLabel,
}) => {
  const { state, updateSocial, openUserProfile, showToast } = useWorkspace();
  const social = state.social;
  const [draft, setDraft] = useState('');
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [reactMenuId, setReactMenuId] = useState<string | null>(null);

  if (!social) return null;

  const comments = social.learning.comments?.[threadKey] || [];
  const totalCount = countLearningComments(comments);
  const currentUserId = social.currentUserId;
  const currentUser = social.users[currentUserId];

  const updateThread = (updater: (list: LearningComment[]) => LearningComment[]) => {
    updateSocial((s) => ({
      ...s,
      learning: {
        ...s.learning,
        comments: {
          ...(s.learning.comments || {}),
          [threadKey]: updater(s.learning.comments?.[threadKey] || []),
        },
      },
    }));
  };

  const handlePostComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    updateThread((list) => addLearningComment(list, null, currentUserId, draft));
    setDraft('');
    showToast('Posted discussion note');
  };

  const handlePostReply = (parentId: string) => {
    if (!replyDraft.trim()) return;
    updateThread((list) => addLearningComment(list, parentId, currentUserId, replyDraft));
    setReplyDraft('');
    setReplyingToId(null);
    showToast('Reply added');
  };

  const handleReaction = (commentId: string, emoji: string) => {
    updateThread((list) => toggleLearningCommentReaction(list, commentId, emoji, currentUserId));
    setReactMenuId(null);
  };

  const renderCommentNode = (comment: LearningComment, depth: number) => {
    const author = social.users[comment.authorId];
    return (
      <div
        key={comment.id}
        className={depth > 0 ? 'ml-6 pl-3.5 border-l border-neutral-200 dark:border-[#27272E] mt-2.5' : ''}
      >
        <div className="group flex items-start gap-2.5 py-2 px-2.5 rounded-xl hover:bg-neutral-100/70 dark:hover:bg-[#19191F] transition-colors">
          {author && (
            <button
              type="button"
              onClick={() => openUserProfile(author.id, false)}
              className="shrink-0 mt-0.5"
            >
              <UserAvatar user={author} size="sm" />
            </button>
          )}
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                  {author?.displayName || 'Learner'}
                </span>
                {author?.handle && (
                  <span className="text-[11px] font-mono text-neutral-400 dark:text-[#666672] truncate">
                    @{author.handle}
                  </span>
                )}
                <span className="text-[10px] font-mono text-neutral-400 dark:text-[#666672] shrink-0">
                  {formatCommentTime(comment.createdAt)}
                </span>
              </div>

              <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                <div className="relative">
                  <button
                    type="button"
                    aria-label="Add reaction"
                    title="React"
                    onClick={() => setReactMenuId((id) => (id === comment.id ? null : comment.id))}
                    className="p-1 rounded-md text-neutral-400 hover:text-neutral-800 dark:hover:text-[#ECECEF] hover:bg-neutral-200/70 dark:hover:bg-[#232329]"
                  >
                    <Smile className="w-3.5 h-3.5" />
                  </button>
                  {reactMenuId === comment.id && (
                    <div className="absolute right-0 bottom-full mb-1 z-30 flex items-center gap-0.5 p-1 rounded-xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-xl">
                      {QUICK_EMOJIS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => handleReaction(comment.id, em)}
                          className="p-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-[#232329]"
                        >
                          <FluentEmoji emoji={em} size={16} />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {depth < 3 && (
                  <button
                    type="button"
                    onClick={() => {
                      setReplyingToId((id) => (id === comment.id ? null : comment.id));
                      setReplyDraft('');
                    }}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:bg-neutral-200/70 dark:hover:bg-[#232329]"
                  >
                    <CornerDownRight className="w-3 h-3" />
                    <span>Reply</span>
                  </button>
                )}
              </div>
            </div>

            <p className="text-xs leading-relaxed text-neutral-700 dark:text-[#ECECEF]/90 whitespace-pre-wrap break-words">
              {comment.content}
            </p>

            {/* Reaction Chips */}
            {comment.reactions && comment.reactions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1 pt-1">
                {comment.reactions.map((r) => {
                  const mine = r.userIds.includes(currentUserId);
                  return (
                    <button
                      key={r.emoji}
                      type="button"
                      onClick={() => handleReaction(comment.id, r.emoji)}
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[11px] font-mono tabular-nums transition-colors ${
                        mine
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-neutral-900 dark:text-white'
                          : 'border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] text-neutral-600 dark:text-[#9A9AA6] hover:border-neutral-300 dark:hover:border-[#3A3A46]'
                      }`}
                    >
                      <FluentEmoji emoji={r.emoji} size={13} />
                      <span>{r.userIds.length}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Inline Reply Composer */}
            {replyingToId === comment.id && (
              <div className="mt-2 flex items-center gap-1.5">
                <input
                  type="text"
                  autoFocus
                  value={replyDraft}
                  onChange={(e) => setReplyDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handlePostReply(comment.id);
                    } else if (e.key === 'Escape') {
                      setReplyingToId(null);
                    }
                  }}
                  placeholder={`Reply to ${author?.displayName || 'comment'}…`}
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-xs text-neutral-900 dark:text-[#ECECEF] outline-none focus:border-[var(--accent)]"
                />
                <button
                  type="button"
                  onClick={() => handlePostReply(comment.id)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-white"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  Reply
                </button>
              </div>
            )}
          </div>
        </div>

        {comment.replies && comment.replies.length > 0 && (
          <div>{comment.replies.map((child) => renderCommentNode(child, depth + 1))}</div>
        )}
      </div>
    );
  };

  return (
    <section
      aria-label="Lesson discussion and comments"
      className="pt-6 border-t border-neutral-200 dark:border-[#27272E] space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[var(--accent)]" />
          <h3 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
            Discussion &amp; Study Notes
          </h3>
          <span className="px-1.5 py-0.5 rounded-md bg-neutral-100 dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] text-[11px] font-mono tabular-nums text-neutral-500 dark:text-[#9A9AA6]">
            {totalCount}
          </span>
        </div>
        <span className="text-[11px] text-neutral-400 dark:text-[#666672] truncate max-w-[240px]">
          {titleLabel}
        </span>
      </div>

      {/* Discord-style Composer */}
      <form
        onSubmit={handlePostComment}
        className="flex items-start gap-2.5 p-3 rounded-2xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#151518]"
      >
        {currentUser && <UserAvatar user={currentUser} size="sm" />}
        <div className="flex-1 min-w-0 space-y-2">
          <textarea
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                handlePostComment(e);
              }
            }}
            placeholder={`Ask a question, share a takeaway, or add a study note on "${titleLabel}"…`}
            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-xs text-neutral-900 dark:text-[#ECECEF] placeholder-neutral-400 dark:placeholder-[#666672] outline-none focus:border-[var(--accent)] resize-none"
          />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {QUICK_EMOJIS.slice(0, 4).map((em) => (
                <button
                  key={em}
                  type="button"
                  title={`Insert ${em}`}
                  onClick={() => setDraft((prev) => `${prev}${prev ? ' ' : ''}${em} `)}
                  className="p-1 rounded-md hover:bg-neutral-200/70 dark:hover:bg-[#232329]"
                >
                  <FluentEmoji emoji={em} size={15} />
                </button>
              ))}
            </div>
            <button
              type="submit"
              disabled={!draft.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white disabled:opacity-40 transition-opacity"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Send className="w-3.5 h-3.5" />
              <span>Post Note</span>
            </button>
          </div>
        </div>
      </form>

      {/* Threaded Comments List */}
      {comments.length === 0 ? (
        <div className="py-6 text-center rounded-xl border border-dashed border-neutral-200 dark:border-[#27272E] text-xs text-neutral-400 dark:text-[#666672]">
          No notes yet. Start the discussion with a question or key insight above.
        </div>
      ) : (
        <div className="space-y-1">
          {comments.map((c) => renderCommentNode(c, 0))}
        </div>
      )}
    </section>
  );
};
