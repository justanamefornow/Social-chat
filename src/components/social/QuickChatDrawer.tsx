import React, { useMemo } from 'react';
import { ExternalLink, MessageCircle, X } from 'lucide-react';
import { useWorkspace } from '../../store/WorkspaceContext';
import { ChatStage } from './ChatStage';

export const QuickChatDrawer: React.FC = () => {
  const {
    state,
    closeQuickChat,
    updateSocial,
    enterDmSpace,
    enterServerChannel,
  } = useWorkspace();

  const social = state.social;

  const targets = useMemo(() => {
    if (!social) return [];
    const list: { id: string; label: string; serverId: string | null; kind: 'dm' | 'channel' }[] = [];
    for (const dm of Object.values(social.dms)) {
      const otherIds = dm.participantIds.filter((id) => id !== social.currentUserId);
      const label =
        dm.kind === 'group'
          ? dm.name || 'Group Chat'
          : social.users[otherIds[0]]?.displayName || 'Direct Message';
      list.push({ id: dm.id, label: `DM · ${label}`, serverId: null, kind: 'dm' });
    }
    for (const srvId of social.serverOrder) {
      const srv = social.servers[srvId];
      if (!srv) continue;
      for (const ch of srv.channels) {
        if (ch.type === 'text') {
          list.push({
            id: ch.id,
            label: `${srv.shortCode} · #${ch.name}`,
            serverId: srv.id,
            kind: 'channel',
          });
        }
      }
    }
    return list;
  }, [social]);

  if (!social || !social.quickChatOpen) return null;

  const activeTarget =
    targets.find((t) => t.id === social.quickChatTargetId) || targets[0];

  if (!activeTarget) return null;

  return (
    <aside
      aria-label="Quick Chat Drawer"
      className="fixed right-0 top-12 bottom-0 w-full max-w-[380px] z-40 border-l border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] shadow-2xl flex flex-col"
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-b border-neutral-200 dark:border-[#27272E] bg-neutral-50/80 dark:bg-[#151518] shrink-0">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <MessageCircle className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <select
            aria-label="Select quick chat conversation"
            value={activeTarget.id}
            onChange={(e) =>
              updateSocial((s) => ({ ...s, quickChatTargetId: e.target.value }), false)
            }
            className="flex-1 min-w-0 bg-transparent text-xs font-semibold text-neutral-900 dark:text-white focus:outline-none truncate"
          >
            {targets.map((t) => (
              <option key={t.id} value={t.id} className="bg-white dark:bg-[#151518]">
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            title="Open in full Messages & Spaces view"
            aria-label="Open full conversation"
            onClick={() => {
              closeQuickChat();
              if (activeTarget.kind === 'dm') {
                enterDmSpace(activeTarget.id, 'chat');
              } else if (activeTarget.serverId) {
                enterServerChannel(activeTarget.serverId, activeTarget.id);
              }
            }}
            className="p-1 rounded text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-[#232329]"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Close quick chat drawer"
            onClick={closeQuickChat}
            className="p-1 rounded text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-[#232329]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0">
        <ChatStage
          conversationId={activeTarget.id}
          serverId={activeTarget.serverId}
          compact
        />
      </div>
    </aside>
  );
};
