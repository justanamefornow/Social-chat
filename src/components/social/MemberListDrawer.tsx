import React, { useEffect, useMemo, useRef } from 'react';
import { Bot, Users, X } from 'lucide-react';
import { Server } from '../../types/workspace';
import { useWorkspace } from '../../store/WorkspaceContext';
import { summarizeSpaceMembers } from '../../engine/spaceStudio';
import { UserAvatar } from './UserAvatar';

interface MemberListDrawerProps {
  server: Server;
  onClose?: () => void;
}

/**
 * Floating Figma-style Members & Roles Popover anchored beneath the Space Header avatar stack.
 * Replaces the permanent right-hand Discord member column so the main canvas stays wide and editorial.
 */
export const MemberListDrawer: React.FC<MemberListDrawerProps> = ({ server, onClose }) => {
  const { state, openUserProfile, updateSocial } = useWorkspace();
  const social = state.social;
  const popoverRef = useRef<HTMLElement>(null);

  const isOpen = Boolean(social?.memberListOpen);

  const handleClose = () => {
    if (onClose) {
      onClose();
    } else {
      updateSocial((s) => ({ ...s, memberListOpen: false }), false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (popoverRef.current?.contains(target)) return;
      if (target.closest('[data-testid="space-members-trigger"]')) return;
      handleClose();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onMouseDown);
    };
  });

  const summary = useMemo(() => {
    if (!social) return { all: [], online: [], groupedByRole: [] };
    return summarizeSpaceMembers(server, social.users);
  }, [server, social]);

  if (!social || !isOpen) return null;

  return (
    <aside
      ref={popoverRef}
      role="dialog"
      aria-label="Space Members and Roles"
      data-testid="floating-members-popover"
      className="absolute right-4 sm:right-6 top-full mt-2 z-50 w-80 max-w-[calc(100vw-2rem)] max-h-[70vh] flex flex-col rounded-2xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] shadow-2xl overflow-hidden select-none"
    >
      <div className="px-4 py-3 border-b border-neutral-200/80 dark:border-[#27272E] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Users className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <span className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
            Members &amp; Roles
          </span>
          <span className="text-[11px] text-neutral-400 dark:text-[#666672] font-mono tabular-nums shrink-0">
            {summary.online.length} online · {summary.all.length} total
          </span>
        </div>
        <button
          type="button"
          aria-label="Close members list"
          onClick={handleClose}
          className="p-1 rounded-lg text-neutral-400 hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329] transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
        {summary.groupedByRole.map((sec) => (
          <div key={sec.id}>
            <div className="px-2 mb-1.5 flex items-center justify-between text-[11px] font-medium text-neutral-500 dark:text-[#9A9AA6]">
              <span className="flex items-center gap-1.5 truncate">
                {sec.color && (
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: sec.color }}
                  />
                )}
                <span className="truncate">{sec.title}</span>
              </span>
              <span className="font-mono tabular-nums text-neutral-400 dark:text-[#666672]">
                {sec.members.length}
              </span>
            </div>

            <div className="space-y-0.5">
              {sec.members.map((user) => (
                <button
                  key={user.id}
                  type="button"
                  onClick={() => {
                    handleClose();
                    openUserProfile(user.id, false);
                  }}
                  className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-xl hover:bg-neutral-100 dark:hover:bg-[#232329] transition-colors text-left"
                >
                  <UserAvatar user={user} size="sm" showStatus />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="text-xs font-medium text-neutral-900 dark:text-[#ECECEF] truncate"
                        style={{ color: sec.color || undefined }}
                      >
                        {user.displayName}
                      </span>
                      {user.isBot && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-mono text-blue-600 dark:text-blue-400 shrink-0">
                          <Bot className="w-3 h-3" />
                          Bot
                        </span>
                      )}
                    </div>
                    {user.customStatus && (
                      <div className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] truncate">
                        {user.customStatus}
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
};
