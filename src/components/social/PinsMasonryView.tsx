import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  ExternalLink,
  Heart,
  Search,
  Send,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../store/WorkspaceContext';
import {
  collectPinterestPins,
  extractPinTopics,
  filterPinsByTopic,
  formatRelativeTime,
  MediaFeedItem,
} from '../../engine/mediaFeeds';
import { uid } from '../../utils/id';
import { UserAvatar } from './UserAvatar';
import { FluentEmoji } from '../FluentEmoji';

interface PinsMasonryViewProps {
  onSwitchTab?: (tab: 'all' | 'videos' | 'shorts' | 'pins') => void;
}

export const PinsMasonryView: React.FC<PinsMasonryViewProps> = ({ onSwitchTab }) => {
  const {
    state,
    updateSocial,
    openUserProfile,
    openServerProfile,
    saveMediaToWorkspace,
    showToast,
  } = useWorkspace();

  const social = state.social;
  const [selectedTopic, setSelectedTopic] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [openedPinId, setOpenedPinId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');

  const allPins = useMemo(() => (social ? collectPinterestPins(social) : []), [social]);
  const topics = useMemo(() => extractPinTopics(allPins), [allPins]);
  const filteredPins = useMemo(
    () => filterPinsByTopic(allPins, selectedTopic, searchQuery),
    [allPins, selectedTopic, searchQuery]
  );

  const openedPin = useMemo(
    () => (openedPinId ? allPins.find((p) => p.id === openedPinId) || null : null),
    [allPins, openedPinId]
  );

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

  const toggleSaveBookmark = (item: MediaFeedItem) => {
    if (item.source === 'feedPost') {
      updateSocial((s) => {
        const uidMe = s.currentUserId;
        return {
          ...s,
          feedPosts: s.feedPosts.map((fp) => {
            if (fp.id !== item.id) return fp;
            const saved = (fp.bookmarkedBy || []).includes(uidMe);
            return {
              ...fp,
              bookmarkedBy: saved
                ? fp.bookmarkedBy.filter((id) => id !== uidMe)
                : [...(fp.bookmarkedBy || []), uidMe],
            };
          }),
        };
      });
    }
    const authorName =
      item.authorType === 'server'
        ? social.servers[item.authorId]?.name || 'Official Server'
        : social.users[item.authorId]?.displayName || 'Creator';
    saveMediaToWorkspace({
      title: item.title,
      caption: item.caption,
      mediaUrl: item.mediaUrl,
      mediaType: item.mediaType === 'gif' ? 'gif' : 'image',
      authorName,
    });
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
            posts: author.posts.map((p) => {
              if (p.id !== item.id) return p;
              const liked = p.likedBy.includes(uidMe);
              return {
                ...p,
                likedBy: liked ? p.likedBy.filter((id) => id !== uidMe) : [...p.likedBy, uidMe],
              };
            }),
          },
        },
      };
    });
  };

  const submitComment = (e: React.FormEvent, item: MediaFeedItem) => {
    e.preventDefault();
    if (!commentDraft.trim()) return;
    const newComment = {
      id: uid('pcmt'),
      authorId: social.currentUserId,
      content: commentDraft.trim(),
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
            posts: author.posts.map((p) =>
              p.id === item.id ? { ...p, comments: [...p.comments, newComment] } : p
            ),
          },
        },
      };
    });
    setCommentDraft('');
    showToast('Added note to Pin');
  };

  return (
    <div
      data-testid="pinterest-pins-masonry"
      className="h-full overflow-y-auto bg-white dark:bg-[#111113]"
    >
      <div className="max-w-[1520px] mx-auto px-6 py-5 space-y-4">
        {/* Top Row: Title + Format Switcher + Search */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="text-base font-semibold text-neutral-900 dark:text-[#ECECEF]">
              Pins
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
                      t.id === 'pins'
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
              aria-label="Search pins"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search visual pins, topics, GIFs..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#151518] text-xs text-neutral-900 dark:text-[#ECECEF] outline-none focus:border-[var(--accent)]"
            />
          </div>
        </div>

        {/* Clean Horizontal Row of Clickable Topic Filter Pills */}
        <div
          role="tablist"
          aria-label="Pin topic filters"
          data-testid="pin-topic-filters"
          className="flex items-center gap-2 overflow-x-auto pb-1"
        >
          {topics.map((topic) => {
            const active = selectedTopic === topic;
            return (
              <button
                key={topic}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedTopic(topic)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-neutral-900 dark:bg-[#ECECEF] text-white dark:text-[#111113]'
                    : 'bg-neutral-100 dark:bg-[#1C1C20] text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-200 dark:hover:bg-[#232329] hover:text-neutral-900 dark:hover:text-[#ECECEF]'
                }`}
              >
                {topic}
              </button>
            );
          })}
        </div>

        {/* True Variable-Height CSS Masonry Grid (Zero Heavy Card Borders) */}
        {filteredPins.length === 0 ? (
          <div className="py-16 text-center text-xs text-neutral-400">
            No pins found for "{selectedTopic}".
          </div>
        ) : (
          <div className="columns-2 sm:columns-3 lg:columns-4 xl:columns-5 gap-4">
            {filteredPins.map((pin) => {
              const author = resolveAuthor(pin);
              const aspectClass =
                pin.aspectRatio === '9:16'
                  ? 'aspect-[9/16]'
                  : pin.aspectRatio === '3:4'
                  ? 'aspect-[3/4]'
                  : pin.aspectRatio === '4:5'
                  ? 'aspect-[4/5]'
                  : pin.aspectRatio === '1:1'
                  ? 'aspect-square'
                  : 'aspect-[16/10]';

              return (
                <article
                  key={pin.id}
                  className="break-inside-avoid mb-4 group relative"
                >
                  <div
                    onClick={() => setOpenedPinId(pin.id)}
                    className={`relative w-full ${aspectClass} rounded-2xl overflow-hidden bg-[#18181C] cursor-pointer`}
                  >
                    <img
                      src={pin.mediaUrl}
                      alt={pin.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />

                    {/* Subtle GIF Badge */}
                    {pin.mediaType === 'gif' && (
                      <span className="absolute top-2.5 left-2.5 px-1.5 py-0.5 rounded bg-black/70 text-white text-[10px] font-mono font-semibold">
                        GIF
                      </span>
                    )}

                    {/* Hover-Only Save & Open Overlays */}
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/35 transition-colors flex flex-col justify-between p-2.5 opacity-0 group-hover:opacity-100">
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSaveBookmark(pin);
                          }}
                          className="px-3 py-1.5 rounded-full text-xs font-semibold text-white shadow-md hover:opacity-95 transition-opacity"
                          style={{ backgroundColor: 'var(--accent)' }}
                        >
                          Save
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-black/65 text-white text-[10px] font-medium truncate">
                          {pin.category}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenedPinId(pin.id);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/90 text-neutral-900 text-[11px] font-medium hover:bg-white shadow-sm"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>Open</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Minimal Caption & Creator Attribution Below Image */}
                  <div className="mt-1.5 px-1 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-neutral-800 dark:text-[#ECECEF] truncate">
                        {pin.title}
                      </div>
                      <div className="text-[11px] text-neutral-400 dark:text-[#666672] truncate">
                        {author.name}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Pin Detail Lightbox */}
      {openedPin && (() => {
        const author = resolveAuthor(openedPin);
        const liked = openedPin.likedBy.includes(social.currentUserId);
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
            onClick={() => setOpenedPinId(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={openedPin.title}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl max-h-[88vh] rounded-2xl overflow-hidden bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl grid grid-cols-1 md:grid-cols-[1.2fr_1fr]"
            >
              <div className="bg-[#0B0B0D] flex items-center justify-center max-h-[88vh] overflow-hidden">
                <img
                  src={openedPin.mediaUrl}
                  alt={openedPin.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain max-h-[84vh]"
                />
              </div>

              <div className="flex flex-col max-h-[88vh] min-h-0">
                <div className="p-4 border-b border-neutral-200 dark:border-[#27272E] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleLike(openedPin)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium border ${
                        liked
                          ? 'border-rose-500/40 bg-rose-500/10 text-rose-500'
                          : 'border-neutral-200 dark:border-[#27272E] text-neutral-700 dark:text-[#ECECEF]'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-rose-500' : ''}`} />
                      <span className="font-mono tabular-nums">{openedPin.likedBy.length}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSaveBookmark(openedPin)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-white"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      <span>Save to OS</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    aria-label="Close pin detail"
                    onClick={() => setOpenedPinId(null)}
                    className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-800 dark:hover:text-[#ECECEF]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
                  <div>
                    <h2 className="text-base font-semibold text-neutral-900 dark:text-[#ECECEF] leading-snug">
                      {openedPin.title}
                    </h2>
                    <p className="mt-1.5 text-neutral-600 dark:text-[#9A9AA6] leading-relaxed">
                      {openedPin.caption}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setOpenedPinId(null);
                      if (author.server) openServerProfile(author.server.id);
                      else if (author.user) openUserProfile(author.user.id, false);
                    }}
                    className="flex items-center gap-2.5 text-left group"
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
                    <div>
                      <div className="font-semibold text-neutral-900 dark:text-[#ECECEF] group-hover:underline">
                        {author.name}
                      </div>
                      <div className="text-[11px] text-neutral-400 font-mono">
                        @{author.handle} · {formatRelativeTime(openedPin.createdAt)}
                      </div>
                    </div>
                  </button>

                  {/* Comments */}
                  <div className="pt-3 border-t border-neutral-200 dark:border-[#27272E] space-y-2.5">
                    <div className="font-semibold text-neutral-900 dark:text-[#ECECEF]">
                      Notes &amp; Comments ({openedPin.comments.length})
                    </div>
                    {openedPin.comments.map((cmt) => {
                      const u = social.users[cmt.authorId];
                      return (
                        <div key={cmt.id} className="flex items-start gap-2">
                          {u && <UserAvatar user={u} size="xs" />}
                          <div className="min-w-0 flex-1">
                            <span className="font-semibold text-neutral-900 dark:text-[#ECECEF] mr-1.5">
                              {u?.displayName || 'Member'}
                            </span>
                            <span className="text-neutral-600 dark:text-[#ECECEF]/90">
                              {cmt.content}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <form
                  onSubmit={(e) => submitComment(e, openedPin)}
                  className="p-3 border-t border-neutral-200 dark:border-[#27272E] flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={commentDraft}
                    onChange={(e) => setCommentDraft(e.target.value)}
                    placeholder="Add a comment..."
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
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
