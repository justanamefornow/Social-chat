import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  Clock,
  Edit3,
  MessageSquare,
  RotateCcw,
  Smile,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { UserStatus } from '../../types/workspace';
import { useWorkspace } from '../../store/WorkspaceContext';
import { deleteStatusHistoryEntry, recordUserStatus } from '../../engine/socialActions';
import { UserAvatar } from './UserAvatar';
import { FluentEmoji } from '../FluentEmoji';
import { FluentEmojiPicker } from '../FluentEmojiPicker';

const QUICK_STATUS_EMOJIS = ['✨', '🚀', '📚', '🧠', '🎧', '☕', '🎨', '🏛️'];

const AVAILABILITY_OPTIONS: { id: UserStatus; label: string; dot: string }[] = [
  { id: 'online', label: 'Online', dot: 'bg-emerald-500' },
  { id: 'idle', label: 'Idle', dot: 'bg-amber-400' },
  { id: 'dnd', label: 'Focus', dot: 'bg-rose-500' },
  { id: 'offline', label: 'Invisible', dot: 'bg-neutral-400' },
];

function formatRelativeStamp(iso: string): string {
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

type ActivePopover = 'none' | 'status' | 'followers' | 'following';

export const ChatProfileStatusBar: React.FC = () => {
  const {
    state,
    updateSocial,
    openUserProfile,
    enterDmSpace,
    showToast,
  } = useWorkspace();
  const social = state.social;
  const currentUser = social ? social.users[social.currentUserId] : null;

  const startDirectMessage = (targetUserId: string) => {
    if (!social) return;
    const existing = Object.values(social.dms).find(
      (dm) =>
        dm.kind === 'dm' &&
        dm.participantIds.includes(social.currentUserId) &&
        dm.participantIds.includes(targetUserId)
    );
    if (existing) {
      enterDmSpace(existing.id);
      return;
    }
    const newId = `dm_${Date.now().toString(36)}_${targetUserId}`;
    updateSocial((s) => ({
      ...s,
      activeSpace: 'dm',
      dmSubView: 'chat',
      activeDmId: newId,
      dms: {
        ...s.dms,
        [newId]: {
          id: newId,
          kind: 'dm',
          participantIds: [s.currentUserId, targetUserId],
          unreadCount: 0,
          lastActivityAt: new Date().toISOString(),
        },
      },
      messages: {
        ...s.messages,
        [newId]: [],
      },
    }));
  };

  const toggleFollowServer = (serverId: string) => {
    updateSocial((s) => {
      const srv = s.servers[serverId];
      if (!srv) return s;
      const followers = srv.followerIds || [];
      const exists = followers.includes(s.currentUserId);
      return {
        ...s,
        servers: {
          ...s.servers,
          [serverId]: {
            ...srv,
            followerIds: exists
              ? followers.filter((id) => id !== s.currentUserId)
              : [...followers, s.currentUserId],
          },
        },
      };
    });
  };

  const [activePopover, setActivePopover] = useState<ActivePopover>('none');
  const [draftStatus, setDraftStatus] = useState('');
  const [draftBio, setDraftBio] = useState('');
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);

  const nonBotPeers = useMemo(() => {
    if (!social || !currentUser) return [];
    return Object.values(social.users).filter(
      (u) => u.id !== currentUser.id && !u.isBot
    );
  }, [social, currentUser]);

  if (!social || !currentUser) return null;

  const followerIds =
    currentUser.followerIds && currentUser.followerIds.length > 0
      ? currentUser.followerIds
      : currentUser.friendIds.length > 0
      ? currentUser.friendIds
      : nonBotPeers.map((u) => u.id);

  const followingUserIds =
    currentUser.followingIds !== undefined
      ? currentUser.followingIds
      : currentUser.friendIds;

  const followedServers = Object.values(social.servers).filter((srv) =>
    (srv.followerIds || []).includes(currentUser.id)
  );

  const followersList = followerIds
    .map((id) => social.users[id])
    .filter((u): u is NonNullable<typeof u> => Boolean(u));

  const followingUsersList = followingUserIds
    .map((id) => social.users[id])
    .filter((u): u is NonNullable<typeof u> => Boolean(u));

  const totalFollowers = followersList.length;
  const totalFollowing = followingUsersList.length + followedServers.length;

  const toggleStatusDrawer = () => {
    setDraftStatus(currentUser.customStatus || '');
    setDraftBio(currentUser.bio || '');
    setEmojiPickerOpen(false);
    setActivePopover((prev) => (prev === 'status' ? 'none' : 'status'));
  };

  const toggleFollowUser = (targetUserId: string) => {
    updateSocial((s) => {
      const me = s.users[s.currentUserId];
      if (!me) return s;
      const baseFollowing =
        me.followingIds !== undefined ? me.followingIds : me.friendIds;
      const exists = baseFollowing.includes(targetUserId);
      const nextFollowing = exists
        ? baseFollowing.filter((id) => id !== targetUserId)
        : [...baseFollowing, targetUserId];
      return {
        ...s,
        users: {
          ...s.users,
          [s.currentUserId]: {
            ...me,
            followingIds: nextFollowing,
          },
        },
      };
    });
  };

  const saveStatusAndBio = (e: React.FormEvent) => {
    e.preventDefault();
    updateSocial((s) => {
      const u = s.users[s.currentUserId];
      if (!u) return s;
      const updated = recordUserStatus(u, draftStatus);
      return {
        ...s,
        users: {
          ...s.users,
          [s.currentUserId]: {
            ...updated,
            bio: draftBio.trim(),
          },
        },
      };
    });
    setActivePopover('none');
    showToast('Updated status & bio');
  };

  const setPresence = (status: UserStatus) => {
    updateSocial((s) => {
      const u = s.users[s.currentUserId];
      if (!u) return s;
      return {
        ...s,
        users: {
          ...s.users,
          [s.currentUserId]: { ...u, status },
        },
      };
    }, false);
  };

  const reactivateStatus = (text: string) => {
    setDraftStatus(text);
    updateSocial((s) => {
      const u = s.users[s.currentUserId];
      if (!u) return s;
      return {
        ...s,
        users: {
          ...s.users,
          [s.currentUserId]: recordUserStatus(u, text),
        },
      };
    });
    showToast('Status re-activated');
  };

  const removeHistoryEntry = (entryId: string) => {
    updateSocial((s) => {
      const u = s.users[s.currentUserId];
      if (!u) return s;
      return {
        ...s,
        users: {
          ...s.users,
          [s.currentUserId]: deleteStatusHistoryEntry(u, entryId),
        },
      };
    });
  };

  const history = currentUser.statusHistory || [];
  const activePresence =
    AVAILABILITY_OPTIONS.find((opt) => opt.id === currentUser.status) || AVAILABILITY_OPTIONS[0];

  // Split leading emoji from customStatus so it renders as a crisp 3D Fluent Emoji
  const statusText = currentUser.customStatus || '';
  const leadingEmojiMatch = statusText.match(/^(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)\s*(.*)$/u);
  const statusEmoji = leadingEmojiMatch ? leadingEmojiMatch[1] : null;
  const statusRest = leadingEmojiMatch ? leadingEmojiMatch[2] : statusText;

  return (
    <header
      data-testid="fullwidth-chat-profile-bar"
      aria-label="Personal BBM profile header"
      className="relative w-full shrink-0 border-b border-neutral-200 dark:border-[#27272E] bg-[#F6F6F4] dark:bg-[#151518] z-40 pt-[env(safe-area-inset-top)]"
    >
      <div className="flex items-center justify-between gap-2.5 sm:gap-4 px-3 sm:px-5 py-1.5 sm:py-2">
        {/* Left: BBM Identity — Avatar with Status Dot, Name, Handle & Editable Status/Bio */}
        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => openUserProfile(currentUser.id, false)}
            title="Open your profile"
            className="rounded-full shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <UserAvatar user={currentUser} size="md" showStatus />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => openUserProfile(currentUser.id, false)}
                className="text-[14px] font-semibold text-neutral-900 dark:text-[#ECECEF] hover:underline truncate"
              >
                {currentUser.displayName}
              </button>
              <span className="text-[11px] font-mono text-neutral-400 dark:text-[#666672] shrink-0">
                @{currentUser.handle}
              </span>
              <span className="hidden xl:inline-flex items-center gap-1.5 text-[11px] text-neutral-500 dark:text-[#9A9AA6] shrink-0">
                <span className={`w-1.5 h-1.5 rounded-full ${activePresence.dot}`} />
                <span>{activePresence.label}</span>
              </span>
            </div>

            <button
              type="button"
              onClick={toggleStatusDrawer}
              title="Click to edit your BBM status & bio"
              className="mt-0.5 flex items-center gap-1.5 max-w-full text-left group"
            >
              {statusEmoji && <FluentEmoji emoji={statusEmoji} size={15} className="shrink-0" />}
              <span className="text-xs text-neutral-700 dark:text-[#ECECEF]/90 group-hover:text-[var(--accent)] truncate transition-colors">
                {statusRest || (statusEmoji ? '' : 'Set a status message…')}
              </span>
              {currentUser.bio && (
                <>
                  <span className="text-neutral-300 dark:text-[#27272E] hidden lg:inline shrink-0" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-xs text-neutral-500 dark:text-[#9A9AA6] truncate hidden lg:inline max-w-[320px]">
                    {currentUser.bio}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right: Clickable Followers / Following Counters + Status & History Action */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:flex items-center rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] divide-x divide-neutral-200 dark:divide-[#27272E] overflow-hidden">
            <button
              type="button"
              data-testid="bbm-followers-btn"
              aria-expanded={activePopover === 'followers'}
              onClick={() =>
                setActivePopover((prev) => (prev === 'followers' ? 'none' : 'followers'))
              }
              className={`px-2.5 py-1.5 text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                activePopover === 'followers'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]'
              }`}
            >
              <span className="font-mono font-semibold tabular-nums">{totalFollowers}</span>
              <span className="text-neutral-500 dark:text-[#9A9AA6]">Followers</span>
            </button>
            <button
              type="button"
              data-testid="bbm-following-btn"
              aria-expanded={activePopover === 'following'}
              onClick={() =>
                setActivePopover((prev) => (prev === 'following' ? 'none' : 'following'))
              }
              className={`px-2.5 py-1.5 text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                activePopover === 'following'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]'
              }`}
            >
              <span className="font-mono font-semibold tabular-nums">{totalFollowing}</span>
              <span className="text-neutral-500 dark:text-[#9A9AA6]">Following</span>
            </button>
          </div>

          <button
            type="button"
            data-testid="bbm-status-history-btn"
            aria-expanded={activePopover === 'status'}
            aria-label="Edit your profile status and history"
            onClick={toggleStatusDrawer}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
              activePopover === 'status'
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-neutral-900 dark:text-[#ECECEF]'
                : 'border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-700 dark:text-[#ECECEF] hover:border-[var(--accent)]'
            }`}
          >
            <Edit3 className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span className="sm:hidden">Status</span>
            <span className="hidden sm:inline">Status &amp; History</span>
            {history.length > 0 && (
              <span className="text-[10px] font-mono tabular-nums text-neutral-400 dark:text-[#666672]">
                {history.length}
              </span>
            )}
            <ChevronDown
              className={`w-3.5 h-3.5 text-neutral-400 transition-transform ${
                activePopover === 'status' ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {/* Followers / Following Inline Popover */}
      {(activePopover === 'followers' || activePopover === 'following') && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setActivePopover('none')} />
          <div
            role="dialog"
            aria-label={activePopover === 'followers' ? 'Followers list' : 'Following list'}
            data-testid="bbm-follow-popover"
            className="absolute right-5 top-full mt-1.5 z-50 w-[360px] max-w-[calc(100vw-2rem)] rounded-2xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[var(--accent)]" />
                <span className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF]">
                  {activePopover === 'followers'
                    ? `Followers (${totalFollowers})`
                    : `Following (${totalFollowing})`}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setActivePopover(activePopover === 'followers' ? 'following' : 'followers')
                  }
                  className="px-2 py-0.5 rounded text-[11px] font-medium text-neutral-500 hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
                >
                  Switch to {activePopover === 'followers' ? 'Following' : 'Followers'}
                </button>
                <button
                  type="button"
                  aria-label="Close list"
                  onClick={() => setActivePopover('none')}
                  className="p-1 rounded-md text-neutral-400 hover:text-neutral-800 dark:hover:text-[#ECECEF]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="max-h-64 overflow-y-auto space-y-1.5 pr-0.5">
              {activePopover === 'followers' ? (
                followersList.length === 0 ? (
                  <p className="text-xs text-neutral-400 py-4 text-center">No followers yet.</p>
                ) : (
                  followersList.map((u) => {
                    const isFollowingBack = followingUserIds.includes(u.id);
                    return (
                      <div
                        key={u.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-neutral-50 dark:bg-[#151518] border border-neutral-200/70 dark:border-[#27272E]"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setActivePopover('none');
                            openUserProfile(u.id, false);
                          }}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                        >
                          <UserAvatar user={u} size="sm" showStatus />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                              {u.displayName}
                            </div>
                            <div className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] truncate">
                              {u.customStatus || `@${u.handle}`}
                            </div>
                          </div>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setActivePopover('none');
                              startDirectMessage(u.id);
                            }}
                            title={`Message ${u.displayName}`}
                            className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:bg-neutral-200/70 dark:hover:bg-[#232329]"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleFollowUser(u.id)}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                              isFollowingBack
                                ? 'border-neutral-200 dark:border-[#27272E] text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-200/60 dark:hover:bg-[#232329]'
                                : 'border-transparent bg-[var(--accent)] text-white hover:opacity-90'
                            }`}
                          >
                            {isFollowingBack ? (
                              <>
                                <UserCheck className="w-3 h-3" />
                                <span>Following</span>
                              </>
                            ) : (
                              <>
                                <UserPlus className="w-3 h-3" />
                                <span>Follow</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )
              ) : (
                <>
                  {followingUsersList.map((u) => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-neutral-50 dark:bg-[#151518] border border-neutral-200/70 dark:border-[#27272E]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActivePopover('none');
                          openUserProfile(u.id, false);
                        }}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                      >
                        <UserAvatar user={u} size="sm" showStatus />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                            {u.displayName}
                          </div>
                          <div className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] truncate">
                            {u.customStatus || `@${u.handle}`}
                          </div>
                        </div>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setActivePopover('none');
                            startDirectMessage(u.id);
                          }}
                          title={`Message ${u.displayName}`}
                          className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:bg-neutral-200/70 dark:hover:bg-[#232329]"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFollowUser(u.id)}
                          className="px-2 py-1 rounded-lg text-[11px] font-medium border border-neutral-200 dark:border-[#27272E] text-neutral-600 dark:text-[#9A9AA6] hover:text-rose-500 hover:border-rose-400/50"
                        >
                          Unfollow
                        </button>
                      </div>
                    </div>
                  ))}
                  {followedServers.map((srv) => (
                    <div
                      key={srv.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-neutral-50 dark:bg-[#151518] border border-neutral-200/70 dark:border-[#27272E]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div
                          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                          style={{ backgroundColor: srv.accentColor }}
                        >
                          <FluentEmoji emoji={srv.icon || srv.shortCode} size={18} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                            {srv.name}
                          </div>
                          <div className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] truncate">
                            Official Server · @{srv.handle || srv.shortCode.toLowerCase()}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleFollowServer(srv.id)}
                        className="px-2 py-1 rounded-lg text-[11px] font-medium border border-neutral-200 dark:border-[#27272E] text-neutral-600 dark:text-[#9A9AA6] hover:text-rose-500"
                      >
                        Unfollow
                      </button>
                    </div>
                  ))}
                  {totalFollowing === 0 && (
                    <p className="text-xs text-neutral-400 py-4 text-center">
                      Not following anyone yet.
                    </p>
                  )}
                </>
              )}
            </div>
          </div>
        </>
      )}

      {/* Status & Bio Popover Drawer with Timestamped Status History */}
      {activePopover === 'status' && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setActivePopover('none')} />
          <div
            role="dialog"
            aria-label="Status and Bio Drawer"
            className="absolute right-5 top-full mt-1.5 z-50 w-[420px] max-w-[calc(100vw-2rem)] rounded-2xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl p-4 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserAvatar user={currentUser} size="xs" showStatus />
                <span className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF]">
                  Status &amp; Bio
                </span>
              </div>
              <button
                type="button"
                aria-label="Close status drawer"
                onClick={() => setActivePopover('none')}
                className="p-1 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Presence Selector */}
            <div className="grid grid-cols-4 gap-1.5">
              {AVAILABILITY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPresence(opt.id)}
                  className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg border text-[11px] font-medium transition-colors ${
                    currentUser.status === opt.id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-neutral-900 dark:text-white'
                      : 'border-neutral-200 dark:border-[#27272E] text-neutral-500 dark:text-[#9A9AA6] hover:bg-neutral-50 dark:hover:bg-[#232329]'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${opt.dot}`} />
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>

            {/* Unified Status & Bio Form */}
            <form onSubmit={saveStatusAndBio} className="space-y-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="chat-status-input"
                    className="text-[11px] font-medium text-neutral-500 dark:text-[#9A9AA6]"
                  >
                    Current Status
                  </label>
                  <button
                    type="button"
                    onClick={() => setEmojiPickerOpen((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent)] hover:underline"
                  >
                    <Smile className="w-3 h-3" />
                    <span>3D Emoji</span>
                  </button>
                </div>

                <input
                  id="chat-status-input"
                  type="text"
                  value={draftStatus}
                  onChange={(e) => setDraftStatus(e.target.value)}
                  placeholder="What are you working on or thinking about?"
                  className="w-full px-3 py-2 rounded-lg bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-xs text-neutral-900 dark:text-[#ECECEF] outline-none focus:border-[var(--accent)]"
                />

                {/* Quick Animated Fluent Emoji Stamping Row */}
                <div className="flex items-center gap-1 mt-1.5 overflow-x-auto pb-0.5">
                  {QUICK_STATUS_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      title={`Prefix with ${em}`}
                      onClick={() =>
                        setDraftStatus(
                          (prev) =>
                            `${em} ${prev.replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/u, '')}`
                        )
                      }
                      className="p-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-[#232329] shrink-0"
                    >
                      <FluentEmoji emoji={em} size={16} />
                    </button>
                  ))}
                </div>

                {emojiPickerOpen && (
                  <div className="mt-2 rounded-lg border border-neutral-200 dark:border-[#27272E] overflow-hidden">
                    <FluentEmojiPicker
                      compact
                      onSelect={(em) => {
                        setDraftStatus((prev) => (prev ? `${prev} ${em}` : `${em} `));
                        setEmojiPickerOpen(false);
                      }}
                    />
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="chat-bio-input"
                  className="block text-[11px] font-medium text-neutral-500 dark:text-[#9A9AA6] mb-1"
                >
                  Short Bio
                </label>
                <textarea
                  id="chat-bio-input"
                  rows={2}
                  value={draftBio}
                  onChange={(e) => setDraftBio(e.target.value)}
                  placeholder="A calm one-line bio shown on your profile…"
                  className="w-full px-3 py-2 rounded-lg bg-neutral-50 dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-xs text-neutral-900 dark:text-[#ECECEF] outline-none focus:border-[var(--accent)] resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                {draftStatus && (
                  <button
                    type="button"
                    onClick={() => setDraftStatus('')}
                    className="px-2.5 py-1.5 rounded-lg text-xs text-neutral-500 hover:bg-neutral-100 dark:hover:bg-[#232329]"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium text-white shadow-xs hover:opacity-95"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Save Status</span>
                </button>
              </div>
            </form>

            {/* Timestamped Status History Log */}
            <div className="pt-3 border-t border-neutral-200/80 dark:border-[#27272E] space-y-2">
              <div className="flex items-center justify-between text-[11px] font-medium text-neutral-400 dark:text-[#666672]">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3 h-3" />
                  <span>Status History</span>
                </span>
                <span className="font-mono tabular-nums text-[10px]">{history.length}</span>
              </div>

              {history.length === 0 ? (
                <div className="text-[11px] text-neutral-400 dark:text-[#666672] py-1">
                  Saved statuses will appear here for one-click reuse.
                </div>
              ) : (
                <div className="max-h-40 overflow-y-auto space-y-1.5 pr-0.5">
                  {history.map((entry) => {
                    const isCurrent = entry.text === currentUser.customStatus;
                    return (
                      <div
                        key={entry.id}
                        className="group flex items-start justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-neutral-50 dark:bg-[#151518] border border-neutral-200/70 dark:border-[#27272E]/80"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs text-neutral-800 dark:text-[#ECECEF] leading-snug break-words">
                            {entry.text}
                          </div>
                          <div className="text-[10px] font-mono tabular-nums text-neutral-400 dark:text-[#666672] mt-0.5">
                            {isCurrent ? 'Active · ' : ''}
                            {formatRelativeStamp(entry.createdAt)}
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          {!isCurrent && (
                            <button
                              type="button"
                              aria-label={`Re-activate status: ${entry.text}`}
                              title="Re-activate status"
                              onClick={() => reactivateStatus(entry.text)}
                              className="p-1 rounded text-neutral-400 hover:text-[var(--accent)] hover:bg-neutral-200/70 dark:hover:bg-[#232329]"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            aria-label={`Delete status history entry: ${entry.text}`}
                            title="Delete from history"
                            onClick={() => removeHistoryEntry(entry.id)}
                            className="p-1 rounded text-neutral-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </header>
  );
};
