import React, { useRef, useState } from 'react';
import {
  Heart,
  Image as ImageIcon,
  Megaphone,
  Send,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../store/WorkspaceContext';
import { compressImageToBase64, uid } from '../../utils/id';
import { FluentEmoji } from '../FluentEmoji';
import { FluentEmojiPicker } from '../FluentEmojiPicker';
import { UserAvatar } from './UserAvatar';

function formatRelative(iso: string): string {
  const diff = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (diff < 60) return `${diff}m ago`;
  const hrs = Math.round(diff / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}

export const StatusesView: React.FC = () => {
  const {
    state,
    updateSocial,
    openUserProfile,
    openServerProfile,
    showToast,
  } = useWorkspace();

  const social = state.social;
  const [emoji, setEmoji] = useState('✨');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [text, setText] = useState('');
  const [activityTag, setActivityTag] = useState('');
  const [mediaUrl, setMediaUrl] = useState<string>('');
  const [mediaType, setMediaType] = useState<'image' | 'gif'>('image');
  const [postAsKey, setPostAsKey] = useState<string>('user'); // 'user' or serverId
  const [filterScope, setFilterScope] = useState<'all' | 'friends' | 'servers'>('all');
  const fileRef = useRef<HTMLInputElement>(null);

  if (!social) return null;

  const currentUser = social.users[social.currentUserId];
  const publicServers = social.serverOrder
    .map((id) => social.servers[id])
    .filter((srv) => srv && srv.isPublicAccount !== false);

  const statuses = (social.statuses || []).filter((st) => {
    if (filterScope === 'friends') return st.authorType === 'user';
    if (filterScope === 'servers') return st.authorType === 'server';
    return true;
  });

  const handleUploadMedia = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type === 'image/gif') {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setMediaUrl(reader.result);
          setMediaType('gif');
        }
      };
      reader.readAsDataURL(file);
    } else {
      const dataUrl = await compressImageToBase64(file, 960, 0.85);
      setMediaUrl(dataUrl);
      setMediaType('image');
    }
    e.target.value = '';
  };

  const handlePostStatus = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;

    const isServerPost = postAsKey !== 'user' && Boolean(social.servers[postAsKey]);
    const authorType: 'user' | 'server' = isServerPost ? 'server' : 'user';
    const authorId = isServerPost ? postAsKey : social.currentUserId;

    updateSocial((s) => {
      const nextStatus = {
        id: uid('st'),
        authorType,
        authorId,
        emoji: emoji || '✨',
        text: trimmed,
        activityTag: activityTag.trim() || undefined,
        mediaUrl: mediaUrl || undefined,
        mediaType: mediaUrl ? mediaType : undefined,
        createdAt: new Date().toISOString(),
        likedBy: [],
      };

      const nextUsers =
        authorType === 'user' && s.users[s.currentUserId]
          ? {
              ...s.users,
              [s.currentUserId]: {
                ...s.users[s.currentUserId],
                customStatus: activityTag.trim() || trimmed.slice(0, 48),
              },
            }
          : s.users;

      return {
        ...s,
        users: nextUsers,
        statuses: [nextStatus, ...(s.statuses || [])],
      };
    });

    setText('');
    setActivityTag('');
    setMediaUrl('');
    showToast(
      isServerPost
        ? `Posted server status as ${social.servers[postAsKey].name}`
        : 'Updated your live status'
    );
  };

  const toggleLike = (statusId: string) => {
    updateSocial((s) => ({
      ...s,
      statuses: (s.statuses || []).map((st) => {
        if (st.id !== statusId) return st;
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

  return (
    <div className="h-full overflow-y-auto bg-white dark:bg-[#111113]">
      <div className="max-w-3xl mx-auto px-6 py-6 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 dark:border-[#27272E] pb-4">
          <div>
            <h1 className="text-lg font-semibold text-neutral-900 dark:text-[#ECECEF] flex items-center gap-2">
              <FluentEmoji emoji="✨" size={20} />
              <span>Live Statuses</span>
            </h1>
            <p className="text-xs text-neutral-500 dark:text-[#9A9AA6] mt-0.5">
              Real-time check-ins, reading tags, and dispatches from friends and followed servers.
            </p>
          </div>

          <div className="inline-flex rounded-lg border border-neutral-200 dark:border-[#27272E] p-0.5 bg-neutral-50 dark:bg-[#151518]">
            {([
              { id: 'all', label: 'All' },
              { id: 'friends', label: 'People' },
              { id: 'servers', label: 'Servers' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterScope(tab.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  filterScope === tab.id
                    ? 'bg-white dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF] shadow-2xs'
                    : 'text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Horizontal Active Pulse Strip */}
        <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
          {Object.values(social.users)
            .filter((u) => !u.isBot)
            .map((user) => (
              <button
                key={user.id}
                type="button"
                onClick={() => openUserProfile(user.id, false)}
                className="shrink-0 flex items-center gap-2 px-3 py-2 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#151518] hover:border-neutral-300 dark:hover:border-[#3A3A46] transition-colors"
              >
                <UserAvatar user={user} size="sm" showStatus />
                <div className="text-left min-w-0 max-w-[130px]">
                  <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                    {user.displayName}
                  </div>
                  <div className="text-[11px] text-neutral-400 dark:text-[#9A9AA6] truncate">
                    {user.customStatus || 'Online'}
                  </div>
                </div>
              </button>
            ))}

          {publicServers.map((srv) => (
            <button
              key={srv.id}
              type="button"
              onClick={() => openServerProfile(srv.id)}
              className="shrink-0 flex items-center gap-2 px-3 py-2 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#151518] hover:border-neutral-300 dark:hover:border-[#3A3A46] transition-colors"
            >
              <span
                className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: srv.accentColor }}
              >
                <FluentEmoji emoji={srv.icon} size={16} />
              </span>
              <div className="text-left min-w-0 max-w-[135px]">
                <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                  {srv.name}
                </div>
                <div className="text-[10px] font-mono text-blue-600 dark:text-blue-400 truncate">
                  @{srv.handle || srv.shortCode.toLowerCase()}
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Quick "Set My Status" Composer */}
        <form
          onSubmit={handlePostStatus}
          className="rounded-2xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#151518] p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-xs font-semibold text-neutral-800 dark:text-[#ECECEF]">
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Set My Status</span>
            </div>

            {/* Post As User or Server */}
            {publicServers.length > 0 && (
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-neutral-400 dark:text-[#9A9AA6]">Post as:</span>
                <select
                  aria-label="Post status as account"
                  value={postAsKey}
                  onChange={(e) => setPostAsKey(e.target.value)}
                  className="px-2 py-1 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-xs text-neutral-800 dark:text-[#ECECEF]"
                >
                  <option value="user">{currentUser?.displayName || 'Me'} (Personal)</option>
                  {publicServers.map((srv) => (
                    <option key={srv.id} value={srv.id}>
                      {srv.name} (Server Account)
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex items-start gap-2.5">
            <div className="relative">
              <button
                type="button"
                aria-label="Pick status mood emoji"
                onClick={() => setPickerOpen((v) => !v)}
                className="w-10 h-10 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] hover:bg-neutral-100 dark:hover:bg-[#232329] flex items-center justify-center shrink-0"
              >
                <FluentEmoji emoji={emoji} size={22} />
              </button>
              {pickerOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setPickerOpen(false)} />
                  <div className="absolute left-0 top-full mt-2 z-40">
                    <FluentEmojiPicker
                      onSelect={(em) => {
                        setEmoji(em);
                        setPickerOpen(false);
                      }}
                    />
                  </div>
                </>
              )}
            </div>

            <div className="flex-1 space-y-2">
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Share a live check-in, thought, or progress update..."
                className="w-full px-3.5 py-2 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-sm text-neutral-900 dark:text-[#ECECEF] placeholder:text-neutral-400 dark:placeholder:text-[#666672] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
              />

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[180px]">
                  <Tag className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={activityTag}
                    onChange={(e) => setActivityTag(e.target.value)}
                    placeholder="Currently reading / working on..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-xs text-neutral-800 dark:text-[#ECECEF] placeholder:text-neutral-400 dark:placeholder:text-[#666672] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                  />
                </div>

                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleUploadMedia}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-xs text-neutral-600 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF]"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Photo / GIF</span>
                </button>

                <button
                  type="submit"
                  disabled={!text.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-medium text-white disabled:opacity-40"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Post Status</span>
                </button>
              </div>

              {mediaUrl && (
                <div className="relative inline-block mt-1">
                  <img
                    src={mediaUrl}
                    alt="Status attachment"
                    className="max-h-36 rounded-lg border border-neutral-200 dark:border-[#27272E]"
                  />
                  <button
                    type="button"
                    onClick={() => setMediaUrl('')}
                    className="absolute top-1.5 right-1.5 p-1 rounded-full bg-black/70 text-white"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </form>

        {/* Vertical Stream of Status Updates */}
        <div className="space-y-3">
          {statuses.map((st) => {
            const isServer = st.authorType === 'server';
            const server = isServer ? social.servers[st.authorId] : null;
            const user = !isServer ? social.users[st.authorId] : null;
            const liked = st.likedBy.includes(social.currentUserId);

            return (
              <article
                key={st.id}
                className="rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      isServer && server
                        ? openServerProfile(server.id)
                        : user && openUserProfile(user.id, false)
                    }
                    className="flex items-center gap-2.5 text-left min-w-0 hover:opacity-85"
                  >
                    {isServer && server ? (
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                        style={{ backgroundColor: server.accentColor }}
                      >
                        <FluentEmoji emoji={server.icon} size={20} />
                      </div>
                    ) : (
                      <UserAvatar user={user || undefined} size="sm" showStatus />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                          {isServer ? server?.name : user?.displayName}
                        </span>
                        {isServer && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-mono uppercase tracking-wider bg-blue-500/15 text-blue-600 dark:text-blue-400 font-semibold">
                            <Megaphone className="w-2.5 h-2.5" /> Server
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-neutral-400 dark:text-[#9A9AA6]">
                        @{isServer ? server?.handle || server?.shortCode.toLowerCase() : user?.handle} ·{' '}
                        {formatRelative(st.createdAt)}
                      </div>
                    </div>
                  </button>

                  <div className="w-8 h-8 rounded-lg bg-neutral-100 dark:bg-[#1C1C20] border border-neutral-200/80 dark:border-[#27272E] flex items-center justify-center shrink-0">
                    <FluentEmoji emoji={st.emoji} size={20} />
                  </div>
                </div>

                <p className="text-sm text-neutral-800 dark:text-[#ECECEF] leading-relaxed">
                  {st.text}
                </p>

                {st.mediaUrl && (
                  <img
                    src={st.mediaUrl}
                    alt="Status visual"
                    referrerPolicy="no-referrer"
                    className="max-h-72 w-full object-cover rounded-xl border border-neutral-200 dark:border-[#27272E]"
                  />
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  {st.activityTag ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-100 dark:bg-[#1C1C20] border border-neutral-200/80 dark:border-[#27272E] text-[11px] font-medium text-neutral-600 dark:text-[#9A9AA6]">
                      <Tag className="w-3 h-3 text-[var(--accent)]" />
                      <span>{st.activityTag}</span>
                    </span>
                  ) : (
                    <span />
                  )}

                  <button
                    type="button"
                    onClick={() => toggleLike(st.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs transition-colors tabular-nums ${
                      liked
                        ? 'text-rose-600 dark:text-rose-400 bg-rose-500/10 font-medium'
                        : 'text-neutral-500 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
                    <span>{st.likedBy.length}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
};
