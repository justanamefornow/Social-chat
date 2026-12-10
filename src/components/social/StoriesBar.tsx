import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  Image as ImageIcon,
  Send,
  X,
} from 'lucide-react';
import { StatusUpdate, UserProfile } from '../../types/social';
import { useWorkspace } from '../../store/WorkspaceContext';
import { formatRelativeTime } from '../../engine/socialActions';
import { uid } from '../../utils/id';
import { FluentEmoji } from '../FluentEmoji';
import { UserAvatar } from './UserAvatar';

interface StoryGroup {
  user: UserProfile;
  stories: StatusUpdate[];
  isCurrentUser: boolean;
}

const STORY_THEMES = [
  { id: 'obsidian', label: 'Obsidian', gradient: 'from-[#18181F] via-[#121216] to-[#0D0D10]' },
  { id: 'indigo', label: 'Indigo', gradient: 'from-indigo-950 via-slate-900 to-[#111118]' },
  { id: 'emerald', label: 'Emerald', gradient: 'from-emerald-950 via-teal-950 to-[#0E1413]' },
  { id: 'amber', label: 'Amber', gradient: 'from-amber-950 via-stone-900 to-[#14110E]' },
  { id: 'rose', label: 'Rose', gradient: 'from-rose-950 via-zinc-900 to-[#161014]' },
] as const;

const STORY_EMOJIS = ['✨', '☕', '🚀', '🎧', '📐', '🏛️', '🎬', '💡', '🔥', '🌿'];
const QUICK_REACTIONS = ['🔥', '✨', '❤️', '🚀'];

