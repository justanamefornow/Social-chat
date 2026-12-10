import React, { useEffect } from 'react';
import { ArrowUpRight, Check, Globe, Megaphone, Users, X } from 'lucide-react';
import { useWorkspace } from '../../store/WorkspaceContext';
import { FluentEmoji } from '../FluentEmoji';

export const ServerProfileModal: React.FC = () => {
  const {
    state,
    updateSocial,
    closeServerProfile,
    enterServerChannel,
    enterServerWebsite,
    showToast,
  } = useWorkspace();

  const social = state.social;
  const serverId = social?.activeServerProfileId;
  const server = serverId && social ? social.servers[serverId] : null;

  useEffect(() => {
    if (!server) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeServerProfile();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [server, closeServerProfile]);

  if (!social || !server) return null;

  const followers = server.followerIds || [];
  const isFollowing = followers.includes(social.currentUserId);
  const memberCount = Object.keys(server.memberRoles || {}).length;
  const serverPosts = (social.feedPosts || []).filter(
    (p) => p.authorType === 'server' && p.authorId === server.id
  );
  const serverStatuses = (social.statuses || []).filter(
    (st) => st.authorType === 'server' && st.authorId === server.id
  );

  const toggleFollow = () => {
    updateSocial((s) => {
      const target = s.servers[server.id];
      if (!target) return s;
      const list = target.followerIds || [];
      const next = list.includes(s.currentUserId)
        ? list.filter((id) => id !== s.currentUserId)
        : [...list, s.currentUserId];
      return {
        ...s,
        servers: {
          ...s.servers,
          [server.id]: { ...target, followerIds: next },
        },
      };
    });
    showToast(isFollowing ? `Unfollowed ${server.name}` : `Following ${server.name}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={closeServerProfile}
    >
      <div
        role="dialog"
        aria-label={`${server.name} Official Server Profile`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
      >
        <div className="flex-1 overflow-y-auto">
          {/* Server Banner */}
          <div className="relative h-28 w-full shrink-0" style={{ background: server.banner }}>
            <button
              type="button"
              aria-label="Close server profile"
              onClick={closeServerProfile}
              className="absolute top-3 right-3 p-1.5 rounded-lg bg-black/45 hover:bg-black/65 text-white backdrop-blur-xs"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Identity Header */}
          <div className="px-6 pb-6 -mt-8 relative z-10 space-y-5">
            <div className="flex items-end justify-between gap-3">
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center border-4 border-white dark:border-[#1C1C20] shadow-md shrink-0"
                style={{ backgroundColor: server.accentColor }}
              >
                <FluentEmoji emoji={server.icon || server.shortCode} size={32} />
              </div>

            <div className="flex items-center gap-2 pt-9">
              <button
                type="button"
                onClick={toggleFollow}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  isFollowing
                    ? 'border-neutral-200 dark:border-[#27272E] bg-neutral-100 dark:bg-[#232329] text-neutral-800 dark:text-[#ECECEF]'
                    : 'border-transparent text-white'
                }`}
                style={!isFollowing ? { backgroundColor: server.accentColor } : undefined}
              >
                {isFollowing && <Check className="w-3.5 h-3.5 text-emerald-500" />}
                <span>{isFollowing ? 'Following' : 'Follow Account'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  closeServerProfile();
                  enterServerWebsite(server.id);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] text-xs font-medium text-neutral-800 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
              >
                <Globe className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>Visit Website</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  closeServerProfile();
                  enterServerChannel(server.id);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] text-xs font-medium text-neutral-800 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
              >
                <span>Open Server</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-semibold text-neutral-900 dark:text-[#ECECEF]">
                {server.name}
              </h2>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono uppercase tracking-wider bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/25 font-semibold">
                <Megaphone className="w-2.5 h-2.5" />
                Official Server
              </span>
            </div>
            <div className="text-xs text-neutral-400 dark:text-[#9A9AA6] flex items-center gap-3">
              <span className="font-mono">@{server.handle || server.shortCode.toLowerCase()}</span>
              <span className="inline-flex items-center gap-1">
                <Users className="w-3 h-3" /> {memberCount} members
              </span>
              <span className="tabular-nums">{followers.length} followers</span>
              <span className="tabular-nums">{server.channels.length} channels</span>
            </div>
            <p className="text-xs leading-relaxed text-neutral-600 dark:text-[#9A9AA6] pt-1">
              {server.description}
            </p>
          </div>

          {/* Recent Server Feed Posts */}
          <div className="space-y-2.5 pt-3 border-t border-neutral-200 dark:border-[#27272E]">
            <div className="text-xs font-semibold text-neutral-500 dark:text-[#9A9AA6] uppercase tracking-wider">
              Public Dispatches ({serverPosts.length})
            </div>
            {serverPosts.length === 0 ? (
              <p className="text-xs text-neutral-400">No public feed posts yet.</p>
            ) : (
              <div className="space-y-2.5">
                {serverPosts.map((post) => (
                  <div
                    key={post.id}
                    className="p-3 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#151518] flex items-start gap-3"
                  >
                    {post.mediaUrl && (
                      <img
                        src={post.mediaUrl}
                        alt={post.title || 'Post'}
                        referrerPolicy="no-referrer"
                        className="w-16 h-12 rounded-lg object-cover shrink-0 border border-neutral-200 dark:border-[#27272E]"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                        {post.title || server.name}
                      </div>
                      <p className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] line-clamp-2 mt-0.5">
                        {post.caption.replace(/\*\*|`/g, '')}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {serverStatuses.length > 0 && (
            <div className="space-y-2 pt-3 border-t border-neutral-200 dark:border-[#27272E]">
              <div className="text-xs font-semibold text-neutral-500 dark:text-[#9A9AA6] uppercase tracking-wider">
                Recent Status Updates
              </div>
              {serverStatuses.map((st) => (
                <div
                  key={st.id}
                  className="p-2.5 rounded-lg bg-neutral-50/70 dark:bg-[#151518] border border-neutral-200/80 dark:border-[#27272E] flex items-start gap-2.5 text-xs"
                >
                  <FluentEmoji emoji={st.emoji} size={18} />
                  <p className="text-neutral-700 dark:text-[#ECECEF] leading-relaxed">{st.text}</p>
                </div>
              ))}
            </div>
          )}
          </div>
        </div>
      </div>
    </div>
  );
};
