import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookmarkPlus,
  Heart,
  MessageSquare,
  Pause,
  Play,
  Search,
  Send,
  Share2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useWorkspace } from '../../store/WorkspaceContext';
import {
  collectYouTubeVideos,
  formatCompactViews,
  formatRelativeTime,
  MediaFeedItem,
} from '../../engine/mediaFeeds';
import { uid } from '../../utils/id';
import { UserAvatar } from './UserAvatar';
import { FluentEmoji } from '../FluentEmoji';

interface VideoFeedViewProps {
  onSwitchTab?: (tab: 'all' | 'videos' | 'shorts' | 'pins') => void;
}

export const VideoFeedView: React.FC<VideoFeedViewProps> = ({ onSwitchTab }) => {
  const {
    state,
    updateSocial,
    openUserProfile,
    openServerProfile,
    saveMediaToWorkspace,
    showToast,
  } = useWorkspace();

  const social = state.social;
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [progress, setProgress] = useState(18);
  const [commentDraft, setCommentDraft] = useState('');

  const allVideos = useMemo(() => (social ? collectYouTubeVideos(social) : []), [social]);

  const videos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allVideos;
    return allVideos.filter(
      (v) =>
        v.title.toLowerCase().includes(q) ||
        v.caption.toLowerCase().includes(q) ||
        v.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [allVideos, searchQuery]);

  const activeVideo = useMemo(
    () => (selectedVideoId ? allVideos.find((v) => v.id === selectedVideoId) || null : null),
    [allVideos, selectedVideoId]
  );

  // Subtle simulated playback progress in Theater View
  useEffect(() => {
    if (!activeVideo || !isPlaying) return;
    const timer = window.setInterval(() => {
      setProgress((prev) => (prev >= 100 ? 0 : +(prev + 0.6).toFixed(1)));
    }, 300);
    return () => window.clearInterval(timer);
  }, [activeVideo, isPlaying]);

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
      if (item.source === 'feedPost') {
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
      }
      const author = s.users[item.authorId];
      if (!author) return s;
      return {
        ...s,
        users: {
          ...s.users,
          [author.id]: {
            ...author,
            videos: author.videos.map((v) => {
              if (v.id !== item.id) return v;
              const liked = v.likedBy.includes(uidMe);
              return {
                ...v,
                likedBy: liked ? v.likedBy.filter((id) => id !== uidMe) : [...v.likedBy, uidMe],
              };
            }),
          },
        },
      };
    });
  };

  const submitComment = (e: React.FormEvent, item: MediaFeedItem) => {
    e.preventDefault();
    const text = commentDraft.trim();
    if (!text) return;
    const newComment = {
      id: uid('vcmt'),
      authorId: social.currentUserId,
      content: text,
      createdAt: new Date().toISOString(),
    };
    updateSocial((s) => {
      if (item.source === 'feedPost') {
        return {
          ...s,
          feedPosts: s.feedPosts.map((fp) =>
            fp.id === item.id ? { ...fp, comments: [...fp.comments, newComment] } : fp
          ),
        };
      }
      const author = s.users[item.authorId];
      if (!author) return s;
      return {
        ...s,
        users: {
          ...s.users,
          [author.id]: {
            ...author,
            videos: author.videos.map((v) =>
              v.id === item.id ? { ...v, comments: [...v.comments, newComment] } : v
            ),
          },
        },
      };
    });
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

  // ================= THEATER PLAYER VIEW =================
  if (activeVideo) {
    const author = resolveAuthor(activeVideo);
    const liked = activeVideo.likedBy.includes(social.currentUserId);
    const upNext = allVideos.filter((v) => v.id !== activeVideo.id);

    return (
      <div
        data-testid="video-theater-view"
        className="h-full overflow-y-auto bg-white dark:bg-[#111113]"
      >
        <div className="max-w-[1440px] mx-auto px-5 py-4 space-y-4">
          <button
            type="button"
            onClick={() => setSelectedVideoId(null)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Videos</span>
          </button>

          <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-start">
            {/* Primary Theater Stage */}
            <div className="space-y-4 min-w-0">
              <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-[#0B0B0D] border border-neutral-200 dark:border-[#27272E] group">
                {activeVideo.videoUrl ? (
                  <video
                    src={activeVideo.videoUrl}
                    poster={activeVideo.mediaUrl}
                    controls
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <>
                    <img
                      src={activeVideo.mediaUrl}
                      alt={activeVideo.title}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover transition-transform duration-700 ${
                        isPlaying ? 'scale-[1.02]' : 'scale-100'
                      }`}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20" />
                    <button
                      type="button"
                      aria-label={isPlaying ? 'Pause video' : 'Play video'}
                      onClick={() => setIsPlaying((p) => !p)}
                      className="absolute inset-0 flex items-center justify-center"
                    >
                      <span
                        className={`w-14 h-14 rounded-full bg-black/65 text-white flex items-center justify-center transition-opacity ${
                          isPlaying ? 'opacity-0 group-hover:opacity-100' : 'opacity-100'
                        }`}
                      >
                        {isPlaying ? (
                          <Pause className="w-6 h-6" />
                        ) : (
                          <Play className="w-6 h-6 ml-0.5" />
                        )}
                      </span>
                    </button>

                    {/* Player Controls Strip */}
                    <div className="absolute inset-x-0 bottom-0 p-3.5 space-y-2">
                      <div
                        className="w-full h-1.5 rounded-full bg-white/25 cursor-pointer overflow-hidden"
                        onClick={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          const pct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
                          setProgress(pct);
                        }}
                      >
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${progress}%`, backgroundColor: 'var(--accent)' }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-white text-xs">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setIsPlaying((p) => !p)}
                            className="hover:opacity-80"
                          >
                            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => setMuted((m) => !m)}
                            className="hover:opacity-80"
                          >
                            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                          </button>
                          <span className="font-mono text-[11px] tabular-nums text-white/85">
                            {isPlaying ? 'Playing' : 'Paused'} · {activeVideo.duration || '12:00'}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono text-white/75">HD · Theater</span>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Video Title & Actions */}
              <div className="space-y-3">
                <h1 className="text-lg font-semibold text-neutral-900 dark:text-[#ECECEF] leading-snug">
                  {activeVideo.title}
                </h1>

                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-neutral-200 dark:border-[#27272E]">
                  <button
                    type="button"
                    onClick={() =>
                      author.server
                        ? openServerProfile(author.server.id)
                        : author.user && openUserProfile(author.user.id, false)
                    }
                    className="flex items-center gap-2.5 text-left group"
                  >
                    {author.server ? (
                      <div
                        className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                        style={{ backgroundColor: author.server.accentColor }}
                      >
                        <FluentEmoji emoji={author.server.icon || author.server.shortCode} size={20} />
                      </div>
                    ) : (
                      author.user && <UserAvatar user={author.user} size="sm" />
                    )}
                    <div>
                      <div className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] group-hover:underline">
                        {author.name}
                      </div>
                      <div className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] font-mono tabular-nums">
                        {formatCompactViews(activeVideo.views)} · {formatRelativeTime(activeVideo.createdAt)}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleLike(activeVideo)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                        liked
                          ? 'border-rose-500/40 bg-rose-500/10 text-rose-500'
                          : 'border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#1C1C20] text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-rose-500' : ''}`} />
                      <span className="font-mono tabular-nums">{activeVideo.likedBy.length}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(activeVideo.title).catch(() => {});
                        showToast('Copied video link');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#1C1C20] text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Share</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveToOS(activeVideo)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#1C1C20] text-neutral-700 dark:text-[#ECECEF] hover:border-[var(--accent)]"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5 text-[var(--accent)]" />
                      <span>Save to OS</span>
                    </button>
                  </div>
                </div>

                {/* Description box */}
                <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-[#151518] border border-neutral-200/80 dark:border-[#27272E] text-xs text-neutral-700 dark:text-[#ECECEF]/90 leading-relaxed">
                  {activeVideo.caption}
                </div>

                {/* Comments */}
                <div className="space-y-3 pt-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-900 dark:text-[#ECECEF]">
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>{activeVideo.comments.length} Comments</span>
                  </div>
                  <form onSubmit={(e) => submitComment(e, activeVideo)} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={commentDraft}
                      onChange={(e) => setCommentDraft(e.target.value)}
                      placeholder="Add a comment..."
                      className="flex-1 px-3 py-2 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#151518] text-xs text-neutral-900 dark:text-[#ECECEF] outline-none focus:border-[var(--accent)]"
                    />
                    <button
                      type="submit"
                      disabled={!commentDraft.trim()}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-medium text-white disabled:opacity-40"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Post</span>
                    </button>
                  </form>
                  <div className="space-y-2.5">
                    {activeVideo.comments.map((cmt) => {
                      const cAuthor = social.users[cmt.authorId];
                      return (
                        <div key={cmt.id} className="flex items-start gap-2.5 text-xs">
                          {cAuthor && <UserAvatar user={cAuthor} size="xs" />}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-neutral-900 dark:text-[#ECECEF]">
                                {cAuthor?.displayName || 'Member'}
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
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Up Next Queue */}
            <aside className="space-y-3">
              <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF]">
                Up Next
              </div>
              <div className="space-y-3">
                {upNext.map((vid) => {
                  const vAuthor = resolveAuthor(vid);
                  return (
                    <button
                      key={vid.id}
                      type="button"
                      onClick={() => {
                        setSelectedVideoId(vid.id);
                        setProgress(0);
                        setIsPlaying(true);
                      }}
                      className="w-full flex items-start gap-2.5 text-left group"
                    >
                      <div className="relative w-40 aspect-video rounded-lg overflow-hidden bg-[#151518] shrink-0">
                        <img
                          src={vid.mediaUrl}
                          alt={vid.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        {vid.duration && (
                          <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-white text-[10px] font-mono tabular-nums font-medium">
                            {vid.duration}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF] line-clamp-2 group-hover:text-[var(--accent)] transition-colors leading-snug">
                          {vid.title}
                        </div>
                        <div className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] mt-1 truncate">
                          {vAuthor.name}
                        </div>
                        <div className="text-[11px] text-neutral-400 dark:text-[#666672] font-mono tabular-nums">
                          {formatCompactViews(vid.views)} · {formatRelativeTime(vid.createdAt)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>
          </div>
        </div>
      </div>
    );
  }

  // ================= YOUTUBE HOMEPAGE 3–4 COL 16:9 GRID =================
  return (
    <div
      data-testid="youtube-video-grid"
      className="h-full overflow-y-auto bg-white dark:bg-[#111113]"
    >
      <div className="max-w-[1480px] mx-auto px-6 py-5 space-y-5">
        {/* Sleek Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="text-base font-semibold text-neutral-900 dark:text-[#ECECEF]">
              Videos
            </h1>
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
                      t.id === 'videos'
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

          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Search videos"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search videos..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#151518] text-xs text-neutral-900 dark:text-[#ECECEF] outline-none focus:border-[var(--accent)]"
            />
          </div>
        </div>

        {/* Dense 3-to-4 Column 16:9 YouTube Grid (zero bulky card borders) */}
        {videos.length === 0 ? (
          <div className="py-16 text-center text-xs text-neutral-400">
            No videos match your search.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 gap-y-7">
            {videos.map((vid) => {
              const author = resolveAuthor(vid);
              return (
                <article key={vid.id} className="group flex flex-col">
                  {/* 16:9 Thumbnail */}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedVideoId(vid.id);
                      setProgress(12);
                      setIsPlaying(true);
                    }}
                    className="relative aspect-video w-full rounded-xl overflow-hidden bg-[#151518] text-left focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    <img
                      src={vid.mediaUrl}
                      alt={vid.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/15 transition-colors flex items-center justify-center">
                      <span className="w-10 h-10 rounded-full bg-black/70 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <Play className="w-4 h-4 ml-0.5" />
                      </span>
                    </div>
                    {vid.duration && (
                      <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-white text-[11px] font-mono tabular-nums font-semibold">
                        {vid.duration}
                      </span>
                    )}
                  </button>

                  {/* Creator Avatar + Title + Channel + Views + Relative Time */}
                  <div className="mt-2.5 flex items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        author.server
                          ? openServerProfile(author.server.id)
                          : author.user && openUserProfile(author.user.id, false)
                      }
                      className="shrink-0 mt-0.5"
                    >
                      {author.server ? (
                        <div
                          className="w-8 h-8 rounded-full flex items-center justify-center"
                          style={{ backgroundColor: author.server.accentColor }}
                        >
                          <FluentEmoji emoji={author.server.icon || author.server.shortCode} size={17} />
                        </div>
                      ) : (
                        author.user && <UserAvatar user={author.user} size="sm" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedVideoId(vid.id);
                          setProgress(12);
                          setIsPlaying(true);
                        }}
                        className="text-left text-[13.5px] font-semibold text-neutral-900 dark:text-[#ECECEF] leading-snug line-clamp-2 group-hover:text-[var(--accent)] transition-colors"
                      >
                        {vid.title}
                      </button>
                      <div className="mt-1 text-xs text-neutral-500 dark:text-[#9A9AA6] truncate">
                        {author.name}
                      </div>
                      <div className="text-[11px] text-neutral-400 dark:text-[#666672] font-mono tabular-nums">
                        {formatCompactViews(vid.views)} · {formatRelativeTime(vid.createdAt)}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
