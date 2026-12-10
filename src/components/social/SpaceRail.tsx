import React, { useState } from 'react';
import { BookOpen, MessagesSquare, Plus, Settings } from 'lucide-react';
import { useWorkspace } from '../../store/WorkspaceContext';
import { getDmUnreadCount, getServerUnreadCount } from '../../engine/socialActions';
import { UserAvatar } from './UserAvatar';
import { CreateServerModal } from './CreateServerModal';
import { FluentEmoji } from '../FluentEmoji';

export const SpaceRail: React.FC = () => {
  const {
    state,
    enterPrivateSpace,
    enterDmSpace,
    enterServerChannel,
    openUserProfile,
    setSettingsOpen,
  } = useWorkspace();

  const [createServerOpen, setCreateServerOpen] = useState(false);

  const social = state.social;
  if (!social) return null;

  const dmUnread = getDmUnreadCount(social);
  const currentUser = social.users[social.currentUserId];
  const isPrivateActive = social.activeSpace === 'private';
  const isSocialHubActive = social.activeSpace === 'dm' || social.activeSpace === 'learning';

  return (
    <>
      <nav
        aria-label="Space rail"
        data-testid="space-rail"
        className="w-14 shrink-0 h-full flex flex-col items-center py-2.5 bg-[#EFEFED] dark:bg-[#0B0B0D] border-r border-neutral-200 dark:border-[#27272E] select-none z-30"
      >
        {/* 1. Personal Journal (Book Icon) — Always pinned top-left */}
        <div className="relative w-full pb-2.5 mb-2 border-b border-neutral-300/80 dark:border-[#27272E] flex justify-center group">
          <span
            className={`absolute left-0 top-[calc(50%-5px)] -translate-y-1/2 w-1 rounded-r-full bg-[var(--accent)] transition-all ${
              isPrivateActive ? 'h-7' : 'h-0 group-hover:h-3.5'
            }`}
          />
          <button
            type="button"
            data-testid="rail-personal-journal-btn"
            aria-label="Personal Journal"
            title="Personal Journal"
            onClick={enterPrivateSpace}
            className={`w-10 h-10 flex items-center justify-center transition-all ${
              isPrivateActive
                ? 'rounded-xl text-white shadow-sm'
                : 'rounded-2xl bg-white dark:bg-[#1C1C20] text-neutral-700 dark:text-[#ECECEF] hover:rounded-xl border border-neutral-200/90 dark:border-[#27272E] hover:border-[var(--accent)]/60'
            }`}
            style={isPrivateActive ? { backgroundColor: 'var(--accent)' } : undefined}
          >
            <BookOpen className="w-[18px] h-[18px]" strokeWidth={1.9} />
          </button>
        </div>

        {/* 2. Social Hub (Chats, Feed & Learning) Icon */}
        <div className="relative w-full flex justify-center mb-2 group">
          <span
            className={`absolute left-0 top-1/2 -translate-y-1/2 w-1 rounded-r-full bg-[var(--accent)] transition-all ${
              isSocialHubActive ? 'h-7' : 'h-0 group-hover:h-3.5'
            }`}
          />
          <button
            type="button"
            data-testid="rail-messages-btn"
            aria-label="Chats, Feed and Learning Hub"
            title="Chats, Feed & Official Learning"
            onClick={() => enterDmSpace(social.activeDmId || undefined, 'chat')}
            className={`relative w-10 h-10 flex items-center justify-center transition-all ${
              isSocialHubActive
                ? 'rounded-xl text-white shadow-sm'
                : 'rounded-2xl bg-white dark:bg-[#1C1C20] text-neutral-600 dark:text-neutral-300 hover:rounded-xl border border-neutral-200/90 dark:border-[#27272E]'
            }`}
            style={isSocialHubActive ? { backgroundColor: 'var(--accent)' } : undefined}
          >
            <MessagesSquare className="w-[18px] h-[18px]" strokeWidth={1.85} />
            {dmUnread > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-mono tabular-nums font-semibold flex items-center justify-center">
                {dmUnread}
              </span>
            )}
          </button>
        </div>

        {/* 3. Visual Divider Before Servers */}
        <div className="w-7 h-px bg-neutral-300 dark:bg-[#27272E] my-1.5" />

        {/* 4. Server / Space Squircle Icons */}
        <div className="flex-1 w-full overflow-y-auto flex flex-col items-center gap-2 py-1">
          {social.serverOrder.map((srvId) => {
            const srv = social.servers[srvId];
            if (!srv) return null;
            const isActive = social.activeSpace === 'server' && social.activeServerId === srvId;
            const unread = getServerUnreadCount(srv);

            return (
              <div key={srvId} className="relative w-full flex justify-center group">
                <span
                  className={`absolute left-0 top-1/2 -translate-y-1/2 w-1 rounded-r-full transition-all ${
                    isActive
                      ? 'h-7 bg-neutral-900 dark:bg-neutral-100'
                      : unread > 0
                      ? 'h-2 bg-neutral-700 dark:bg-neutral-300 group-hover:h-4'
                      : 'h-0 group-hover:h-3.5 bg-neutral-500'
                  }`}
                />
                <button
                  type="button"
                  aria-label={`Server: ${srv.name}`}
                  title={srv.name}
                  onClick={() => enterServerChannel(srvId)}
                  className={`relative w-10 h-10 flex items-center justify-center text-base transition-all ${
                    isActive
                      ? 'rounded-xl text-white shadow-sm'
                      : 'rounded-2xl bg-white dark:bg-[#1C1C20] text-neutral-800 dark:text-[#ECECEF] hover:rounded-xl border border-neutral-200/90 dark:border-[#27272E]'
                  }`}
                  style={isActive ? { backgroundColor: srv.accentColor } : undefined}
                >
                  <FluentEmoji emoji={srv.icon || srv.shortCode} size={22} />
                  {unread > 0 && !isActive && (
                    <span className="absolute -bottom-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-[9px] font-mono tabular-nums font-bold flex items-center justify-center">
                      {unread}
                    </span>
                  )}
                </button>
              </div>
            );
          })}

          {/* Create Server Button */}
          <button
            type="button"
            aria-label="Create Server or Space"
            title="Create Server / Space"
            onClick={() => setCreateServerOpen(true)}
            className="w-10 h-10 rounded-2xl hover:rounded-xl flex items-center justify-center border border-dashed border-neutral-300 dark:border-[#27272E] text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 hover:border-neutral-400 dark:hover:border-neutral-500 transition-all"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* 5. Bottom Settings & User Avatar Dock */}
        <div className="pt-2 border-t border-neutral-200/80 dark:border-[#27272E]/80 w-full flex flex-col items-center gap-2">
          <button
            type="button"
            aria-label="Open Workspace Settings"
            title="Workspace Settings"
            onClick={() => setSettingsOpen(true)}
            className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 dark:text-[#9A9AA6] dark:hover:text-neutral-100 hover:bg-neutral-200/60 dark:hover:bg-[#232329] transition-colors"
          >
            <Settings className="w-4 h-4" />
          </button>

          {currentUser && (
            <button
              type="button"
              aria-label={`My Profile: ${currentUser.displayName}`}
              title={`${currentUser.displayName} (@${currentUser.handle}) — Click for Profile`}
              onClick={() => openUserProfile(currentUser.id, false)}
              className="rounded-full focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <UserAvatar user={currentUser} size="sm" showStatus />
            </button>
          )}
        </div>
      </nav>

      <CreateServerModal open={createServerOpen} onClose={() => setCreateServerOpen(false)} />
    </>
  );
};
