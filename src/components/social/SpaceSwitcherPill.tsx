import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  MessagesSquare,
  Plus,
  Settings,
} from 'lucide-react';
import { useWorkspace } from '../../store/WorkspaceContext';
import { getDmUnreadCount, getServerUnreadCount } from '../../engine/socialActions';
import { FluentEmoji } from '../FluentEmoji';
import { UserAvatar } from './UserAvatar';
import { CreateServerModal } from './CreateServerModal';

interface SpaceSwitcherPillProps {
  trailingAction?: React.ReactNode;
}

export const SpaceSwitcherPill: React.FC<SpaceSwitcherPillProps> = ({ trailingAction }) => {
  const {
    state,
    enterPrivateSpace,
    enterDmSpace,
    enterServerWebsite,
    openUserProfile,
    setSettingsOpen,
  } = useWorkspace();

  const [open, setOpen] = useState(false);
  const [createServerOpen, setCreateServerOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onClickOutside);
    };
  }, [open]);

  const social = state.social;
  if (!social) return null;

  const dmUnread = getDmUnreadCount(social);
  const totalServerUnread = social.serverOrder.reduce((sum, id) => {
    const srv = social.servers[id];
    return sum + (srv ? getServerUnreadCount(srv) : 0);
  }, 0);
  const totalUnreadElsewhere =
    social.activeSpace === 'private'
      ? dmUnread + totalServerUnread
      : social.activeSpace === 'dm' || social.activeSpace === 'learning'
      ? totalServerUnread
      : dmUnread;

  const currentUser = social.users[social.currentUserId];
  const activeSpace = social.activeSpace;
  const activeServer =
    activeSpace === 'server' && social.activeServerId
      ? social.servers[social.activeServerId]
      : null;

  const activeTitle =
    activeSpace === 'private'
      ? 'Personal Journal'
      : activeSpace === 'dm' || activeSpace === 'learning'
      ? 'Social Hub'
      : activeServer?.name || 'Space';

  const renderActiveIcon = () => {
    if (activeSpace === 'private') {
      return (
        <span
          className="w-6 h-6 rounded-lg flex items-center justify-center text-white shrink-0 shadow-xs"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <BookOpen className="w-3.5 h-3.5" strokeWidth={2} />
        </span>
      );
    }
    if (activeSpace === 'dm' || activeSpace === 'learning') {
      return (
        <span
          className="w-6 h-6 rounded-lg flex items-center justify-center text-white shrink-0 shadow-xs"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <MessagesSquare className="w-3.5 h-3.5" strokeWidth={2} />
        </span>
      );
    }
    return (
      <span
        className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border border-neutral-200/80 dark:border-[#27272E] bg-white dark:bg-[#1C1C20]"
        style={activeServer?.accentColor ? { backgroundColor: `${activeServer.accentColor}22` } : undefined}
      >
        <FluentEmoji emoji={activeServer?.icon || activeServer?.shortCode || '🏛️'} size={16} />
      </span>
    );
  };

  return (
    <>
      <div
        ref={containerRef}
        className="relative px-2 pt-2.5 pb-2 border-b border-neutral-200/80 dark:border-[#27272E]/80 flex items-center gap-1"
      >
        <button
          type="button"
          data-testid="space-switcher-pill"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={`Switch workspace or space (Current: ${activeTitle})`}
          onClick={() => setOpen((v) => !v)}
          className={`flex-1 min-w-0 flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-xl border transition-all text-left ${
            open
              ? 'bg-white dark:bg-[#1C1C20] border-[var(--accent)]/60 shadow-xs'
              : 'bg-white/75 dark:bg-[#1C1C20]/80 border-neutral-200/90 dark:border-[#27272E] hover:bg-white dark:hover:bg-[#1C1C20] hover:border-neutral-300 dark:hover:border-[#34343D]'
          }`}
        >
          <span className="flex items-center gap-2 min-w-0">
            {renderActiveIcon()}
            <span className="text-[12.5px] font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
              {activeTitle}
            </span>
          </span>

          <span className="flex items-center gap-1 shrink-0">
            {totalUnreadElsewhere > 0 && (
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: 'var(--accent)' }}
                title={`${totalUnreadElsewhere} unread`}
              />
            )}
            <ChevronDown
              className={`w-3.5 h-3.5 text-neutral-400 transition-transform ${
                open ? 'rotate-180 text-neutral-700 dark:text-neutral-200' : ''
              }`}
            />
          </span>
        </button>

        {trailingAction}

        {/* Elevated Space Switcher Popover */}
        {open && (
          <div
            role="menu"
            data-testid="space-switcher-popover"
            aria-label="Workspace and Space Switcher"
            className="absolute left-2.5 top-full mt-1.5 w-[276px] max-w-[calc(100vw-24px)] rounded-2xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl z-50 overflow-hidden"
          >
            {/* Primary Contexts: Personal Journal & Social Hub */}
            <div className="p-2 space-y-1">
              <button
                type="button"
                role="menuitem"
                data-testid="switcher-personal-journal"
                onClick={() => {
                  enterPrivateSpace();
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors ${
                  activeSpace === 'private'
                    ? 'bg-neutral-100 dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF]'
                    : 'text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100/80 dark:hover:bg-[#232329]/70'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <BookOpen className="w-3.5 h-3.5" strokeWidth={2} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold leading-tight truncate">
                      Personal Journal
                    </span>
                    <span className="block text-[11px] text-neutral-500 dark:text-[#9A9AA6] truncate">
                      Private notes &amp; databases
                    </span>
                  </span>
                </span>
                {activeSpace === 'private' && (
                  <Check className="w-4 h-4 text-[var(--accent)] shrink-0" />
                )}
              </button>

              <button
                type="button"
                role="menuitem"
                data-testid="switcher-social-hub"
                onClick={() => {
                  enterDmSpace(social.activeDmId || undefined, 'chat');
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors ${
                  activeSpace === 'dm' || activeSpace === 'learning'
                    ? 'bg-neutral-100 dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF]'
                    : 'text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100/80 dark:hover:bg-[#232329]/70'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-lg flex items-center justify-center bg-neutral-900 dark:bg-[#2A2A32] text-white shrink-0">
                    <MessagesSquare className="w-3.5 h-3.5" strokeWidth={2} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold leading-tight truncate">
                      Social Hub
                    </span>
                    <span className="block text-[11px] text-neutral-500 dark:text-[#9A9AA6] truncate">
                      Chats · Feed · Learning
                    </span>
                  </span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  {dmUnread > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-rose-600 text-white text-[10px] font-mono tabular-nums font-semibold flex items-center justify-center">
                      {dmUnread}
                    </span>
                  )}
                  {(activeSpace === 'dm' || activeSpace === 'learning') && (
                    <Check className="w-4 h-4 text-[var(--accent)] shrink-0" />
                  )}
                </span>
              </button>
            </div>

            {/* Your Spaces */}
            <div className="border-t border-neutral-200/80 dark:border-[#27272E] px-2 py-2 space-y-1">
              <div className="px-2.5 pb-0.5 flex items-center justify-between text-[11px] font-medium text-neutral-400 dark:text-[#666672]">
                <span>Your Spaces</span>
                <span className="font-mono tabular-nums">{social.serverOrder.length}</span>
              </div>

              <div className="max-h-52 overflow-y-auto space-y-0.5">
                {social.serverOrder.map((srvId) => {
                  const srv = social.servers[srvId];
                  if (!srv) return null;
                  const isCurrent = activeSpace === 'server' && social.activeServerId === srvId;
                  const unread = getServerUnreadCount(srv);
                  const memberCount = Object.keys(srv.memberRoles).length;

                  return (
                    <button
                      key={srvId}
                      type="button"
                      role="menuitem"
                      data-testid={`switcher-space-${srvId}`}
                      onClick={() => {
                        enterServerWebsite(srvId);
                        setOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors ${
                        isCurrent
                          ? 'bg-neutral-100 dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF]'
                          : 'text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100/80 dark:hover:bg-[#232329]/70'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-7 h-7 rounded-lg flex items-center justify-center border border-neutral-200/80 dark:border-[#27272E] bg-white dark:bg-[#151518] shrink-0"
                          style={
                            isCurrent
                              ? { backgroundColor: `${srv.accentColor}26`, borderColor: `${srv.accentColor}66` }
                              : undefined
                          }
                        >
                          <FluentEmoji emoji={srv.icon || srv.shortCode} size={18} />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[13px] font-medium leading-tight truncate">
                            {srv.name}
                          </span>
                          <span className="block text-[11px] text-neutral-400 dark:text-[#666672] font-mono tabular-nums truncate">
                            {memberCount} {memberCount === 1 ? 'member' : 'members'}
                          </span>
                        </span>
                      </span>

                      <span className="flex items-center gap-1.5 shrink-0">
                        {unread > 0 && !isCurrent && (
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: srv.accentColor || 'var(--accent)' }}
                            title={`${unread} unread`}
                          />
                        )}
                        {isCurrent && <Check className="w-4 h-4 text-[var(--accent)] shrink-0" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                role="menuitem"
                data-testid="switcher-create-space"
                onClick={() => {
                  setOpen(false);
                  setCreateServerOpen(true);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-neutral-600 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329] transition-colors"
              >
                <span className="w-6 h-6 rounded-lg border border-dashed border-neutral-300 dark:border-[#34343D] flex items-center justify-center shrink-0">
                  <Plus className="w-3.5 h-3.5" />
                </span>
                <span>Create New Space</span>
              </button>
            </div>

            {/* Subtle Account & Workspace Settings Footer */}
            <div className="border-t border-neutral-200/80 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#151518] px-2.5 py-2 flex items-center justify-between gap-2">
              {currentUser ? (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    openUserProfile(currentUser.id, false);
                  }}
                  className="flex items-center gap-2 min-w-0 flex-1 text-left rounded-lg px-1 py-0.5 hover:bg-neutral-200/60 dark:hover:bg-[#232329] transition-colors"
                >
                  <UserAvatar user={currentUser} size="xs" showStatus />
                  <span className="min-w-0">
                    <span className="block text-xs font-medium text-neutral-800 dark:text-[#ECECEF] truncate">
                      {currentUser.displayName}
                    </span>
                    <span className="block text-[10px] text-neutral-400 dark:text-[#666672] truncate">
                      ⌘⇧M to switch
                    </span>
                  </span>
                </button>
              ) : (
                <span />
              )}

              <button
                type="button"
                aria-label="Open Workspace Settings"
                title="Workspace Settings"
                onClick={() => {
                  setOpen(false);
                  setSettingsOpen(true);
                }}
                className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 dark:text-[#9A9AA6] dark:hover:text-[#ECECEF] hover:bg-neutral-200/70 dark:hover:bg-[#232329] transition-colors shrink-0"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      <CreateServerModal open={createServerOpen} onClose={() => setCreateServerOpen(false)} />
    </>
  );
};