export const StoriesBar: React.FC = () => {
  const { state, updateSocial, sendChatMessage, enterDmSpace, showToast } = useWorkspace();
  const social = state.social;

  const [viewerGroupIdx, setViewerGroupIdx] = useState<number | null>(null);
  const [viewerItemIdx, setViewerItemIdx] = useState(0);
  const [replyText, setReplyText] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);

  // Composer state
  const [storyEmoji, setStoryEmoji] = useState('✨');
  const [storyText, setStoryText] = useState('');
  const [storyActivity, setStoryActivity] = useState('');
  const [storyMediaUrl, setStoryMediaUrl] = useState('');
  const [storyThemeIdx, setStoryThemeIdx] = useState(1);

  const storyGroups = useMemo<StoryGroup[]>(() => {
    if (!social) return [];
    const byAuthor = new Map<string, StatusUpdate[]>();
    const userStatuses = (social.statuses || []).filter((st) => st.authorType === 'user');
    for (const st of userStatuses) {
      if (!social.users[st.authorId]) continue;
      const list = byAuthor.get(st.authorId) || [];
      list.push(st);
      byAuthor.set(st.authorId, list);
    }

    const groups: StoryGroup[] = [];
    for (const [authorId, list] of byAuthor.entries()) {
      const user = social.users[authorId];
      if (!user) continue;
      const sorted = [...list].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      groups.push({
        user,
        stories: sorted,
        isCurrentUser: authorId === social.currentUserId,
      });
    }

    // Put current user's story (if any) first, then contacts sorted by latest story timestamp
    return groups.sort((a, b) => {
      if (a.isCurrentUser && !b.isCurrentUser) return -1;
      if (!a.isCurrentUser && b.isCurrentUser) return 1;
      const aTime = new Date(a.stories[0]?.createdAt || 0).getTime();
      const bTime = new Date(b.stories[0]?.createdAt || 0).getTime();
      return bTime - aTime;
    });
  }, [social]);

  const activeGroup = viewerGroupIdx !== null ? storyGroups[viewerGroupIdx] || null : null;
  const activeStory = activeGroup ? activeGroup.stories[viewerItemIdx] || activeGroup.stories[0] : null;

  const goNextStory = () => {
    if (viewerGroupIdx === null || !activeGroup) return;
    if (viewerItemIdx + 1 < activeGroup.stories.length) {
      setViewerItemIdx(viewerItemIdx + 1);
    } else if (viewerGroupIdx + 1 < storyGroups.length) {
      setViewerGroupIdx(viewerGroupIdx + 1);
      setViewerItemIdx(0);
    } else {
      setViewerGroupIdx(null);
      setViewerItemIdx(0);
    }
    setReplyText('');
  };

  const goPrevStory = () => {
    if (viewerGroupIdx === null) return;
    if (viewerItemIdx > 0) {
      setViewerItemIdx(viewerItemIdx - 1);
    } else if (viewerGroupIdx > 0) {
      const prevGroup = storyGroups[viewerGroupIdx - 1];
      setViewerGroupIdx(viewerGroupIdx - 1);
      setViewerItemIdx(Math.max(0, prevGroup.stories.length - 1));
    }
    setReplyText('');
  };

  useEffect(() => {
    if (viewerGroupIdx === null && !composerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setViewerGroupIdx(null);
        setComposerOpen(false);
      } else if (viewerGroupIdx !== null && (e.target as HTMLElement)?.tagName !== 'INPUT') {
        if (e.key === 'ArrowRight') goNextStory();
        if (e.key === 'ArrowLeft') goPrevStory();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    const onOpenStory = (ev: Event) => {
      const detail = (ev as CustomEvent<{ userId?: string }>).detail;
      if (!detail?.userId) return;
      const idx = storyGroups.findIndex((g) => g.user.id === detail.userId);
      if (idx !== -1) {
        setViewerGroupIdx(idx);
        setViewerItemIdx(0);
      }
    };
    const onComposeStory = () => {
      setComposerOpen(true);
    };
    window.addEventListener('folio:open-story', onOpenStory);
    window.addEventListener('folio:compose-story', onComposeStory);
    return () => {
      window.removeEventListener('folio:open-story', onOpenStory);
      window.removeEventListener('folio:compose-story', onComposeStory);
    };
  }, [storyGroups]);

  if (!social) return null;

  const handleToggleLike = (storyId: string) => {
    updateSocial((s) => ({
      ...s,
      statuses: (s.statuses || []).map((st) => {
        if (st.id !== storyId) return st;
        const has = st.likedBy.includes(s.currentUserId);
        return {
          ...st,
          likedBy: has
            ? st.likedBy.filter((id) => id !== s.currentUserId)
            : [...st.likedBy, s.currentUserId],
        };
      }),
    }));
  };

  const handleQuickReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroup || !activeStory || !replyText.trim()) return;
    const trimmed = replyText.trim();
    const existingDm = Object.values(social.dms).find(
      (d) =>
        d.kind === 'dm' &&
        d.participantIds.includes(social.currentUserId) &&
        d.participantIds.includes(activeGroup.user.id)
    );
    const targetDmId = existingDm?.id || Object.keys(social.dms)[0];
    if (targetDmId) {
      sendChatMessage(targetDmId, {
        content: `Replied to ${activeGroup.user.displayName}'s story ("${activeStory.text.slice(0, 48)}"): ${trimmed}`,
        serverId: null,
      });
      enterDmSpace(targetDmId, 'chat');
      showToast(`Sent story reply to ${activeGroup.user.displayName}`);
    }
    setReplyText('');
    setViewerGroupIdx(null);
  };

  const handlePostStory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!storyText.trim() && !storyMediaUrl.trim()) return;
    const newStory: StatusUpdate = {
      id: uid('st'),
      authorType: 'user',
      authorId: social.currentUserId,
      emoji: storyEmoji,
      text: storyText.trim() || 'Shared a moment',
      activityTag: storyActivity.trim() || '24h Story',
      mediaUrl: storyMediaUrl.trim() || undefined,
      mediaType: storyMediaUrl.trim() ? 'image' : undefined,
      createdAt: new Date().toISOString(),
      likedBy: [],
    };
    updateSocial((s) => ({
      ...s,
      statuses: [newStory, ...(s.statuses || [])],
      users: {
        ...s.users,
        [s.currentUserId]: {
          ...s.users[s.currentUserId],
          customStatus: `${storyEmoji} ${newStory.text.slice(0, 48)}`,
        },
      },
    }));
    setStoryText('');
    setStoryActivity('');
    setStoryMediaUrl('');
    setComposerOpen(false);
    showToast('Story published for 24h');
  };

  const handleUploadStoryPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setStoryMediaUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const activeTheme =
    STORY_THEMES[
      Math.abs(
        (activeStory?.id.charCodeAt(activeStory.id.length - 1) || 0) % STORY_THEMES.length
      )
    ];

  return (
    <>
      {/* Interactive Story Viewer Modal (triggered from the Chats sidebar Stories tab) */}
      {activeGroup && activeStory && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4"
          onClick={() => setViewerGroupIdx(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${activeGroup.user.displayName}'s story`}
            data-testid="story-viewer-modal"
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full max-w-[400px] h-[580px] max-h-[88vh] rounded-2xl overflow-hidden border border-white/15 bg-gradient-to-b ${activeTheme.gradient} text-white shadow-2xl flex flex-col`}
          >
            {/* Top Segmented Progress Bars */}
            <div className="px-3.5 pt-3 pb-2 flex items-center gap-1.5 z-10">
              {activeGroup.stories.map((st, idx) => (
                <div
                  key={st.id}
                  className="flex-1 h-0.5 rounded-full bg-white/25 overflow-hidden"
                >
                  <div
                    className={`h-full rounded-full bg-white transition-all duration-300 ${
                      idx <= viewerItemIdx ? 'w-full' : 'w-0'
                    }`}
                  />
                </div>
              ))}
            </div>

            {/* Author Header */}
            <div className="px-4 pb-3 flex items-center justify-between gap-2 z-10">
              <div className="flex items-center gap-2.5 min-w-0">
                <UserAvatar user={activeGroup.user} size="sm" showStatus={false} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">
                    {activeGroup.user.displayName}
                  </div>
                  <div className="text-[11px] text-white/65 flex items-center gap-1.5">
                    <span>{formatRelativeTime(activeStory.createdAt)}</span>
                    {activeStory.activityTag && (
                      <>
                        <span>·</span>
                        <span className="truncate">{activeStory.activityTag}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close story viewer"
                onClick={() => setViewerGroupIdx(null)}
                className="p-1.5 rounded-full text-white/75 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Story Body Canvas */}
            <div className="relative flex-1 px-6 py-4 flex flex-col items-center justify-center text-center gap-4 overflow-y-auto">
              {/* Prev / Next Navigation Buttons */}
              {(viewerGroupIdx! > 0 || viewerItemIdx > 0) && (
                <button
                  type="button"
                  aria-label="Previous story"
                  onClick={goPrevStory}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/35 hover:bg-black/55 border border-white/15 flex items-center justify-center text-white/85"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                aria-label="Next story"
                onClick={goNextStory}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/35 hover:bg-black/55 border border-white/15 flex items-center justify-center text-white/85"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              {activeStory.mediaUrl ? (
                <div className="w-full space-y-3">
                  <div className="rounded-xl overflow-hidden border border-white/15 shadow-lg max-h-[270px] bg-black/30">
                    <img
                      src={activeStory.mediaUrl}
                      alt={activeStory.text}
                      className="w-full h-full max-h-[270px] object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <FluentEmoji emoji={activeStory.emoji} size={22} />
                    <p className="text-sm font-medium leading-relaxed text-white/95">
                      {activeStory.text}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4 max-w-[300px]">
                  <div className="w-16 h-16 mx-auto rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center shadow-lg">
                    <FluentEmoji emoji={activeStory.emoji} size={38} />
                  </div>
                  <p className="text-lg font-medium leading-relaxed text-white">
                    {activeStory.text}
                  </p>
                  <p className="text-[11px] font-mono text-white/55">
                    24h story · {formatRelativeTime(activeStory.createdAt)}
                  </p>
                </div>
              )}
            </div>

            {/* Footer: Quick Reactions + DM Reply */}
            <div className="px-4 py-3 border-t border-white/10 bg-black/25 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {QUICK_REACTIONS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      aria-label={`React with ${em}`}
                      onClick={() => {
                        handleToggleLike(activeStory.id);
                        showToast(`Reacted ${em} to ${activeGroup.user.displayName}'s story`);
                      }}
                      className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-transform hover:scale-110"
                    >
                      <FluentEmoji emoji={em} size={18} />
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => handleToggleLike(activeStory.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono tabular-nums transition-colors ${
                    activeStory.likedBy.includes(social.currentUserId)
                      ? 'bg-rose-500/25 text-rose-200 border border-rose-400/40'
                      : 'bg-white/10 text-white/80 hover:bg-white/15'
                  }`}
                >
                  <Heart
                    className={`w-3.5 h-3.5 ${
                      activeStory.likedBy.includes(social.currentUserId) ? 'fill-rose-400 text-rose-400' : ''
                    }`}
                  />
                  <span>{activeStory.likedBy.length}</span>
                </button>
              </div>

              {!activeGroup.isCurrentUser && (
                <form onSubmit={handleQuickReply} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={`Reply to ${activeGroup.user.displayName.split(' ')[0]}...`}
                    className="flex-1 px-3 py-2 rounded-full bg-white/10 border border-white/15 text-xs text-white placeholder:text-white/50 focus:outline-none focus:border-white/40"
                  />
                  <button
                    type="submit"
                    aria-label="Send story reply"
                    disabled={!replyText.trim()}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-white disabled:opacity-40 transition-opacity"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create Story Modal */}
      {composerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onClick={() => setComposerOpen(false)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-label="Create 24h Story"
            data-testid="create-story-modal"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handlePostStory}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
                  Share a 24h Story
                </h3>
                <p className="text-[11px] text-neutral-500 dark:text-[#9A9AA6]">
                  Appears in Chats Stories &amp; Feed Statuses
                </p>
              </div>
              <button
                type="button"
                aria-label="Close story composer"
                onClick={() => setComposerOpen(false)}
                className="p-1 rounded-md text-neutral-400 hover:text-neutral-900 dark:hover:text-[#ECECEF]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Live Card Preview */}
            <div
              className={`rounded-xl p-5 bg-gradient-to-br ${STORY_THEMES[storyThemeIdx].gradient} text-white text-center space-y-2.5 border border-white/10`}
            >
              {storyMediaUrl ? (
                <img
                  src={storyMediaUrl}
                  alt="Story preview"
                  className="w-full h-36 object-cover rounded-lg border border-white/10"
                />
              ) : (
                <div className="w-11 h-11 mx-auto rounded-xl bg-white/10 flex items-center justify-center">
                  <FluentEmoji emoji={storyEmoji} size={26} />
                </div>
              )}
              <p className="text-sm font-medium leading-snug text-white/95">
                {storyText.trim() || 'What are you working on right now?'}
              </p>
              {storyActivity.trim() && (
                <span className="inline-block text-[10px] font-mono text-white/65">
                  {storyActivity.trim()}
                </span>
              )}
            </div>

            {/* Emoji & Theme Row */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {STORY_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setStoryEmoji(em)}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                      storyEmoji === em
                        ? 'bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]'
                        : 'hover:bg-neutral-100 dark:hover:bg-[#232329]'
                    }`}
                  >
                    <FluentEmoji emoji={em} size={16} />
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {STORY_THEMES.map((t, idx) => (
                  <button
                    key={t.id}
                    type="button"
                    aria-label={`${t.label} backdrop`}
                    onClick={() => setStoryThemeIdx(idx)}
                    className={`w-5 h-5 rounded-full bg-gradient-to-br ${t.gradient} border ${
                      storyThemeIdx === idx
                        ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]'
                        : 'border-neutral-300 dark:border-[#3A3A46]'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <textarea
                rows={2}
                value={storyText}
                onChange={(e) => setStoryText(e.target.value)}
                placeholder="Write a quick update, thought, or studio snapshot..."
                className="w-full px-3 py-2 text-xs rounded-xl bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] resize-none"
              />
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={storyActivity}
                  onChange={(e) => setStoryActivity(e.target.value)}
                  placeholder="Optional tag (e.g. Deep Focus)"
                  className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                />
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-neutral-200 dark:border-[#27272E] text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329] cursor-pointer shrink-0">
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUploadStoryPhoto}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-neutral-500 hover:bg-neutral-100 dark:hover:bg-[#232329]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!storyText.trim() && !storyMediaUrl.trim()}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white disabled:opacity-45 shadow-xs"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Share Story
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
};
