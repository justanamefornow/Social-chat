import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  BookmarkPlus,
  Compass,
  Film,
  Globe,
  Heart,
  Image as ImageIcon,
  Megaphone,
  MessageSquare,
  Play,
  Plus,
  Radio,
  Search,
  Send,
  Users,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../store/WorkspaceContext';
import { compressImageToBase64, uid } from '../../utils/id';
import { FluentEmoji } from '../FluentEmoji';
import { UserAvatar } from './UserAvatar';

const ShortsFeedView = React.lazy(() =>
  import('./ShortsFeedView').then((m) => ({ default: m.ShortsFeedView }))
);
const PinsMasonryView = React.lazy(() =>
  import('./PinsMasonryView').then((m) => ({ default: m.PinsMasonryView }))
);

function renderCaptionMarkdown(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-neutral-900 dark:text-[#ECECEF]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="px-1 py-0.5 rounded bg-neutral-100 dark:bg-[#232329] font-mono text-[11px] text-neutral-800 dark:text-[#ECECEF]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

interface UnifiedFeedEntry {
  source: 'feedPost' | 'userPost' | 'userVideo';
  id: string;
  authorType: 'user' | 'server';
  authorId: string;
  title: string;
  caption: string;
  mediaUrl?: string;
  mediaType: 'image' | 'gif' | 'video' | 'short' | 'none';
  duration?: string;
  createdAt: string;
  likedBy: string[];
  bookmarkedBy: string[];
  comments: { id: string; authorId: string; content: string; createdAt: string }[];
  tags: string[];
}

export const CreatorFeedView: React.FC = () => {
  const {
    state,
    updateSocial,
    enterDmSpace,
    enterServerChannel,
    enterServerWebsite,
    setFeedFilter,
    openUserProfile,
    openServerProfile,
    saveMediaToWorkspace,
    showToast,
  } = useWorkspace();

  const social = state.social;
  const activeFilter = social?.feedFilter || 'all';
  const activeTag = social?.feedTagFilter || null;
  const [searchQuery, setSearchQuery] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);

  // Composer state
  const [postAsKey, setPostAsKey] = useState<string>('user'); // 'user' or serverId
  const [postTitle, setPostTitle] = useState('');
  const [postCaption, setPostCaption] = useState('');
  const [postTags, setPostTags] = useState('');
  const [postMediaUrl, setPostMediaUrl] = useState('');
  const [postMediaType, setPostMediaType] = useState<'image' | 'gif' | 'video' | 'none'>('none');
  const fileRef = useRef<HTMLInputElement>(null);

  // Inline comment drawer state
  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');

  const feedEntries = useMemo<UnifiedFeedEntry[]>(() => {
    if (!social) return [];
    const list: UnifiedFeedEntry[] = [];

    // 1. Server Account & Composer Feed Posts (long-form videos now live in Live & Podcasts)
    for (const fp of social.feedPosts || []) {
      if (fp.mediaType === 'video') continue;
      list.push({
        source: 'feedPost',
        id: fp.id,
        authorType: fp.authorType,
        authorId: fp.authorId,
        title: fp.title || fp.caption.slice(0, 68),
        caption: fp.caption,
        mediaUrl: fp.mediaUrl,
        mediaType: fp.mediaType,
        createdAt: fp.createdAt,
        likedBy: fp.likedBy,
        bookmarkedBy: fp.bookmarkedBy || [],
        comments: fp.comments || [],
        tags: fp.tags || [],
      });
    }

    // 2. Existing User Profile Visual Posts (long-form user videos live in Live & Podcasts)
    for (const user of Object.values(social.users)) {
      if (user.isBot) continue;
      for (const post of user.posts) {
        list.push({
          source: 'userPost',
          id: post.id,
          authorType: 'user',
          authorId: user.id,
          title: post.caption.slice(0, 68),
          caption: post.caption,
          mediaUrl: post.mediaUrl,
          mediaType: post.mediaType,
          createdAt: post.createdAt,
          likedBy: post.likedBy,
          bookmarkedBy: [],
          comments: post.comments,
          tags: post.tags,
        });
      }
    }

    const q = (searchQuery.trim() || activeTag || '').toLowerCase().replace(/^#/, '');

    return list
      .filter((entry) => {
        if (activeFilter === 'servers' && entry.authorType !== 'server') return false;
        if (activeFilter === 'following') {
          if (entry.authorType === 'server') {
            const srv = social.servers[entry.authorId];
            if (!srv || !(srv.followerIds || []).includes(social.currentUserId)) return false;
          }
        }
        if (
          (activeFilter === 'photos' || activeFilter === 'pins') &&
          entry.mediaType !== 'image' &&
          entry.mediaType !== 'gif'
        )
          return false;
        if (activeFilter === 'shorts' && entry.mediaType !== 'short') return false;
        if (activeFilter === 'saved' && !entry.bookmarkedBy.includes(social.currentUserId)) return false;

        if (!q) return true;
        const authorName =
          entry.authorType === 'server'
            ? social.servers[entry.authorId]?.name || ''
            : social.users[entry.authorId]?.displayName || '';
        const haystack = [
          entry.title,
          entry.caption,
          authorName,
          ...entry.tags,
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [social, activeFilter, activeTag, searchQuery]);

  if (!social) return null;

  const publicServers = social.serverOrder
    .map((id) => social.servers[id])
    .filter((srv) => srv && srv.isPublicAccount !== false);

  const startDirectMessage = (targetUserId: string) => {
    const existing = Object.values(social.dms).find(
      (dm) =>
        dm.kind === 'dm' &&
        dm.participantIds.includes(social.currentUserId) &&
        dm.participantIds.includes(targetUserId)
    );
    if (existing) {
      enterDmSpace(existing.id, 'chat');
      return;
    }
    const dmId = uid('dm');
    updateSocial((s) => ({
      ...s,
      dms: {
        ...s.dms,
        [dmId]: {
          id: dmId,
          kind: 'dm',
          participantIds: [s.currentUserId, targetUserId],
          unreadCount: 0,
          lastActivityAt: new Date().toISOString(),
        },
      },
      messages: { ...s.messages, [dmId]: [] },
    }));
    enterDmSpace(dmId, 'chat');
  };

  const handleUploadFeedMedia = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type.startsWith('video/')) {
      const url = URL.createObjectURL(file);
      setPostMediaUrl(url);
      setPostMediaType('video');
    } else if (file.type === 'image/gif') {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPostMediaUrl(reader.result);
          setPostMediaType('gif');
        }
      };
      reader.readAsDataURL(file);
    } else {
      const dataUrl = await compressImageToBase64(file, 1280, 0.85);
      setPostMediaUrl(dataUrl);
      setPostMediaType('image');
    }
    e.target.value = '';
  };

  const handleCreateFeedPost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!postCaption.trim() && !postMediaUrl) return;
    const isServer = postAsKey !== 'user' && Boolean(social.servers[postAsKey]);
    const tags = postTags
      .split(/[,\s]+/)
      .map((t) => t.trim().replace(/^#/, '').toLowerCase())
      .filter(Boolean);

    updateSocial((s) => ({
      ...s,
      feedPosts: [
        {
          id: uid('fpost'),
          authorType: isServer ? 'server' : 'user',
          authorId: isServer ? postAsKey : s.currentUserId,
          title: postTitle.trim() || undefined,
          caption: postCaption.trim(),
          mediaUrl: postMediaUrl || undefined,
          mediaType: postMediaUrl ? postMediaType : 'none',
          tags,
          createdAt: new Date().toISOString(),
          likedBy: [s.currentUserId],
          bookmarkedBy: [],
          comments: [],
        },
        ...(s.feedPosts || []),
      ],
    }));

    setPostTitle('');
    setPostCaption('');
    setPostTags('');
    setPostMediaUrl('');
    setPostMediaType('none');
    setComposerOpen(false);
    showToast(
      isServer
        ? `Published official post as ${social.servers[postAsKey].name}`
        : 'Published post to Discovery Feed'
    );
  };

  const toggleLike = (entry: UnifiedFeedEntry) => {
    updateSocial((s) => {
      if (entry.source === 'feedPost') {
        return {
          ...s,
          feedPosts: (s.feedPosts || []).map((p) => {
            if (p.id !== entry.id) return p;
            const liked = p.likedBy.includes(s.currentUserId);
            return {
              ...p,
              likedBy: liked
                ? p.likedBy.filter((id) => id !== s.currentUserId)
                : [...p.likedBy, s.currentUserId],
            };
          }),
        };
      }
      const user = s.users[entry.authorId];
      if (!user) return s;
      if (entry.source === 'userPost') {
        return {
          ...s,
          users: {
            ...s.users,
            [entry.authorId]: {
              ...user,
              posts: user.posts.map((p) => {
                if (p.id !== entry.id) return p;
                const liked = p.likedBy.includes(s.currentUserId);
                return {
                  ...p,
                  likedBy: liked
                    ? p.likedBy.filter((id) => id !== s.currentUserId)
                    : [...p.likedBy, s.currentUserId],
                };
              }),
            },
          },
        };
      }
      return {
        ...s,
        users: {
          ...s.users,
          [entry.authorId]: {
            ...user,
            videos: user.videos.map((v) => {
              if (v.id !== entry.id) return v;
              const liked = v.likedBy.includes(s.currentUserId);
              return {
                ...v,
                likedBy: liked
                  ? v.likedBy.filter((id) => id !== s.currentUserId)
                  : [...v.likedBy, s.currentUserId],
              };
            }),
          },
        },
      };
    });
  };

  const toggleBookmark = (entry: UnifiedFeedEntry) => {
    if (entry.source === 'feedPost') {
      updateSocial((s) => ({
        ...s,
        feedPosts: (s.feedPosts || []).map((p) => {
          if (p.id !== entry.id) return p;
          const saved = (p.bookmarkedBy || []).includes(s.currentUserId);
          return {
            ...p,
            bookmarkedBy: saved
              ? p.bookmarkedBy.filter((id) => id !== s.currentUserId)
              : [...(p.bookmarkedBy || []), s.currentUserId],
          };
        }),
      }));
      showToast('Updated Feed bookmarks');
    } else if (entry.mediaUrl) {
      saveMediaToWorkspace({
        title: entry.title,
        caption: entry.caption,
        mediaUrl: entry.mediaUrl,
        mediaType: entry.mediaType === 'video' ? 'video' : 'image',
        authorName: social.users[entry.authorId]?.displayName || 'Creator',
      });
    }
  };

  const handleAddComment = (entry: UnifiedFeedEntry) => {
    const trimmed = commentDraft.trim();
    if (!trimmed) return;
    const newComment = {
      id: uid('fcmt'),
      authorId: social.currentUserId,
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    updateSocial((s) => {
      if (entry.source === 'feedPost') {
        return {
          ...s,
          feedPosts: (s.feedPosts || []).map((p) =>
            p.id === entry.id ? { ...p, comments: [...(p.comments || []), newComment] } : p
          ),
        };
      }
      const user = s.users[entry.authorId];
      if (!user) return s;
      if (entry.source === 'userPost') {
        return {
          ...s,
          users: {
            ...s.users,
            [entry.authorId]: {
              ...user,
              posts: user.posts.map((p) =>
                p.id === entry.id ? { ...p, comments: [...p.comments, newComment] } : p
              ),
            },
          },
        };
      }
      return {
        ...s,
        users: {
          ...s.users,
          [entry.authorId]: {
            ...user,
            videos: user.videos.map((v) =>
              v.id === entry.id ? { ...v, comments: [...v.comments, newComment] } : v
            ),
          },
        },
      };
    });
    setCommentDraft('');
  };

  // Friends & Profiles Directory View
  if (social.dmSubView === 'friends') {
    const members = Object.values(social.users).filter((u) => !u.isBot);
    return (
      <div className="h-full overflow-y-auto bg-white dark:bg-[#111113]">
        <div className="max-w-4xl mx-auto px-6 py-6 space-y-5">
          <div className="flex items-center justify-between border-b border-neutral-200 dark:border-[#27272E] pb-4">
            <div>
              <h1 className="text-lg font-semibold text-neutral-900 dark:text-[#ECECEF] flex items-center gap-2">
                <Users className="w-4 h-4 text-neutral-500" />
                <span>Friends &amp; Creator Directory</span>
              </h1>
              <p className="text-xs text-neutral-500 dark:text-[#9A9AA6] mt-0.5">
                Inspect creator hubs, switch active demo personas, or start a direct message.
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-neutral-400">
              {members.length} profiles
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {members.map((member) => {
              const isMe = member.id === social.currentUserId;
              return (
                <div
                  key={member.id}
                  className="rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] overflow-hidden flex flex-col"
                >
                  <div className="h-16 w-full" style={{ background: member.banner }} />
                  <div className="px-4 pb-4 -mt-6 flex-1 flex flex-col">
                    <div className="flex items-end justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openUserProfile(member.id, true)}
                        className="rounded-full ring-4 ring-white dark:ring-[#151518]"
                      >
                        <UserAvatar user={member} size="lg" />
                      </button>
                      <div className="flex items-center gap-1.5 pt-6">
                        {!isMe && (
                          <button
                            type="button"
                            onClick={() => startDirectMessage(member.id)}
                            className="px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-[#27272E] text-xs font-medium text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
                          >
                            Message
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openUserProfile(member.id, true)}
                          className="px-2.5 py-1 rounded-lg text-xs font-medium text-white"
                          style={{ backgroundColor: 'var(--accent)' }}
                        >
                          Creator Hub
                        </button>
                      </div>
                    </div>

                    <div className="mt-2.5">
                      <div className="flex items-center gap-2">
                        <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
                          {member.displayName}
                        </h2>
                        {isMe && (
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
                            Active User
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-neutral-400">
                        @{member.handle} · {member.customStatus}
                      </div>
                      <p className="text-xs text-neutral-600 dark:text-neutral-300 mt-2 line-clamp-2">
                        {member.bio}
                      </p>
                    </div>

                    <div className="mt-auto pt-3 flex items-center justify-between text-[11px] text-neutral-400 border-t border-neutral-100 dark:border-[#27272E]/80">
                      <span className="tabular-nums">
                        {member.posts.length} posts · {member.videos.length} videos
                      </span>
                      {!isMe && (
                        <button
                          type="button"
                          onClick={() => {
                            updateSocial((s) => ({ ...s, currentUserId: member.id }), false);
                            showToast(`Switched active user to ${member.displayName}`);
                          }}
                          className="text-neutral-600 dark:text-neutral-300 hover:underline font-medium"
                        >
                          Switch to user
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // Dedicated Media Feed Layouts: YouTube Videos, TikTok Shorts & Pinterest Pins
  const mediaFallback = (
    <div className="h-full flex items-center justify-center bg-white dark:bg-[#111113]">
      <div className="w-5 h-5 rounded-full border-2 border-neutral-300 dark:border-[#27272E] border-t-[var(--accent)] animate-spin" />
    </div>
  );
  if (activeFilter === 'shorts' && !activeTag) {
    return (
      <React.Suspense fallback={mediaFallback}>
        <ShortsFeedView onSwitchTab={(tab) => setFeedFilter(tab, null)} />
      </React.Suspense>
    );
  }
  if ((activeFilter === 'pins' || activeFilter === 'photos') && !activeTag) {
    return (
      <React.Suspense fallback={mediaFallback}>
        <PinsMasonryView onSwitchTab={(tab) => setFeedFilter(tab, null)} />
      </React.Suspense>
    );
  }

  // Global Discovery & Server Accounts Feed
  return (
    <div className="h-full overflow-y-auto bg-white dark:bg-[#111113]" data-testid="creator-feed-view">
      <div className="max-w-4xl mx-auto px-6 py-6 space-y-5">
        {/* Top Discovery Header + Search + New Post CTA */}
        <div className="space-y-3 border-b border-neutral-200 dark:border-[#27272E] pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-lg font-semibold text-neutral-900 dark:text-[#ECECEF] flex items-center gap-2">
                <Compass className="w-4 h-4 text-[var(--accent)]" />
                <span>Discovery Feed</span>
              </h1>
              <p className="text-xs text-neutral-500 dark:text-[#9A9AA6] mt-0.5">
                Visual posts, vertical Shorts, Pinterest-style pins, and official Space updates.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => enterDmSpace(undefined, 'broadcast')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#151518] text-xs font-medium text-neutral-700 dark:text-[#D4D4DC] hover:border-rose-500/50 transition-colors cursor-pointer"
              >
                <Radio className="w-3.5 h-3.5 text-rose-500" />
                <span>Live &amp; Shows</span>
              </button>
              <button
                type="button"
                onClick={() => setComposerOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-white shadow-sm hover:opacity-95 cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{composerOpen ? 'Close Composer' : 'New Feed Post'}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Search feed posts and tags"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search captions, #tags, creators, or official spaces..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#151518] text-xs text-neutral-900 dark:text-[#ECECEF] placeholder:text-neutral-400 dark:placeholder:text-[#666672] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
              />
            </div>

            <div className="inline-flex rounded-lg border border-neutral-200 dark:border-[#27272E] p-0.5 bg-neutral-50 dark:bg-[#151518] overflow-x-auto">
              {([
                { id: 'all', label: 'All' },
                { id: 'following', label: 'Following' },
                { id: 'shorts', label: 'Shorts' },
                { id: 'pins', label: 'Pins' },
                { id: 'servers', label: 'Spaces' },
                { id: 'saved', label: 'Saved' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFeedFilter(tab.id, null)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    activeFilter === tab.id && !activeTag
                      ? 'bg-white dark:bg-[#232329] text-neutral-900 dark:text-white shadow-2xs'
                      : 'text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-neutral-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {activeTag && (
            <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-[#9A9AA6]">
              <span>Filtering by topic:</span>
              <span className="font-mono font-semibold text-[var(--accent)]">#{activeTag}</span>
              <button
                type="button"
                onClick={() => setFeedFilter(activeFilter, null)}
                className="text-[11px] hover:underline text-neutral-400"
              >
                Clear
              </button>
            </div>
          )}
        </div>

        {/* Collapsible Post Composer (Supports "Post as Server") */}
        {composerOpen && (
          <form
            onSubmit={handleCreateFeedPost}
            className="rounded-2xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/80 dark:bg-[#151518] p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF]">
                Publish to Global Discovery Feed
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-neutral-400 dark:text-[#9A9AA6]">Posting as:</span>
                <select
                  aria-label="Post as account"
                  value={postAsKey}
                  onChange={(e) => setPostAsKey(e.target.value)}
                  className="px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-xs font-medium text-neutral-900 dark:text-[#ECECEF]"
                >
                  <option value="user">
                    {social.users[social.currentUserId]?.displayName || 'Me'} (User Account)
                  </option>
                  {publicServers.map((srv) => (
                    <option key={srv.id} value={srv.id}>
                      {srv.name} (Post as Server)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <input
              type="text"
              value={postTitle}
              onChange={(e) => setPostTitle(e.target.value)}
              placeholder="Headline / announcement title (optional)"
              className="w-full px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-xs font-medium text-neutral-900 dark:text-[#ECECEF]"
            />

            <textarea
              rows={3}
              value={postCaption}
              onChange={(e) => setPostCaption(e.target.value)}
              placeholder="Write your caption (supports **bold**, *italic*, and `code`)..."
              className="w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-xs text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={postTags}
                onChange={(e) => setPostTags(e.target.value)}
                placeholder="Tags (e.g. research, obsidian, announcement)"
                className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-xs text-neutral-900 dark:text-[#ECECEF]"
              />

              <input
                ref={fileRef}
                type="file"
                accept="image/*,video/*"
                className="hidden"
                onChange={handleUploadFeedMedia}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-xs text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Upload Image / GIF / Video</span>
              </button>

              <button
                type="submit"
                disabled={!postCaption.trim() && !postMediaUrl}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-medium text-white disabled:opacity-40"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Send className="w-3.5 h-3.5" />
                <span>Publish</span>
              </button>
            </div>

            {postMediaUrl && (
              <div className="relative inline-block">
                {postMediaType === 'video' ? (
                  <video src={postMediaUrl} controls className="max-h-48 rounded-lg" />
                ) : (
                  <img
                    src={postMediaUrl}
                    alt="Upload preview"
                    className="max-h-48 rounded-lg border border-neutral-200 dark:border-[#27272E]"
                  />
                )}
                <button
                  type="button"
                  onClick={() => {
                    setPostMediaUrl('');
                    setPostMediaType('none');
                  }}
                  className="absolute top-1.5 right-1.5 p-1 rounded-full bg-black/70 text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
          </form>
        )}

        {/* Feed Grid */}
        {feedEntries.length === 0 ? (
          <div className="py-14 text-center text-xs text-neutral-400 dark:text-[#9A9AA6]">
            No posts match your current search or filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {feedEntries.map((entry) => {
              const isServer = entry.authorType === 'server';
              const server = isServer ? social.servers[entry.authorId] : null;
              const author = !isServer ? social.users[entry.authorId] : null;
              const liked = entry.likedBy.includes(social.currentUserId);
              const bookmarked = entry.bookmarkedBy.includes(social.currentUserId);
              const commentsOpen = openCommentsId === `${entry.source}_${entry.id}`;

              return (
                <article
                  key={`${entry.source}_${entry.id}`}
                  className="rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] overflow-hidden flex flex-col"
                >
                  {/* Author Header (User or Clickable Server Account) */}
                  <div className="flex items-center justify-between px-3.5 py-2.5 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        isServer && server
                          ? openServerProfile(server.id)
                          : author && openUserProfile(author.id, true)
                      }
                      className="flex items-center gap-2 min-w-0 hover:opacity-85"
                    >
                      {isServer && server ? (
                        <div
                          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                          style={{ backgroundColor: server.accentColor }}
                        >
                          <FluentEmoji emoji={server.icon || server.shortCode} size={18} />
                        </div>
                      ) : (
                        <UserAvatar user={author || undefined} size="sm" />
                      )}
                      <div className="text-left min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                            {isServer ? server?.name : author?.displayName}
                          </span>
                          {isServer && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-mono uppercase tracking-wider bg-blue-500/15 text-blue-600 dark:text-blue-400 font-semibold shrink-0">
                              <Megaphone className="w-2.5 h-2.5" /> Server
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-neutral-400 dark:text-[#9A9AA6] truncate">
                          @{isServer ? server?.handle || server?.shortCode.toLowerCase() : author?.handle}
                        </div>
                      </div>
                    </button>

                    <span className="text-[11px] text-neutral-400 flex items-center gap-1 shrink-0">
                      {entry.mediaType === 'video' ? (
                        <>
                          <Film className="w-3 h-3" /> Video
                        </>
                      ) : entry.mediaType === 'gif' ? (
                        <>GIF</>
                      ) : (
                        <>
                          <ImageIcon className="w-3 h-3" /> Post
                        </>
                      )}
                    </span>
                  </div>

                  {/* Media Frame */}
                  {entry.mediaUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        isServer && server
                          ? openServerProfile(server.id)
                          : author && openUserProfile(author.id, true)
                      }
                      className="relative aspect-[16/10] w-full overflow-hidden bg-neutral-100 dark:bg-[#1C1C20] block"
                    >
                      {entry.mediaType === 'video' && entry.source === 'feedPost' ? (
                        <video src={entry.mediaUrl} controls className="w-full h-full object-cover" />
                      ) : (
                        <img
                          src={entry.mediaUrl}
                          alt={entry.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-300"
                        />
                      )}
                      {entry.source === 'userVideo' && (
                        <>
                          <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                            <div className="w-11 h-11 rounded-full bg-black/70 text-white flex items-center justify-center">
                              <Play className="w-5 h-5 fill-white ml-0.5" />
                            </div>
                          </div>
                          {entry.duration && (
                            <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-white font-mono text-[11px] tabular-nums">
                              {entry.duration}
                            </span>
                          )}
                        </>
                      )}
                    </button>
                  )}

                  {/* Body & Actions */}
                  <div className="p-3.5 flex-1 flex flex-col gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] leading-snug">
                        {entry.title}
                      </h2>
                      <p className="text-xs text-neutral-600 dark:text-[#9A9AA6] mt-1 leading-relaxed">
                        {renderCaptionMarkdown(entry.caption)}
                      </p>
                    </div>

                    {entry.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {entry.tags.slice(0, 4).map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => setSearchQuery(`#${tag}`)}
                            className="text-[11px] font-mono text-neutral-500 dark:text-[#9A9AA6] hover:text-[var(--accent)]"
                          >
                            #{tag}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="mt-auto pt-2.5 border-t border-neutral-100 dark:border-[#27272E]/80 flex items-center justify-between text-xs text-neutral-500">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => toggleLike(entry)}
                          className={`inline-flex items-center gap-1 tabular-nums ${
                            liked
                              ? 'text-rose-600 dark:text-rose-400 font-medium'
                              : 'hover:text-neutral-900 dark:hover:text-[#ECECEF]'
                          }`}
                        >
                          <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
                          <span>{entry.likedBy.length}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setOpenCommentsId(
                              commentsOpen ? null : `${entry.source}_${entry.id}`
                            )
                          }
                          className="inline-flex items-center gap-1 tabular-nums hover:text-neutral-900 dark:hover:text-[#ECECEF]"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>{entry.comments.length}</span>
                        </button>
                        <button
                          type="button"
                          aria-label="Bookmark post"
                          onClick={() => toggleBookmark(entry)}
                          className={`inline-flex items-center gap-1 ${
                            bookmarked
                              ? 'text-[var(--accent)] font-medium'
                              : 'hover:text-neutral-900 dark:hover:text-[#ECECEF]'
                          }`}
                        >
                          <Bookmark className={`w-3.5 h-3.5 ${bookmarked ? 'fill-current' : ''}`} />
                        </button>
                      </div>

                      {entry.mediaUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            saveMediaToWorkspace({
                              title: entry.title,
                              caption: entry.caption,
                              mediaUrl: entry.mediaUrl!,
                              mediaType: entry.mediaType === 'video' ? 'video' : 'image',
                              authorName:
                                (isServer ? server?.name : author?.displayName) || 'Creator',
                            })
                          }
                          className="inline-flex items-center gap-1 text-neutral-500 hover:text-emerald-600 dark:hover:text-emerald-400"
                        >
                          <BookmarkPlus className="w-3.5 h-3.5" />
                          <span>Save to OS</span>
                        </button>
                      )}
                    </div>

                    {/* Inline Comments */}
                    {commentsOpen && (
                      <div className="pt-2.5 border-t border-neutral-100 dark:border-[#27272E] space-y-2">
                        {entry.comments.map((cmt) => {
                          const cUser = social.users[cmt.authorId];
                          return (
                            <div key={cmt.id} className="text-xs flex items-start gap-2">
                              <span className="font-semibold text-neutral-800 dark:text-[#ECECEF] shrink-0">
                                {cUser?.displayName || 'Member'}
                              </span>
                              <span className="text-neutral-600 dark:text-[#9A9AA6]">
                                {cmt.content}
                              </span>
                            </div>
                          );
                        })}
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={commentDraft}
                            onChange={(e) => setCommentDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddComment(entry);
                              }
                            }}
                            placeholder="Write a comment..."
                            className="flex-1 px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#111113] text-xs text-neutral-900 dark:text-[#ECECEF]"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddComment(entry)}
                            className="px-2.5 py-1 rounded-lg text-xs font-medium text-white"
                            style={{ backgroundColor: 'var(--accent)' }}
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
        )}
      </div>
    </div>
  );
};
