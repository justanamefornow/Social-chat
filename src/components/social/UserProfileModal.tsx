import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookmarkPlus,
  Edit3,
  Film,
  FileText,
  Heart,
  Image as ImageIcon,
  Maximize2,
  MessageSquare,
  Minimize2,
  Pause,
  Play,
  Plus,
  Send,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { ProfilePost, ProfileVideo, UserStatus } from '../../types/workspace';
import { useWorkspace } from '../../store/WorkspaceContext';
import { compressImageToBase64, readFileAsDataUrl, uid } from '../../utils/id';
import { UserAvatar } from './UserAvatar';

const STATUS_OPTIONS: { value: UserStatus; label: string; dot: string }[] = [
  { value: 'online', label: 'Online', dot: 'bg-emerald-500' },
  { value: 'idle', label: 'Idle', dot: 'bg-amber-400' },
  { value: 'dnd', label: 'Do Not Disturb', dot: 'bg-rose-500' },
  { value: 'offline', label: 'Offline', dot: 'bg-neutral-400' },
];

/**
 * Self-contained inline player for Creator Videos:
 * Plays real uploaded HTML5 `<video>` when `videoUrl` is provided,
 * or plays an interactive timed editorial storyboard reel over the high-res thumbnail offline.
 */
const InlineCreatorVideoPlayer: React.FC<{
  video: ProfileVideo;
  onClose: () => void;
}> = ({ video, onClose }) => {
  const [playing, setPlaying] = useState(true);
  const [progress, setProgress] = useState(12);

  useEffect(() => {
    if (video.videoUrl || !playing) return;
    const id = window.setInterval(() => {
      setProgress((p) => (p >= 100 ? 0 : p + 1.5));
    }, 250);
    return () => window.clearInterval(id);
  }, [video.videoUrl, playing]);

  return (
    <div className="rounded-xl overflow-hidden border border-neutral-200 dark:border-[#27272E] bg-neutral-950 text-white">
      {video.videoUrl ? (
        <video
          src={video.videoUrl}
          controls
          autoPlay
          className="w-full max-h-[380px] bg-black"
        />
      ) : (
        <div className="relative aspect-video w-full overflow-hidden">
          <img
            src={video.thumbnailUrl}
            alt={video.title}
            referrerPolicy="no-referrer"
            className={`w-full h-full object-cover transition-transform duration-1000 ${
              playing ? 'scale-105' : 'scale-100'
            }`}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent flex flex-col justify-between p-4">
            <div className="flex items-center justify-between">
              <span className="px-2 py-0.5 rounded bg-black/60 text-[11px] font-mono">
                {video.duration} · {video.views.toLocaleString()} views
              </span>
              <button
                type="button"
                aria-label="Close video player"
                onClick={onClose}
                className="p-1.5 rounded-full bg-black/60 hover:bg-black/80"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-sm font-semibold">{video.title}</div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label={playing ? 'Pause reel' : 'Play reel'}
                  onClick={() => setPlaying((v) => !v)}
                  className="p-2 rounded-full bg-white text-neutral-900 hover:bg-neutral-200 shrink-0"
                >
                  {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                </button>
                <input
                  type="range"
                  aria-label="Video progress"
                  min={0}
                  max={100}
                  value={Math.round(progress)}
                  onChange={(e) => setProgress(Number(e.target.value))}
                  className="flex-1 accent-white"
                />
                <span className="text-[11px] font-mono tabular-nums text-neutral-300 shrink-0">
                  {Math.round(progress)}%
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface UserProfileContentProps {
  userId: string;
  fullPage: boolean;
}

export const UserProfileContent: React.FC<UserProfileContentProps> = ({ userId, fullPage }) => {
  const {
    state,
    updateSocial,
    closeUserProfile,
    openUserProfile,
    enterDmSpace,
    navigateToPage,
    saveMediaToWorkspace,
    showToast,
  } = useWorkspace();

  const social = state.social;
  const user = social?.users[userId];

  const [tab, setTab] = useState<'posts' | 'videos' | 'workspaces'>('posts');
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);
  const [commentInput, setCommentInput] = useState('');
  const [editingBio, setEditingBio] = useState(false);
  const [bioDraft, setBioDraft] = useState('');
  const [statusDraft, setStatusDraft] = useState('');
  const [uploadMode, setUploadMode] = useState<'none' | 'post' | 'video'>('none');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCaption, setUploadCaption] = useState('');
  const [uploadFileUrl, setUploadFileUrl] = useState<string | null>(null);
  const [uploadIsGif, setUploadIsGif] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const memberRolesAcrossServers = useMemo(() => {
    if (!social || !user) return [];
    const list: { serverName: string; roleName: string; color: string }[] = [];
    for (const srv of Object.values(social.servers)) {
      const rIds = srv.memberRoles[user.id] || [];
      for (const rId of rIds) {
        const role = srv.roles.find((r) => r.id === rId);
        if (role) {
          list.push({ serverName: srv.name, roleName: role.name, color: role.color });
        }
      }
    }
    return list;
  }, [social, user]);

  if (!social || !user) return null;

  const isMe = user.id === social.currentUserId;
  const humanUsers = Object.values(social.users).filter((u) => !u.isBot);
  const selectedPost = selectedPostId ? user.posts.find((p) => p.id === selectedPostId) || null : null;
  const selectedVideo = selectedVideoId
    ? user.videos.find((v) => v.id === selectedVideoId) || null
    : null;

  const startDm = () => {
    const existing = Object.values(social.dms).find(
      (dm) =>
        dm.kind === 'dm' &&
        dm.participantIds.includes(social.currentUserId) &&
        dm.participantIds.includes(user.id)
    );
    if (existing) {
      closeUserProfile();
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
          participantIds: [s.currentUserId, user.id],
          unreadCount: 0,
          lastActivityAt: new Date().toISOString(),
        },
      },
      messages: { ...s.messages, [dmId]: [] },
    }));
    closeUserProfile();
    enterDmSpace(dmId, 'chat');
  };

  const handleSaveProfileMeta = () => {
    updateSocial((s) => ({
      ...s,
      users: {
        ...s.users,
        [user.id]: {
          ...s.users[user.id],
          bio: bioDraft.trim(),
          customStatus: statusDraft.trim(),
        },
      },
    }));
    setEditingBio(false);
    showToast('Profile updated');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (uploadMode === 'video' || file.type.startsWith('video/')) {
      const url = await readFileAsDataUrl(file);
      setUploadFileUrl(url);
      setUploadIsGif(false);
    } else if (file.type === 'image/gif') {
      const url = await readFileAsDataUrl(file);
      setUploadFileUrl(url);
      setUploadIsGif(true);
    } else {
      const url = await compressImageToBase64(file, 1100, 0.84);
      setUploadFileUrl(url);
      setUploadIsGif(false);
    }
    e.target.value = '';
  };

  const handlePublishUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFileUrl) return;
    const now = new Date().toISOString();
    if (uploadMode === 'post') {
      const post: ProfilePost = {
        id: uid('post'),
        authorId: user.id,
        mediaUrl: uploadFileUrl,
        mediaType: uploadIsGif ? 'gif' : 'image',
        caption: uploadCaption.trim() || 'Shared from local archive',
        tags: ['studio'],
        createdAt: now,
        likedBy: [],
        comments: [],
      };
      updateSocial((s) => ({
        ...s,
        users: {
          ...s.users,
          [user.id]: { ...s.users[user.id], posts: [post, ...s.users[user.id].posts] },
        },
      }));
      showToast('Published new photo post');
    } else if (uploadMode === 'video') {
      const vid: ProfileVideo = {
        id: uid('vid'),
        authorId: user.id,
        title: uploadTitle.trim() || 'Untitled Studio Reel',
        description: uploadCaption.trim(),
        thumbnailUrl: user.posts[0]?.mediaUrl || '/src/assets/images/showcase_desk_atelier_1796248271416.jpg',
        videoUrl: uploadFileUrl,
        duration: '01:00',
        views: 1,
        createdAt: now,
        likedBy: [],
        comments: [],
      };
      updateSocial((s) => ({
        ...s,
        users: {
          ...s.users,
          [user.id]: { ...s.users[user.id], videos: [vid, ...s.users[user.id].videos] },
        },
      }));
      showToast('Published new video to Creator Hub');
    }
    setUploadMode('none');
    setUploadTitle('');
    setUploadCaption('');
    setUploadFileUrl(null);
  };

  const togglePostLike = (postId: string) => {
    updateSocial((s) => {
      const target = s.users[user.id];
      if (!target) return s;
      return {
        ...s,
        users: {
          ...s.users,
          [user.id]: {
            ...target,
            posts: target.posts.map((p) => {
              if (p.id !== postId) return p;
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
    });
  };

  const addItemComment = (kind: 'post' | 'video', itemId: string) => {
    const trimmed = commentInput.trim();
    if (!trimmed) return;
    const comment = {
      id: uid('pc'),
      authorId: social.currentUserId,
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    updateSocial((s) => {
      const target = s.users[user.id];
      if (!target) return s;
      return {
        ...s,
        users: {
          ...s.users,
          [user.id]:
            kind === 'post'
              ? {
                  ...target,
                  posts: target.posts.map((p) =>
                    p.id === itemId ? { ...p, comments: [...p.comments, comment] } : p
                  ),
                }
              : {
                  ...target,
                  videos: target.videos.map((v) =>
                    v.id === itemId ? { ...v, comments: [...v.comments, comment] } : v
                  ),
                },
        },
      };
    });
    setCommentInput('');
  };

  const pinnedPages = user.pinnedPageIds
    .map((pid) => state.pages[pid])
    .filter((p) => p && !p.isTrashed);

  return (
    <div className="flex flex-col h-full bg-white dark:bg-[#17171b] overflow-y-auto">
      {/* Banner Header */}
      <div
        className={`relative shrink-0 ${fullPage ? 'h-44' : 'h-28'}`}
        style={{ background: user.banner }}
      >
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
          {fullPage ? (
            <button
              type="button"
              onClick={closeUserProfile}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-black/45 hover:bg-black/65 text-white text-xs font-medium backdrop-blur-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label={fullPage ? 'Switch to modal view' : 'Expand to full Creator Hub'}
              title={fullPage ? 'Compact modal' : 'Expand to full Creator Hub'}
              onClick={() => openUserProfile(user.id, !fullPage)}
              className="p-1.5 rounded-lg bg-black/45 hover:bg-black/65 text-white backdrop-blur-xs"
            >
              {fullPage ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              aria-label="Close profile"
              onClick={closeUserProfile}
              className="p-1.5 rounded-lg bg-black/45 hover:bg-black/65 text-white backdrop-blur-xs"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Profile Container */}
      <div className={`w-full mx-auto px-6 pb-8 ${fullPage ? 'max-w-4xl' : ''}`}>
        {/* Avatar + Action Buttons */}
        <div className="flex flex-wrap items-end justify-between gap-3 -mt-10 mb-4">
          <div className="rounded-full ring-4 ring-white dark:ring-[#17171b]">
            <UserAvatar user={user} size="xl" />
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-10">
            {!isMe && !user.isBot && (
              <button
                type="button"
                onClick={startDm}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] text-xs font-medium text-neutral-800 dark:text-[#ECECEF] hover:bg-neutral-50 dark:hover:bg-[#232329]"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Direct Message</span>
              </button>
            )}

            {isMe && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setBioDraft(user.bio);
                    setStatusDraft(user.customStatus);
                    setEditingBio(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] text-xs font-medium text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-50 dark:hover:bg-[#232329]"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Profile</span>
                </button>
                <button
                  type="button"
                  onClick={() => setUploadMode('post')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Post Media</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Identity & Bio */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
                <span>{user.displayName}</span>
                {isMe && (
                  <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                    (You)
                  </span>
                )}
              </h1>
              <div className="text-xs text-neutral-500 dark:text-[#9A9AA6]">
                @{user.handle} · {user.customStatus}
              </div>
            </div>

            {/* Active Demo Persona Switcher */}
            {!user.isBot && (
              <div className="flex items-center gap-2 text-xs">
                <UserCheck className="w-3.5 h-3.5 text-neutral-400" />
                <label htmlFor="persona-switch" className="text-neutral-500 dark:text-[#9A9AA6]">
                  Active User:
                </label>
                <select
                  id="persona-switch"
                  value={social.currentUserId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    updateSocial((s) => ({ ...s, currentUserId: nextId }), false);
                    showToast(`Switched active user to ${social.users[nextId]?.displayName}`);
                  }}
                  className="px-2 py-1 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#1e1e23] text-xs font-medium text-neutral-900 dark:text-white"
                >
                  {humanUsers.map((hu) => (
                    <option key={hu.id} value={hu.id}>
                      {hu.displayName} (@{hu.handle})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Status Selector for Active User */}
          {isMe && (
            <div className="flex flex-wrap items-center gap-1.5">
              {STATUS_OPTIONS.map((st) => (
                <button
                  key={st.value}
                  type="button"
                  onClick={() =>
                    updateSocial((s) => ({
                      ...s,
                      users: {
                        ...s.users,
                        [user.id]: { ...s.users[user.id], status: st.value },
                      },
                    }))
                  }
                  className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] border transition-colors ${
                    user.status === st.value
                      ? 'border-neutral-900 dark:border-neutral-200 bg-neutral-100 dark:bg-[#232329] font-medium text-neutral-900 dark:text-white'
                      : 'border-neutral-200 dark:border-[#27272E] text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${st.dot}`} />
                  <span>{st.label}</span>
                </button>
              ))}
            </div>
          )}

          {editingBio ? (
            <div className="p-3 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#1c1c21] space-y-2">
              <input
                type="text"
                value={statusDraft}
                onChange={(e) => setStatusDraft(e.target.value)}
                placeholder="Custom status..."
                className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-xs"
              />
              <textarea
                rows={2}
                value={bioDraft}
                onChange={(e) => setBioDraft(e.target.value)}
                placeholder="Bio..."
                className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-xs"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingBio(false)}
                  className="px-2.5 py-1 text-xs text-neutral-500"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveProfileMeta}
                  className="px-3 py-1 rounded-lg text-xs font-medium text-white"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  Save
                </button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
              {user.bio}
            </p>
          )}

          {/* Server Role Badges */}
          {memberRolesAcrossServers.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {memberRolesAcrossServers.map((mr, i) => (
                <span
                  key={i}
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium text-neutral-700 dark:text-neutral-300 px-2 py-0.5 rounded-md border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#1d1d22]"
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: mr.color }}
                  />
                  <span>{mr.roleName}</span>
                  <span className="text-neutral-400">· {mr.serverName}</span>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Upload New Post / Video Inline Panel */}
        {uploadMode !== 'none' && isMe && (
          <form
            onSubmit={handlePublishUpload}
            className="mt-4 p-4 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#1d1d22] space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setUploadMode('post');
                    setUploadFileUrl(null);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                    uploadMode === 'post'
                      ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900'
                      : 'text-neutral-500'
                  }`}
                >
                  Photo / GIF Post
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUploadMode('video');
                    setUploadFileUrl(null);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                    uploadMode === 'video'
                      ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900'
                      : 'text-neutral-500'
                  }`}
                >
                  Video Reel
                </button>
              </div>
              <button
                type="button"
                aria-label="Close upload form"
                onClick={() => setUploadMode('none')}
                className="p-1 text-neutral-400 hover:text-neutral-800 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {uploadFileUrl ? (
              <div className="rounded-lg overflow-hidden border border-neutral-200 dark:border-[#27272E] max-h-40 flex items-center justify-center bg-black/5">
                {uploadMode === 'video' ? (
                  <video src={uploadFileUrl} controls className="max-h-40" />
                ) : (
                  <img src={uploadFileUrl} alt="Preview" className="max-h-40 object-contain" />
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="w-full py-6 rounded-lg border border-dashed border-neutral-300 dark:border-[#27272E] text-xs text-neutral-500 flex flex-col items-center gap-1 hover:border-[var(--accent)]"
              >
                <Upload className="w-4 h-4" />
                <span>
                  Select local {uploadMode === 'video' ? 'video file' : 'image or GIF'}
                </span>
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept={uploadMode === 'video' ? 'video/*' : 'image/*'}
              className="hidden"
              onChange={handleFileChange}
            />

            {uploadMode === 'video' && (
              <input
                type="text"
                required
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="Video title..."
                className="w-full px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-xs"
              />
            )}
            <input
              type="text"
              value={uploadCaption}
              onChange={(e) => setUploadCaption(e.target.value)}
              placeholder={uploadMode === 'video' ? 'Description...' : 'Write a caption...'}
              className="w-full px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="submit"
                disabled={!uploadFileUrl}
                className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-white disabled:opacity-40"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Publish to Profile
              </button>
            </div>
          </form>
        )}

        {/* Creator Hub Tabs */}
        <div className="mt-6 border-b border-neutral-200 dark:border-[#27272E] flex items-center gap-5">
          {([
            { id: 'posts', label: 'Posts & Images', count: user.posts.length, icon: ImageIcon },
            { id: 'videos', label: 'Videos', count: user.videos.length, icon: Film },
            { id: 'workspaces', label: 'Pinned Workspaces', count: pinnedPages.length, icon: FileText },
          ] as const).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setSelectedPostId(null);
                  setSelectedVideoId(null);
                }}
                className={`pb-2.5 text-xs font-medium flex items-center gap-1.5 border-b-2 transition-colors ${
                  active
                    ? 'border-[var(--accent)] text-neutral-900 dark:text-white'
                    : 'border-transparent text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                <span className="font-mono text-[11px] tabular-nums text-neutral-400">
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Tab 1: Posts & Images (Instagram-style Grid + Inline Lightbox) */}
        {tab === 'posts' && (
          <div className="mt-4 space-y-4">
            {selectedPost && (
              <div className="rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#1c1c21] overflow-hidden grid grid-cols-1 md:grid-cols-2">
                <img
                  src={selectedPost.mediaUrl}
                  alt={selectedPost.caption}
                  referrerPolicy="no-referrer"
                  className="w-full h-64 md:h-full object-cover"
                />
                <div className="p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs leading-relaxed text-neutral-800 dark:text-[#ECECEF]">
                        {selectedPost.caption}
                      </p>
                      <button
                        type="button"
                        aria-label="Close post view"
                        onClick={() => setSelectedPostId(null)}
                        className="p-1 text-neutral-400 hover:text-neutral-800 dark:hover:text-white shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center gap-3 text-xs">
                      <button
                        type="button"
                        onClick={() => togglePostLike(selectedPost.id)}
                        className={`inline-flex items-center gap-1 tabular-nums ${
                          selectedPost.likedBy.includes(social.currentUserId)
                            ? 'text-rose-600 dark:text-rose-400 font-medium'
                            : 'text-neutral-500'
                        }`}
                      >
                        <Heart className="w-3.5 h-3.5 fill-current" />
                        <span>{selectedPost.likedBy.length}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          saveMediaToWorkspace({
                            title: `${user.displayName} Post`,
                            caption: selectedPost.caption,
                            mediaUrl: selectedPost.mediaUrl,
                            mediaType: selectedPost.mediaType,
                            authorName: user.displayName,
                          })
                        }
                        className="inline-flex items-center gap-1 text-neutral-500 hover:text-emerald-600"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" />
                        <span>Save to OS</span>
                      </button>
                    </div>

                    <div className="space-y-1.5 max-h-32 overflow-y-auto pt-2 border-t border-neutral-200 dark:border-[#27272E]">
                      {selectedPost.comments.map((c) => {
                        const ca = social.users[c.authorId];
                        return (
                          <div key={c.id} className="text-xs">
                            <span className="font-semibold text-neutral-900 dark:text-white">
                              {ca?.displayName}:{' '}
                            </span>
                            <span className="text-neutral-600 dark:text-neutral-300">{c.content}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={commentInput}
                      onChange={(e) => setCommentInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addItemComment('post', selectedPost.id);
                        }
                      }}
                      placeholder="Write a comment..."
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => addItemComment('post', selectedPost.id)}
                      className="p-1.5 rounded-lg text-white"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {user.posts.length === 0 ? (
              <p className="py-10 text-center text-xs text-neutral-400">
                No visual posts published yet.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {user.posts.map((post) => (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => setSelectedPostId(post.id)}
                    className="group relative aspect-square rounded-xl overflow-hidden border border-neutral-200 dark:border-[#27272E] bg-neutral-100 dark:bg-[#1C1C20] text-left"
                  >
                    <img
                      src={post.mediaUrl}
                      alt={post.caption}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/75 to-transparent text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-between text-[11px]">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Heart className="w-3 h-3 fill-white" /> {post.likedBy.length}
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <MessageSquare className="w-3 h-3" /> {post.comments.length}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Videos (YouTube-style Grid + Inline Player) */}
        {tab === 'videos' && (
          <div className="mt-4 space-y-4">
            {selectedVideo && (
              <div className="space-y-3">
                <InlineCreatorVideoPlayer
                  video={selectedVideo}
                  onClose={() => setSelectedVideoId(null)}
                />
                <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#1c1c21] space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
                        {selectedVideo.title}
                      </h3>
                      <p className="text-xs text-neutral-600 dark:text-neutral-300 mt-0.5">
                        {selectedVideo.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        saveMediaToWorkspace({
                          title: selectedVideo.title,
                          caption: selectedVideo.description,
                          mediaUrl: selectedVideo.thumbnailUrl,
                          mediaType: 'video',
                          authorName: user.displayName,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-[#27272E] text-xs text-neutral-600 dark:text-neutral-300 shrink-0"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      <span>Save to OS</span>
                    </button>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-neutral-200 dark:border-[#27272E]">
                    {selectedVideo.comments.map((c) => {
                      const ca = social.users[c.authorId];
                      return (
                        <div key={c.id} className="text-xs">
                          <span className="font-semibold text-neutral-900 dark:text-white">
                            {ca?.displayName}:{' '}
                          </span>
                          <span className="text-neutral-600 dark:text-neutral-300">{c.content}</span>
                        </div>
                      );
                    })}
                    <div className="flex items-center gap-1.5 pt-1">
                      <input
                        type="text"
                        value={commentInput}
                        onChange={(e) => setCommentInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addItemComment('video', selectedVideo.id);
                          }
                        }}
                        placeholder="Add a comment on this video..."
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => addItemComment('video', selectedVideo.id)}
                        className="p-1.5 rounded-lg text-white"
                        style={{ backgroundColor: 'var(--accent)' }}
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {user.videos.length === 0 ? (
              <p className="py-10 text-center text-xs text-neutral-400">
                No videos published yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {user.videos.map((vid) => (
                  <button
                    key={vid.id}
                    type="button"
                    onClick={() => setSelectedVideoId(vid.id)}
                    className="group rounded-xl overflow-hidden border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1b1b20] text-left hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors"
                  >
                    <div className="relative aspect-video w-full overflow-hidden bg-neutral-900">
                      <img
                        src={vid.thumbnailUrl}
                        alt={vid.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                        <div className="w-10 h-10 rounded-full bg-black/75 text-white flex items-center justify-center">
                          <Play className="w-4 h-4 fill-white ml-0.5" />
                        </div>
                      </div>
                      <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-white font-mono text-[11px] tabular-nums">
                        {vid.duration}
                      </span>
                    </div>
                    <div className="p-3">
                      <div className="text-sm font-semibold text-neutral-900 dark:text-white line-clamp-1">
                        {vid.title}
                      </div>
                      <div className="text-[11px] text-neutral-400 mt-1 tabular-nums">
                        {vid.views.toLocaleString()} views · {vid.likedBy.length} likes
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Pinned Workspaces */}
        {tab === 'workspaces' && (
          <div className="mt-4 space-y-2.5">
            {pinnedPages.length === 0 ? (
              <p className="py-10 text-center text-xs text-neutral-400">
                No pinned Folio OS workspaces yet.
              </p>
            ) : (
              pinnedPages.map((pg) => (
                <button
                  key={pg.id}
                  type="button"
                  onClick={() => {
                    closeUserProfile();
                    navigateToPage(pg.id);
                  }}
                  className="w-full flex items-center justify-between gap-3 p-3.5 rounded-xl border border-neutral-200 dark:border-[#27272E] hover:border-[var(--accent)] bg-white dark:bg-[#1b1b20] text-left transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-xl shrink-0">{pg.icon || '📄'}</span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-neutral-900 dark:text-white truncate">
                        {pg.title}
                      </div>
                      <div className="text-xs text-neutral-400">
                        {pg.spaceId
                          ? `Server Workspace · ${social.servers[pg.spaceId]?.name || 'Space'}`
                          : 'Private Folio OS Page'}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-medium text-[var(--accent)] shrink-0">
                    Open →
                  </span>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export const UserProfileModal: React.FC = () => {
  const { state, closeUserProfile } = useWorkspace();
  const social = state.social;
  if (!social || !social.activeProfileUserId || social.profileFullPage) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={closeUserProfile}
    >
      <div
        role="dialog"
        aria-label="User Profile"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88vh] rounded-2xl bg-white dark:bg-[#17171b] border border-neutral-200 dark:border-[#27272E] shadow-2xl overflow-hidden flex flex-col"
      >
        <UserProfileContent userId={social.activeProfileUserId} fullPage={false} />
      </div>
    </div>
  );
};
