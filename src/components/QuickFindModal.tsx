import React, { useEffect, useMemo, useState } from 'react';
import {
  Database,
  FileText,
  Hash,
  MessageSquare,
  Search,
  User,
  X,
} from 'lucide-react';
import { useWorkspace } from '../store/WorkspaceContext';
import { extractHeadings } from '../engine/blocks';

type QuickFindTab = 'all' | 'private' | 'servers' | 'messages' | 'people';

interface SearchResult {
  id: string;
  category: Exclude<QuickFindTab, 'all'>;
  title: string;
  subtitle: string;
  icon?: string;
  kind: 'page' | 'database' | 'item' | 'heading' | 'message' | 'person';
  pageId?: string;
  dbId?: string;
  conversationId?: string;
  serverId?: string | null;
  userId?: string;
}

export const QuickFindModal: React.FC = () => {
  const {
    state,
    quickFindOpen,
    setQuickFindOpen,
    navigateToPage,
    openPeekPage,
    enterDmSpace,
    enterServerChannel,
    openUserProfile,
  } = useWorkspace();

  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<QuickFindTab>('all');
  const [activeIdx, setActiveIdx] = useState(0);

  const social = state.social;

  const allEntries = useMemo<SearchResult[]>(() => {
    const list: SearchResult[] = [];

    // 1. Private Pages & Server Workspaces
    for (const page of Object.values(state.pages)) {
      if (page.isTrashed) continue;
      const isServerPage = Boolean(page.spaceId);
      const srvName = page.spaceId && social?.servers[page.spaceId]?.name;
      const category: Exclude<QuickFindTab, 'all'> = isServerPage ? 'servers' : 'private';

      if (page.databaseId && state.databases[page.databaseId]) {
        const db = state.databases[page.databaseId];
        list.push({
          id: `item_${page.id}`,
          category,
          pageId: page.id,
          title: page.title || 'Untitled',
          subtitle: isServerPage
            ? `${srvName || 'Server'} · ${db.name}`
            : `Database item · ${db.name}`,
          icon: page.icon,
          kind: 'item',
          dbId: db.id,
        });
      } else {
        list.push({
          id: `page_${page.id}`,
          category,
          pageId: page.id,
          title: page.title || 'Untitled',
          subtitle: isServerPage
            ? `Server Workspace · ${srvName || 'Space'}`
            : page.isDatabasePage
            ? 'Private Full-Page Database'
            : 'Private OS Page',
          icon: page.icon,
          kind: page.isDatabasePage ? 'database' : 'page',
        });
      }

      const headings = extractHeadings(page.blocks);
      for (const h of headings) {
        list.push({
          id: `h_${page.id}_${h.id}`,
          category,
          pageId: page.id,
          title: h.text,
          subtitle: `Heading in ${page.title || 'Untitled'}`,
          kind: 'heading',
        });
      }
    }

    // 2. Social Messages (DMs & Server Channels)
    if (social) {
      for (const [convId, msgs] of Object.entries(social.messages)) {
        const dm = social.dms[convId];
        let convLabel = '';
        let serverId: string | null = null;
        if (dm) {
          convLabel =
            dm.kind === 'group'
              ? `Group · ${dm.name || 'Chat'}`
              : `DM · ${
                  social.users[
                    dm.participantIds.find((id) => id !== social.currentUserId) || ''
                  ]?.displayName || 'Direct Message'
                }`;
        } else {
          for (const srv of Object.values(social.servers)) {
            const ch = srv.channels.find((c) => c.id === convId);
            if (ch) {
              convLabel = `${srv.name} · #${ch.name}`;
              serverId = srv.id;
              break;
            }
          }
        }
        if (!convLabel) continue;

        for (const m of msgs) {
          if (!m.content.trim()) continue;
          const author = social.users[m.authorId];
          list.push({
            id: `msg_${m.id}`,
            category: 'messages',
            title: m.content.slice(0, 90),
            subtitle: `${author?.displayName || 'User'} in ${convLabel}`,
            kind: 'message',
            conversationId: convId,
            serverId,
          });
        }
      }

      // 3. People & Bots
      for (const u of Object.values(social.users)) {
        list.push({
          id: `usr_${u.id}`,
          category: 'people',
          title: u.displayName,
          subtitle: `@${u.handle} · ${u.customStatus || (u.isBot ? 'Bot' : 'Member')}`,
          kind: 'person',
          userId: u.id,
        });
      }
    }

    return list;
  }, [state.pages, state.databases, social]);

  const results = useMemo(() => {
    const scoped =
      tab === 'all' ? allEntries : allEntries.filter((e) => e.category === tab);
    const q = query.trim().toLowerCase();
    if (!q) {
      return scoped.filter((e) => e.kind !== 'heading').slice(0, 16);
    }
    const terms = q.split(/\s+/).filter(Boolean);
    return scoped
      .filter((entry) => {
        const hay = `${entry.title} ${entry.subtitle}`.toLowerCase();
        return terms.every((t) => hay.includes(t));
      })
      .slice(0, 20);
  }, [allEntries, tab, query]);

  const openResult = (chosen: SearchResult) => {
    if (chosen.kind === 'person' && chosen.userId) {
      openUserProfile(chosen.userId, false);
    } else if (chosen.kind === 'message' && chosen.conversationId) {
      if (chosen.serverId) {
        enterServerChannel(chosen.serverId, chosen.conversationId);
      } else {
        enterDmSpace(chosen.conversationId, 'chat');
      }
    } else if (chosen.kind === 'item' && chosen.pageId) {
      openPeekPage(chosen.pageId, chosen.dbId);
    } else if (chosen.pageId) {
      navigateToPage(chosen.pageId);
    }
    setQuickFindOpen(false);
  };

  useEffect(() => {
    setActiveIdx(0);
  }, [query, tab, quickFindOpen]);

  useEffect(() => {
    if (!quickFindOpen) {
      setQuery('');
      setTab('all');
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => (results.length > 0 ? (i + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) =>
          results.length > 0 ? (i - 1 + results.length) % results.length : 0
        );
      } else if (e.key === 'Enter' && results[activeIdx]) {
        e.preventDefault();
        openResult(results[activeIdx]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [quickFindOpen, results, activeIdx]);

  if (!quickFindOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] bg-black/45 p-4"
      onClick={() => setQuickFindOpen(false)}
    >
      <div
        role="dialog"
        aria-label="Unified Quick Find"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-neutral-200 dark:border-[#27272E]">
          <Search className="w-4 h-4 text-neutral-400 shrink-0" />
          <input
            autoFocus
            type="text"
            aria-label="Search private pages, server workspaces, messages, and people"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search private pages, server workspaces, messages, or people..."
            className="flex-1 bg-transparent text-sm text-neutral-900 dark:text-[#ECECEF] placeholder:text-neutral-400 focus:outline-none"
          />
          <button
            type="button"
            aria-label="Close quick find"
            onClick={() => setQuickFindOpen(false)}
            className="p-1 rounded text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Unified Filter Tabs */}
        <div className="flex items-center gap-1 px-3 py-2 border-b border-neutral-200/80 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#151518] overflow-x-auto">
          {([
            { id: 'all', label: 'All' },
            { id: 'private', label: 'Private Pages' },
            { id: 'servers', label: 'Server Workspaces' },
            { id: 'messages', label: 'Messages' },
            { id: 'people', label: 'People' },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                tab === t.id
                  ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900'
                  : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-200/60 dark:hover:bg-[#232329]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="max-h-80 overflow-y-auto p-1.5">
          {results.length === 0 ? (
            <div className="py-10 text-center text-xs text-neutral-400">
              No matches for &ldquo;{query}&rdquo;
            </div>
          ) : (
            results.map((r, idx) => (
              <button
                key={r.id}
                type="button"
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => openResult(r)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
                  idx === activeIdx
                    ? 'bg-neutral-100 dark:bg-[#232329] text-neutral-900 dark:text-white'
                    : 'text-neutral-700 dark:text-neutral-300'
                }`}
              >
                <span className="w-6 h-6 rounded flex items-center justify-center shrink-0 text-neutral-400">
                  {r.kind === 'heading' ? (
                    <Hash className="w-4 h-4" />
                  ) : r.kind === 'message' ? (
                    <MessageSquare className="w-4 h-4" />
                  ) : r.kind === 'person' ? (
                    <User className="w-4 h-4" />
                  ) : r.icon && !r.icon.startsWith('data:image') ? (
                    <span className="text-base">{r.icon}</span>
                  ) : r.kind === 'database' ? (
                    <Database className="w-4 h-4" />
                  ) : (
                    <FileText className="w-4 h-4" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium truncate">{r.title}</div>
                  <div className="text-xs text-neutral-400 truncate">{r.subtitle}</div>
                </div>
              </button>
            ))
          )}
        </div>

        <div className="flex items-center justify-between px-4 py-2 border-t border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#1C1C20]/50 text-[11px] text-neutral-400">
          <span>↑↓ Navigate · Enter Open · Esc Close</span>
          <span className="font-mono tabular-nums">{results.length} results</span>
        </div>
      </div>
    </div>
  );
};
