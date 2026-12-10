import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  Heart,
  MessageCircle,
  Music2,
  Pause,
  Play,
  Send,
  Share2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../store/WorkspaceContext';
import {
  clampShortIndex,
  collectVerticalShorts,
  formatCompactViews,
  formatRelativeTime,
  MediaFeedItem,
} from '../../engine/mediaFeeds';
import { uid } from '../../utils/id';
import { UserAvatar } from './UserAvatar';
import { FluentEmoji } from '../FluentEmoji';

interface ShortsFeedViewProps {
  onSwitchTab?: (tab: 'all' | 'videos' | 'shorts' | 'pins') => void;
}

export const ShortsFeedView: React.FC<ShortsFeedViewProps> = ({ onSwitchTab }) => {
  const {
    state,
    updateSocial,
    openUserProfile,
    openServerProfile,
    saveMediaToWorkspace,
    showToast,
  } = useWorkspace();

  const social = state.social;
  const shorts = useMemo(() => (social ? collectVerticalShorts(social) : []), [social]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(14);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const scrollerRef = useRef<HTMLDivElement>(null);

  const safeIndex = clampShortIndex(activeIndex, shorts.length);
  const activeShort = shorts[safeIndex] || null;

  const goToIndex = useCallback(
    (nextIdx: number) => {
      const clamped = clampShortIndex(nextIdx, shorts.length);
      setActiveIndex(clamped);
      setProgress(0);
      setIsPlaying(true);
      const container = scrollerRef.current;
      if (container) {
        const cardEl = container.children[clamped] as HTMLElement | undefined;
        cardEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    },
    [shorts.length]
  );

  // Keyboard ArrowUp / ArrowDown navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        goToIndex(safeIndex + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        goToIndex(safeIndex - 1);
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [safeIndex, goToIndex]);

  // Smooth playback scrubber loop
  useEffect(() => {
    if (!isPlaying || !activeShort) return;
    const timer = window.setInterval(() => {
      setProgress((prev) => (prev >= 100 ? 0 : +(prev + 1.2).toFixed(1)));
    }, 220);
    return () => window.clearInterval(timer);
  }, [isPlaying, activeShort]);

  if (!social) return null;

  const resolveAuthor = (item: MediaFeedItem) => {
    if (item.authorType === 'server') {
      const srv = social.servers[item.authorId];
      return {
        name: srv?.name || 'Official Server',
        handle: srv?.handle || srv?.shortCode.toLowerCase() || 'server',
        server: srv || null,
        user: null,
      };
    }
    const usr = social.users[item.authorId];
    return {
      name: usr?.displayName || 'Creator',
      handle: usr?.handle || 'creator',
      server: null,
      user: usr || null,
    };
  };

  const toggleLike = (item: MediaFeedItem) => {
    updateSocial((s) => {
      const uidMe = s.currentUserId;
      return {
        ...s,
        feedPosts: s.feedPosts.map((fp) => {
          if (fp.id !== item.id) return fp;
          const liked = fp.likedBy.includes(uidMe);
          return {
            ...fp,
            likedBy: liked ? fp.likedBy.filter((id) => id !== uidMe) : [...fp.likedBy, uidMe],
          };
        }),
      };
    });
  };

  const submitComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShort || !commentDraft.trim()) return;
    const newComment = {
      id: uid('scmt'),
      authorId: social.currentUserId,
      content: commentDraft.trim(),
      createdAt: new Date().toISOString(),
    };
    updateSocial((s) => ({
      ...s,
      feedPosts: s.feedPosts.map((fp) =>
        fp.id === activeShort.id ? { ...fp, comments: [...fp.comments, newComment] } : fp
      ),
    }));
    setCommentDraft('');
  };

  const handleSaveToOS = (item: MediaFeedItem) => {
    const authorName =
      item.authorType === 'server'
        ? social.servers[item.authorId]?.name || 'Official Server'
        : social.users[item.authorId]?.displayName || 'Creator';
    saveMediaToWorkspace({
      title: item.title,
      caption: item.caption,
      mediaUrl: item.mediaUrl,
      mediaType: 'video',
      authorName,
    });
  };

  return (
    <div
      data-testid="shorts-vertical-player"
      className="h-full flex flex-col bg-neutral-100 dark:bg-[#0E0E10] overflow-hidden relative"
    >
      {/* Subtle Top Mode Strip */}
      <div className="shrink-0 px-5 py-2.5 flex items-center justify-between border-b border-neutral-200/80 dark:border-[#27272E]/80 bg-white/80 dark:bg-[#111113]/90 z-10">
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
            Shorts
          </span>
          {onSwitchTab && (
            <div className="inline-flex rounded-lg border border-neutral-200 dark:border-[#27272E] p-0.5 bg-neutral-50 dark:bg-[#151518]">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'videos', label: 'Videos' },
                  { id: 'shorts', label: 'Shorts' },
                  { id: 'pins', label: 'Pins' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSwitchTab(t.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    t.id === 'shorts'
                      ? 'bg-white dark:bg-[#232329] text-neutral-900 dark:text-white shadow-2xs'
                      : 'text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-neutral-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-[#9A9AA6]">
          <span className="font-mono tabular-nums" data-testid="shorts-counter">
            {shorts.length > 0 ? `${safeIndex + 1} / ${shorts.length}` : '0 / 0'}
          </span>
          <span className="hidden sm:inline text-[11px] text-neutral-400 dark:text-[#666672]">
            Use ↑ / ↓ keys to browse
          </span>
        </div>
      </div>

      {/* Main Centered Single-View Vertical Snap-Scroll Stage */}
      <div className="flex-1 min-h-0 flex items-center justify-center relative overflow-hidden">
        <div
          ref={scrollerRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            if (el.clientHeight <= 0) return;
            const next = Math.round(el.scrollTop / el.clientHeight);
            if (next !== safeIndex && next >= 0 && next < shorts.length) {
              setActiveIndex(next);
              setProgress(0);
            }
          }}
          className="h-full w-full overflow-y-auto snap-y snap-mandatory scroll-smooth"
        >
          {shorts.map((item, idx) => {
            const author = resolveAuthor(item);
            const liked = item.likedBy.includes(social.currentUserId);
            const isActive = idx === safeIndex;

            return (
              <div
                key={item.id}
                className="h-full w-full snap-center flex items-center justify-center px-4 py-4"
              >
                <div className="flex items-end gap-4 h-full max-h-[760px]">
                  {/* 9:16 Vertical Clip Frame */}
                  <div
                    data-testid={isActive ? 'active-short-card' : undefined}
                    className="relative h-full aspect-[9/16] max-w-[calc(100vw-7rem)] rounded-2xl overflow-hidden bg-[#0B0B0D] shadow-2xl border border-neutral-800/70 select-none"
                  >
                    <img
                      src={item.mediaUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover transition-transform duration-700 ${
                        isActive && isPlaying ? 'scale-[1.03]' : 'scale-100'
                      }`}
                    />

                    {/* Tap-to-pause/play overlay */}
                    <button
                      type="button"
                      aria-label={isPlaying ? 'Pause short' : 'Play short'}
                      onClick={() => setIsPlaying((p) => !p)}
                      className="absolute inset-0 flex items-center justify-center"
                    >
                      {!isPlaying && isActive && (
                        <span className="w-14 h-14 rounded-full bg-black/60 text-white flex items-center justify-center">
                          <Play className="w-6 h-6 ml-0.5" />
                        </span>
                      )}
                    </button>

                    {/* Top Duration & Views Badge */}
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
                      <span className="px-2 py-0.5 rounded-md bg-black/55 text-white text-[11px] font-mono tabular-nums">
                        {formatCompactViews(item.views)}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-black/55 text-white text-[11px] font-mono tabular-nums">
                        {item.duration || '0:45'}
                      </span>
                    </div>

                    {/* Bottom-Left Translucent Creator & Caption Overlay with Contrast Scrim */}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent pt-16 pb-4 px-4 text-white space-y-2">
                      <button
                        type="button"
                        onClick={() =>
                          author.server
                            ? openServerProfile(author.server.id)
                            : author.user && openUserProfile(author.user.id, false)
                        }
                        className="flex items-center gap-2 text-left group"
                      >
                        {author.server ? (
                          <div
                            className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 ring-2 ring-white/25"
                            style={{ backgroundColor: author.server.accentColor }}
                          >
                            <FluentEmoji emoji={author.server.icon || author.server.shortCode} size={17} />
                          </div>
                        ) : (
                          author.user && <UserAvatar user={author.user} size="sm" />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold group-hover:underline truncate">
                            {author.name}
                          </div>
                          <div className="text-[11px] font-mono text-white/70 truncate">
                            @{author.handle}
                          </div>
                        </div>
                      </button>

                      <div className="text-xs font-semibold leading-snug line-clamp-2">
                        {item.title}
                      </div>
                      <p className="text-[11px] text-white/80 line-clamp-2 leading-relaxed">
                        {item.caption}
                      </p>

                      {item.soundTrack && (
                        <div className="flex items-center gap-1.5 text-[11px] text-white/85 pt-0.5">
                          <Music2 className="w-3 h-3 shrink-0" />
                          <span className="truncate">{item.soundTrack}</span>
                        </div>
                      )}

                      {/* Progress Scrubber Bar */}
                      <div className="w-full h-1 rounded-full bg-white/25 overflow-hidden mt-2">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: isActive ? `${progress}%` : '0%',
                            backgroundColor: '#ffffff',
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Floating Right-Side Vertical Action Rail */}
                  <div className="flex flex-col items-center gap-4 pb-3 shrink-0">
                    <button
                      type="button"
                      aria-label="Like short"
                      onClick={() => toggleLike(item)}
                      className="flex flex-col items-center gap-1 group"
                    >
                      <span
                        className={`w-11 h-11 rounded-full flex items-center justify-center border transition-colors ${
                          liked
                            ? 'bg-rose-500 border-rose-500 text-white'
                            : 'bg-white dark:bg-[#1C1C20] border-neutral-200 dark:border-[#27272E] text-neutral-800 dark:text-[#ECECEF] group-hover:border-rose-400'
                        }`}
                      >
                        <Heart className={`w-5 h-5 ${liked ? 'fill-white' : ''}`} />
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-neutral-600 dark:text-[#9A9AA6]">
                        {item.likedBy.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      aria-label="Open comments"
                      onClick={() => setCommentsOpen((v) => !v)}
                      className="flex flex-col items-center gap-1 group"
                    >
                      <span className="w-11 h-11 rounded-full flex items-center justify-center border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-800 dark:text-[#ECECEF] group-hover:border-[var(--accent)] transition-colors">
                        <MessageCircle className="w-5 h-5" />
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-neutral-600 dark:text-[#9A9AA6]">
                        {item.comments.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      aria-label="Share short"
                      onClick={() => {
                        navigator.clipboard?.writeText(item.title).catch(() => {});
                        showToast('Copied Short link');
                      }}
                      className="flex flex-col items-center gap-1 group"
                    >
                      <span className="w-11 h-11 rounded-full flex items-center justify-center border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-800 dark:text-[#ECECEF] group-hover:border-[var(--accent)] transition-colors">
                        <Share2 className="w-5 h-5" />
                      </span>
                      <span className="text-[11px] text-neutral-500 dark:text-[#9A9AA6]">
                        Share
                      </span>
                    </button>

                    <button
                      type="button"
                      aria-label="Save short to OS"
                      onClick={() => handleSaveToOS(item)}
                      className="flex flex-col items-center gap-1 group"
                    >
                      <span className="w-11 h-11 rounded-full flex items-center justify-center border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-800 dark:text-[#ECECEF] group-hover:border-[var(--accent)] transition-colors">
                        <BookmarkPlus className="w-5 h-5 text-[var(--accent)]" />
                      </span>
                      <span className="text-[11px] text-neutral-500 dark:text-[#9A9AA6]">
                        Save
                      </span>
                    </button>

                    <button
                      type="button"
                      aria-label={isPlaying ? 'Pause' : 'Play'}
                      onClick={() => setIsPlaying((p) => !p)}
                      className="w-9 h-9 rounded-full flex items-center justify-center border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-600 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-white"
                    >
                      {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Dedicated Up / Down Navigation Controls (Right Edge) */}
        <div className="hidden md:flex flex-col items-center gap-2 absolute right-6 top-1/2 -translate-y-1/2 z-10">
          <button
            type="button"
            data-testid="shorts-prev-btn"
            aria-label="Previous short"
            disabled={safeIndex <= 0}
            onClick={() => goToIndex(safeIndex - 1)}
            className="w-10 h-10 rounded-full border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-700 dark:text-[#ECECEF] flex items-center justify-center hover:border-[var(--accent)] disabled:opacity-30 shadow-sm transition-colors"
          >
            <ChevronUp className="w-5 h-5" />
          </button>
          <button
            type="button"
            data-testid="shorts-next-btn"
            aria-label="Next short"
            disabled={safeIndex >= shorts.length - 1}
            onClick={() => goToIndex(safeIndex + 1)}
            className="w-10 h-10 rounded-full border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-700 dark:text-[#ECECEF] flex items-center justify-center hover:border-[var(--accent)] disabled:opacity-30 shadow-sm transition-colors"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
        </div>

        {/* Slide-out Comments Drawer */}
        {commentsOpen && activeShort && (
          <aside className="absolute top-0 right-0 bottom-0 w-80 max-w-[90vw] bg-white dark:bg-[#151518] border-l border-neutral-200 dark:border-[#27272E] shadow-2xl z-20 flex flex-col">
            <div className="px-4 py-3 border-b border-neutral-200 dark:border-[#27272E] flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF]">
                Comments ({activeShort.comments.length})
              </span>
              <button
                type="button"
                aria-label="Close comments"
                onClick={() => setCommentsOpen(false)}
                className="p-1 rounded text-neutral-400 hover:text-neutral-800 dark:hover:text-[#ECECEF]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {activeShort.comments.length === 0 ? (
                <p className="text-xs text-neutral-400 text-center py-6">
                  Be the first to comment on this Short.
                </p>
              ) : (
                activeShort.comments.map((cmt) => {
                  const u = social.users[cmt.authorId];
                  return (
                    <div key={cmt.id} className="flex items-start gap-2.5 text-xs">
                      {u && <UserAvatar user={u} size="xs" />}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-neutral-900 dark:text-[#ECECEF]">
                            {u?.displayName || 'Member'}
                          </span>
                          <span className="text-[10px] font-mono text-neutral-400">
                            {formatRelativeTime(cmt.createdAt)}
                          </span>
                        </div>
                        <p className="text-neutral-700 dark:text-[#ECECEF]/90 mt-0.5 leading-relaxed">
                          {cmt.content}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <form
              onSubmit={submitComment}
              className="p-3 border-t border-neutral-200 dark:border-[#27272E] flex items-center gap-2"
            >
              <input
                type="text"
                value={commentDraft}
                onChange={(e) => setCommentDraft(e.target.value)}
                placeholder="Add comment..."
                className="flex-1 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#111113] text-xs text-neutral-900 dark:text-[#ECECEF] outline-none focus:border-[var(--accent)]"
              />
              <button
                type="submit"
                disabled={!commentDraft.trim()}
                className="p-2 rounded-lg text-white disabled:opacity-40"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </aside>
        )}
      </div>
    </div>
  );
};
