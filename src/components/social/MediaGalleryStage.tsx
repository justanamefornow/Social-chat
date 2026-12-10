import React, { useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Film,
  Heart,
  Image as ImageIcon,
  MessageSquare,
  Search,
  Send,
  Upload,
  X,
} from 'lucide-react';
import { MediaGalleryItem } from '../../types/workspace';
import { useWorkspace } from '../../store/WorkspaceContext';
import { compressImageToBase64, readFileAsDataUrl, uid } from '../../utils/id';
import { UserAvatar } from './UserAvatar';

interface MediaGalleryStageProps {
  channelId: string;
  channelName: string;
  topic?: string;
}

export const MediaGalleryStage: React.FC<MediaGalleryStageProps> = ({
  channelId,
  channelName,
  topic,
}) => {
  const {
    state,
    updateSocial,
    saveMediaToWorkspace,
    openUserProfile,
    showToast,
  } = useWorkspace();

  const social = state.social;
  const [search, setSearch] = useState('');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [lightboxItemId, setLightboxItemId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCaption, setUploadCaption] = useState('');
  const [uploadTags, setUploadTags] = useState('');
  const [uploadPreview, setUploadPreview] = useState<{
    url: string;
    type: 'image' | 'gif' | 'video';
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const items = useMemo(
    () => social?.mediaItems[channelId] || [],
    [social?.mediaItems, channelId]
  );

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const it of items) it.tags.forEach((t) => set.add(t));
    return Array.from(set);
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (activeTag && !it.tags.includes(activeTag)) return false;
      if (!q) return true;
      return (
        it.title.toLowerCase().includes(q) ||
        it.caption.toLowerCase().includes(q) ||
        it.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [items, search, activeTag]);

  if (!social) return null;

  const lightboxItem = lightboxItemId
    ? items.find((i) => i.id === lightboxItemId) || null
    : null;

  const toggleLike = (itemId: string) => {
    updateSocial((s) => {
      const list = s.mediaItems[channelId] || [];
      return {
        ...s,
        mediaItems: {
          ...s.mediaItems,
          [channelId]: list.map((it) => {
            if (it.id !== itemId) return it;
            const liked = it.likedBy.includes(s.currentUserId);
            return {
              ...it,
              likedBy: liked
                ? it.likedBy.filter((id) => id !== s.currentUserId)
                : [...it.likedBy, s.currentUserId],
            };
          }),
        },
      };
    });
  };

  const addComment = (itemId: string) => {
    const trimmed = commentText.trim();
    if (!trimmed) return;
    updateSocial((s) => {
      const list = s.mediaItems[channelId] || [];
      return {
        ...s,
        mediaItems: {
          ...s.mediaItems,
          [channelId]: list.map((it) =>
            it.id === itemId
              ? {
                  ...it,
                  comments: [
                    ...it.comments,
                    {
                      id: uid('mc'),
                      authorId: s.currentUserId,
                      content: trimmed,
                      createdAt: new Date().toISOString(),
                    },
                  ],
                }
              : it
          ),
        },
      };
    });
    setCommentText('');
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type.startsWith('video/')) {
      const url = await readFileAsDataUrl(file);
      setUploadPreview({ url, type: 'video' });
    } else if (file.type === 'image/gif') {
      const url = await readFileAsDataUrl(file);
      setUploadPreview({ url, type: 'gif' });
    } else {
      const url = await compressImageToBase64(file, 1280, 0.85);
      setUploadPreview({ url, type: 'image' });
    }
    if (!uploadTitle) setUploadTitle(file.name.replace(/\.[^.]+$/, ''));
    e.target.value = '';
  };

  const handlePublishUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadPreview) return;
    const newItem: MediaGalleryItem = {
      id: uid('med'),
      channelId,
      authorId: social.currentUserId,
      title: uploadTitle.trim() || 'Untitled Media',
      caption: uploadCaption.trim(),
      mediaUrl: uploadPreview.url,
      mediaType: uploadPreview.type,
      tags: uploadTags
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
      createdAt: new Date().toISOString(),
      likedBy: [],
      comments: [],
    };
    updateSocial((s) => ({
      ...s,
      mediaItems: {
        ...s.mediaItems,
        [channelId]: [newItem, ...(s.mediaItems[channelId] || [])],
      },
    }));
    setUploadOpen(false);
    setUploadTitle('');
    setUploadCaption('');
    setUploadTags('');
    setUploadPreview(null);
    showToast(`Published "${newItem.title}" to #${channelName}`);
  };

  return (
    <div className="h-full overflow-y-auto bg-white dark:bg-[#111113]">
      <div className="max-w-5xl mx-auto px-6 py-6 space-y-5">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-neutral-200 dark:border-[#27272E]">
          <div>
            <h1 className="text-lg font-semibold text-neutral-900 dark:text-[#ECECEF] flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-neutral-500" />
              <span>{channelName}</span>
            </h1>
            {topic && (
              <p className="text-xs text-neutral-500 dark:text-[#9A9AA6] mt-0.5">{topic}</p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter media..."
                className="pl-8 pr-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#1b1b1f] text-xs text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:border-[var(--accent)] w-44"
              />
            </div>

            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white shadow-sm hover:opacity-95"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Media</span>
            </button>
          </div>
        </div>

        {/* Tag Filters */}
        {allTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTag(null)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                activeTag === null
                  ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900'
                  : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]'
              }`}
            >
              All ({items.length})
            </button>
            {allTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setActiveTag(activeTag === tag ? null : tag)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  activeTag === tag
                    ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900'
                    : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]'
                }`}
              >
                #{tag}
              </button>
            ))}
          </div>
        )}

        {/* Responsive Media Grid */}
        {filtered.length === 0 ? (
          <div className="py-16 text-center rounded-2xl border border-dashed border-neutral-200 dark:border-[#27272E]">
            <ImageIcon className="w-8 h-8 text-neutral-300 dark:text-neutral-600 mx-auto mb-2" />
            <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
              No media items match this filter
            </p>
            <p className="text-xs text-neutral-400 mt-1">
              Upload local images, GIFs, or videos to share with the server.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((item) => {
              const author = social.users[item.authorId];
              const liked = item.likedBy.includes(social.currentUserId);
              return (
                <article
                  key={item.id}
                  className="group rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] overflow-hidden flex flex-col hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setLightboxItemId(item.id)}
                    className="relative aspect-[4/3] w-full overflow-hidden bg-neutral-100 dark:bg-[#1C1C20] block text-left"
                  >
                    {item.mediaType === 'video' ? (
                      <>
                        <video
                          src={item.mediaUrl}
                          className="w-full h-full object-cover"
                          muted
                        />
                        <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-black/75 text-white text-[10px] font-medium flex items-center gap-1">
                          <Film className="w-3 h-3" />
                          Video
                        </span>
                      </>
                    ) : (
                      <img
                        src={item.mediaUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                      />
                    )}
                  </button>

                  <div className="p-3.5 flex-1 flex flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] leading-snug">
                        {item.title}
                      </h2>
                      <button
                        type="button"
                        title="Save to Private OS Workspace"
                        aria-label={`Save ${item.title} to Workspace`}
                        onClick={() =>
                          saveMediaToWorkspace({
                            title: item.title,
                            caption: item.caption,
                            mediaUrl: item.mediaUrl,
                            mediaType: item.mediaType,
                            authorName: author?.displayName || 'Creator',
                          })
                        }
                        className="p-1 rounded text-neutral-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-neutral-100 dark:hover:bg-[#232329] shrink-0"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {item.caption && (
                      <p className="text-xs text-neutral-500 dark:text-[#9A9AA6] mt-1 line-clamp-2">
                        {item.caption}
                      </p>
                    )}

                    <div className="mt-auto pt-3 flex items-center justify-between gap-2 text-xs text-neutral-500 dark:text-[#9A9AA6]">
                      <button
                        type="button"
                        onClick={() => author && openUserProfile(author.id, false)}
                        className="flex items-center gap-1.5 min-w-0 hover:text-neutral-900 dark:hover:text-white"
                      >
                        <UserAvatar user={author} size="xs" showStatus={false} />
                        <span className="truncate font-medium">
                          {author?.displayName || 'Creator'}
                        </span>
                      </button>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleLike(item.id)}
                          className={`inline-flex items-center gap-1 tabular-nums ${
                            liked
                              ? 'text-rose-600 dark:text-rose-400 font-medium'
                              : 'hover:text-neutral-900 dark:hover:text-white'
                          }`}
                        >
                          <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
                          <span>{item.likedBy.length}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setLightboxItemId(item.id)}
                          className="inline-flex items-center gap-1 tabular-nums hover:text-neutral-900 dark:hover:text-white"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>{item.comments.length}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Lightbox Modal */}
      {lightboxItem && (() => {
        const author = social.users[lightboxItem.authorId];
        const liked = lightboxItem.likedBy.includes(social.currentUserId);
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
            onClick={() => setLightboxItemId(null)}
          >
            <div
              role="dialog"
              aria-label={lightboxItem.title}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl max-h-[88vh] rounded-2xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-[1.4fr_1fr]"
            >
              <div className="bg-neutral-950 flex items-center justify-center p-2 max-h-[55vh] md:max-h-[88vh]">
                {lightboxItem.mediaType === 'video' ? (
                  <video
                    src={lightboxItem.mediaUrl}
                    controls
                    autoPlay
                    className="max-h-full max-w-full"
                  />
                ) : (
                  <img
                    src={lightboxItem.mediaUrl}
                    alt={lightboxItem.title}
                    referrerPolicy="no-referrer"
                    className="max-h-full max-w-full object-contain"
                  />
                )}
              </div>

              <div className="flex flex-col max-h-[88vh] border-l border-neutral-200 dark:border-[#27272E]">
                <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-200 dark:border-[#27272E]">
                  <button
                    type="button"
                    onClick={() => author && openUserProfile(author.id, false)}
                    className="flex items-center gap-2 min-w-0"
                  >
                    <UserAvatar user={author} size="sm" />
                    <div className="text-left min-w-0">
                      <div className="text-xs font-semibold text-neutral-900 dark:text-white truncate">
                        {author?.displayName}
                      </div>
                      <div className="text-[11px] text-neutral-400">@{author?.handle}</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label="Close lightbox"
                    onClick={() => setLightboxItemId(null)}
                    className="p-1 rounded text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  <div>
                    <h2 className="text-base font-semibold text-neutral-900 dark:text-white">
                      {lightboxItem.title}
                    </h2>
                    {lightboxItem.caption && (
                      <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-300 mt-1.5">
                        {lightboxItem.caption}
                      </p>
                    )}
                    {lightboxItem.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {lightboxItem.tags.map((t) => (
                          <span
                            key={t}
                            className="text-[11px] font-mono text-neutral-500 dark:text-[#9A9AA6]"
                          >
                            #{t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-neutral-200 dark:border-[#27272E]">
                    <button
                      type="button"
                      onClick={() => toggleLike(lightboxItem.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium ${
                        liked
                          ? 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                          : 'border-neutral-200 dark:border-[#27272E] text-neutral-700 dark:text-[#ECECEF]'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
                      <span className="tabular-nums">{lightboxItem.likedBy.length}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        saveMediaToWorkspace({
                          title: lightboxItem.title,
                          caption: lightboxItem.caption,
                          mediaUrl: lightboxItem.mediaUrl,
                          mediaType: lightboxItem.mediaType,
                          authorName: author?.displayName || 'Creator',
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] text-xs font-medium text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-50 dark:hover:bg-[#232329]"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      <span>Save to OS</span>
                    </button>
                  </div>

                  {/* Comments */}
                  <div className="space-y-3 pt-2 border-t border-neutral-200 dark:border-[#27272E]">
                    <div className="text-xs font-semibold text-neutral-500 dark:text-[#9A9AA6]">
                      Comments ({lightboxItem.comments.length})
                    </div>
                    {lightboxItem.comments.length === 0 ? (
                      <p className="text-xs text-neutral-400">No comments yet.</p>
                    ) : (
                      lightboxItem.comments.map((c) => {
                        const cAuthor = social.users[c.authorId];
                        return (
                          <div key={c.id} className="flex items-start gap-2">
                            <UserAvatar user={cAuthor} size="xs" showStatus={false} />
                            <div className="min-w-0 flex-1">
                              <span className="text-xs font-semibold text-neutral-800 dark:text-[#ECECEF]">
                                {cAuthor?.displayName}
                              </span>
                              <p className="text-xs text-neutral-600 dark:text-neutral-300 mt-0.5">
                                {c.content}
                              </p>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="p-3 border-t border-neutral-200 dark:border-[#27272E] flex items-center gap-1.5">
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addComment(lightboxItem.id);
                      }
                    }}
                    placeholder="Add a comment..."
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#111113] text-xs focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label="Post comment"
                    onClick={() => addComment(lightboxItem.id)}
                    disabled={!commentText.trim()}
                    className="p-1.5 rounded-lg text-white disabled:opacity-35"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Upload Media Modal */}
      {uploadOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setUploadOpen(false)}
        >
          <form
            onSubmit={handlePublishUpload}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#1b1b1f] border border-neutral-200 dark:border-[#27272E] shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-neutral-200 dark:border-[#27272E]">
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
                Upload to #{channelName}
              </h2>
              <button
                type="button"
                aria-label="Close upload dialog"
                onClick={() => setUploadOpen(false)}
                className="p-1 rounded text-neutral-400 hover:text-neutral-800 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5">
              {uploadPreview ? (
                <div className="relative rounded-xl overflow-hidden border border-neutral-200 dark:border-[#27272E] bg-neutral-100 dark:bg-[#1C1C20] max-h-48 flex items-center justify-center">
                  {uploadPreview.type === 'video' ? (
                    <video src={uploadPreview.url} controls className="max-h-48" />
                  ) : (
                    <img
                      src={uploadPreview.url}
                      alt="Upload preview"
                      className="max-h-48 object-contain"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => setUploadPreview(null)}
                    className="absolute top-2 right-2 p-1 rounded-full bg-black/70 text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-10 rounded-xl border-2 border-dashed border-neutral-200 dark:border-[#27272E] hover:border-[var(--accent)] flex flex-col items-center justify-center gap-1.5 text-neutral-500"
                >
                  <Upload className="w-5 h-5" />
                  <span className="text-xs font-medium">Choose image, GIF, or video</span>
                  <span className="text-[11px] text-neutral-400">Stored locally in IndexedDB</span>
                </button>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                className="hidden"
                onChange={handleFilePick}
              />

              <input
                type="text"
                required
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="Title"
                className="w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#111113] text-sm focus:outline-none"
              />
              <textarea
                rows={2}
                value={uploadCaption}
                onChange={(e) => setUploadCaption(e.target.value)}
                placeholder="Caption or production notes..."
                className="w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#111113] text-xs focus:outline-none"
              />
              <input
                type="text"
                value={uploadTags}
                onChange={(e) => setUploadTags(e.target.value)}
                placeholder="Tags (comma-separated, e.g. editorial, film)"
                className="w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#111113] text-xs focus:outline-none"
              />
            </div>

            <div className="px-5 py-3 bg-neutral-50 dark:bg-[#151518] border-t border-neutral-200 dark:border-[#27272E] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-neutral-600 dark:text-neutral-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!uploadPreview}
                className="px-4 py-1.5 rounded-lg text-xs font-medium text-white disabled:opacity-40"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Publish
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
