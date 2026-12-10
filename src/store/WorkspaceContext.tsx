import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AutomationAction,
  Block,
  ChannelType,
  ChatMessage,
  Database,
  DatabaseAutomation,
  DatabaseProperty,
  DatabaseTemplate,
  DatabaseView,
  FeedFilterMode,
  ForumPost,
  LearningDisciplineId,
  MessageAttachment,
  Page,
  PeekMode,
  SocialState,
  ViewType,
  WhiteboardData,
  WorkspaceSettings,
  WorkspaceState,
} from '../types/workspace';
import { createFullDemoWorkspace, createStarterWorkspace } from '../data/seedData';
import {
  canRedo as checkCanRedo,
  canUndo as checkCanUndo,
  createHistory,
  HistoryState,
  pushHistory,
  redoHistory,
  replacePresent,
  undoHistory,
} from '../engine/history';
import { applyRelationUpdate } from '../engine/rollups';
import {
  evaluateRecurringAutomations,
  executeActionChain,
  runDatabaseAutomations,
} from '../engine/automations';
import {
  createBlock,
  deleteBlockFromTree,
  insertBlockAfter,
  updateBlockInTree,
} from '../engine/blocks';
import { reorderListItems } from '../engine/learning';
import {
  clearWorkspaceStorage,
  loadWorkspaceFromIndexedDB,
  readEmbeddedBootstrapState,
  saveWorkspaceToIndexedDB,
} from '../utils/persistence';
import { cloneDeep, uid } from '../utils/id';
import {
  dispatchBotEvent,
  executeSlashCommand,
  handleBotInteraction,
  parseSlashCommandInput,
} from '../engine/bots';
import { getSpaceSectionForChannelType } from '../engine/spaceStudio';
import {
  addStrangerToFriendsAndDm,
  createNewServer,
  createServerChannel,
  ensureSocialInitialized,
  publishPageToServerChannel,
  saveForumPostToWorkspace,
  saveMediaPostToWorkspace,
  saveMessageToWorkspace,
} from '../engine/socialActions';
import { RandomMatchPersona } from '../engine/randomMatch';

export interface PendingConfirmation {
  message: string;
  onConfirm: () => void;
}

export interface WorkspaceContextValue {
  state: WorkspaceState;
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
  toast: string | null;
  showToast: (msg: string) => void;
  pendingConfirmation: PendingConfirmation | null;
  dismissConfirmation: () => void;

  // Shell & Modals
  sidebarOpen: boolean;
  setSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;
  quickFindOpen: boolean;
  setQuickFindOpen: React.Dispatch<React.SetStateAction<boolean>>;
  settingsOpen: boolean;
  setSettingsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  settingsTab: 'workspace' | 'notion' | 'about';
  setSettingsTab: React.Dispatch<React.SetStateAction<'workspace' | 'notion' | 'about'>>;
  openSettingsTab: (tab: 'workspace' | 'notion' | 'about') => void;
  helpOpen: boolean;
  setHelpOpen: React.Dispatch<React.SetStateAction<boolean>>;
  trashOpen: boolean;
  setTrashOpen: React.Dispatch<React.SetStateAction<boolean>>;
  exportOpen: boolean;
  setExportOpen: React.Dispatch<React.SetStateAction<boolean>>;

  // Navigation
  navigateToPage: (pageId: string) => void;
  goBack: () => void;
  goForward: () => void;
  goUpPageLevel: () => void;
  openPeekPage: (pageId: string, dbId?: string, viewId?: string) => void;
  closePeekPage: () => void;

  // Page operations
  createPage: (parentId?: string | null, opts?: Partial<Page>) => string;
  updatePage: (pageId: string, updater: (p: Page) => Page, recordHistory?: boolean) => void;
  trashPage: (pageId: string) => void;
  restorePage: (pageId: string) => void;
  permanentlyDeletePage: (pageId: string) => void;
  reparentPage: (pageId: string, newParentId: string | null) => void;
  updatePageBlocks: (pageId: string, blocks: Block[], recordHistory?: boolean) => void;
  updateSyncedBlock: (groupId: string, content: string, properties?: Block['properties']) => void;
  createSyncedBlockGroup: (content: string, type: Block['type'], properties: Block['properties']) => string;

  // Database operations
  createDatabase: (opts: { name: string; icon?: string; asFullPage?: boolean; parentPageId?: string | null; initialViewType?: ViewType }) => { dbId: string; pageId?: string };
  updateDatabase: (dbId: string, updater: (db: Database) => Database) => void;
  duplicateDatabase: (dbId: string, opts?: { sourcePageId?: string; sourceBlockId?: string }) => string | null;
  convertDatabaseToFullPage: (dbId: string, opts?: { sourcePageId?: string; sourceBlockId?: string }) => string | null;
  deleteDatabase: (dbId: string, opts?: { sourcePageId?: string; sourceBlockId?: string }) => void;
  addDatabaseProperty: (dbId: string, prop: Omit<DatabaseProperty, 'id'>) => string;
  updateDatabaseProperty: (dbId: string, propId: string, updater: (p: DatabaseProperty) => DatabaseProperty) => void;
  deleteDatabaseProperty: (dbId: string, propId: string) => void;
  reorderDatabaseProperties: (dbId: string, fromIndex: number, toIndex: number) => void;
  addDatabaseView: (dbId: string, type: ViewType, name?: string) => string;
  updateDatabaseView: (dbId: string, viewId: string, updater: (v: DatabaseView) => DatabaseView) => void;
  duplicateDatabaseView: (dbId: string, viewId: string) => string | null;
  deleteDatabaseView: (dbId: string, viewId: string) => void;
  reorderDatabaseViews: (dbId: string, fromIndex: number, toIndex: number) => void;
  addDatabaseItem: (dbId: string, initialProps?: Record<string, any>, templateId?: string) => string;
  updateItemProperty: (pageId: string, propId: string, value: any) => void;
  saveDatabaseTemplate: (dbId: string, tpl: Omit<DatabaseTemplate, 'id'>) => void;
  deleteDatabaseTemplate: (dbId: string, tplId: string) => void;
  saveDatabaseAutomation: (dbId: string, auto: DatabaseAutomation) => void;
  deleteDatabaseAutomation: (dbId: string, autoId: string) => void;

  // Buttons & Automations
  runActions: (
    actions: AutomationAction[],
    context?: { pageId?: string; databaseId?: string; afterBlockId?: string }
  ) => void;

  // Settings & Lifecycle
  updateSettings: (updater: (s: WorkspaceSettings) => WorkspaceSettings) => void;
  setPeekMode: (mode: PeekMode) => void;
  setSplitPageId: (pageId: string | null) => void;
  loadFullDemoOS: () => void;
  resetWorkspace: () => void;
  importWorkspaceState: (next: WorkspaceState) => void;

  // Dual-Mode Social & Servers
  updateSocial: (updater: (s: SocialState) => SocialState, recordHistory?: boolean) => void;
  toggleSocialMode: () => void;
  enterPrivateSpace: () => void;
  enterDmSpace: (
    dmId?: string,
    subView?:
      | 'chat'
      | 'friends'
      | 'feed'
      | 'statuses'
      | 'broadcast'
      | 'polls'
      | 'democracy'
      | 'gaming'
      | 'board'
      | 'jobs'
      | 'network'
      | 'random'
  ) => void;
  enterLearningSpace: (opts?: {
    disciplineId?: LearningDisciplineId;
    itemId?: string;
    lessonId?: string | null;
    viewMode?: 'library' | 'reader' | 'wikigraph';
  }) => void;
  enterServerChannel: (serverId: string, channelId?: string) => void;
  enterServerWebsite: (serverId: string) => void;
  setFeedFilter: (filter: FeedFilterMode, tag?: string | null) => void;
  openQuickChat: (conversationId?: string) => void;
  closeQuickChat: () => void;
  openUserProfile: (userId: string, fullPage?: boolean) => void;
  closeUserProfile: () => void;
  openServerProfile: (serverId: string) => void;
  closeServerProfile: () => void;
  sendChatMessage: (
    conversationId: string,
    opts: {
      content: string;
      attachments?: MessageAttachment[];
      replyToId?: string;
      threadParentId?: string;
      serverId?: string | null;
      embeddedDatabaseId?: string;
      embeddedWhiteboard?: WhiteboardData;
    }
  ) => void;
  toggleMessageReaction: (conversationId: string, messageId: string, emoji: string) => void;
  editChatMessage: (conversationId: string, messageId: string, content: string) => void;
  deleteChatMessage: (conversationId: string, messageId: string) => void;
  togglePinMessage: (conversationId: string, messageId: string) => void;
  triggerBotInteraction: (conversationId: string, messageId: string, customId: string) => void;
  saveMessageToWorkspace: (message: ChatMessage, targetPageId?: string) => void;
  saveMediaToWorkspace: (
    item: { title: string; caption: string; mediaUrl: string; mediaType: 'image' | 'gif' | 'video'; authorName: string },
    targetPageId?: string
  ) => void;
  saveForumPostToWorkspace: (post: ForumPost, targetPageId?: string) => void;
  addStrangerToDms: (
    persona: RandomMatchPersona,
    transcript: { sender: 'me' | 'stranger'; content: string; createdAt: string }[]
  ) => void;
  publishPageToServer: (pageId: string, serverId: string, channelId: string) => void;
  createServer: (opts: { name: string; icon?: string; accentColor?: string; description?: string }) => string;
  createChannel: (opts: {
    serverId: string;
    categoryId: string;
    name: string;
    type: ChannelType;
    topic?: string;
    isPublic?: boolean;
  }) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [history, setHistory] = useState<HistoryState<WorkspaceState>>(() => {
    const embedded = readEmbeddedBootstrapState();
    const initial = embedded || createStarterWorkspace();
    return createHistory(evaluateRecurringAutomations(initial));
  });

  const [hydrated, setHydrated] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [quickFindOpen, setQuickFindOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'workspace' | 'notion' | 'about'>('workspace');
  const openSettingsTab = useCallback((tab: 'workspace' | 'notion' | 'about') => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  }, []);
  const [helpOpen, setHelpOpen] = useState(false);
  const [trashOpen, setTrashOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [pendingConfirmation, setPendingConfirmation] = useState<PendingConfirmation | null>(null);

  const toastTimer = useRef<number | null>(null);
  const state = history.present;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Hydrate from IndexedDB on initial mount (unless HTML bootstrap script was embedded)
  useEffect(() => {
    let active = true;
    const embedded = readEmbeddedBootstrapState();
    if (embedded) {
      setHistory(createHistory(evaluateRecurringAutomations(ensureSocialInitialized(embedded))));
      setHydrated(true);
      return;
    }
    loadWorkspaceFromIndexedDB().then((saved) => {
      if (!active) return;
      if (saved) {
        setHistory(createHistory(evaluateRecurringAutomations(ensureSocialInitialized(saved))));
      }
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Debounced auto-save to IndexedDB
  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      saveWorkspaceToIndexedDB(state);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [state, hydrated]);

  // Apply theme & custom accent color to documentElement (and persist for zero-flash reload)
  useEffect(() => {
    const root = document.documentElement;
    const isDark = state.settings.theme === 'dark';
    if (isDark) {
      root.classList.add('dark');
      root.style.backgroundColor = '#111113';
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.style.backgroundColor = '#ffffff';
      root.style.colorScheme = 'light';
    }
    try {
      window.localStorage.setItem('folio_os_theme', state.settings.theme);
    } catch {
      // Ignore private-mode storage errors
    }
    const accent = state.settings.accentColor || '#2563eb';
    root.style.setProperty('--accent', accent);
    root.style.setProperty('--accent-soft', `${accent}24`);
  }, [state.settings.theme, state.settings.accentColor]);

  const commit = useCallback(
    (updater: (prev: WorkspaceState) => WorkspaceState, recordHistory = true) => {
      setHistory((prev) => {
        const nextState = updater(prev.present);
        if (nextState === prev.present) return prev;
        return recordHistory ? pushHistory(prev, nextState) : replacePresent(prev, nextState);
      });
    },
    []
  );

  const undo = useCallback(() => {
    setHistory((prev) => undoHistory(prev));
  }, []);

  const redo = useCallback(() => {
    setHistory((prev) => redoHistory(prev));
  }, []);

  const navigateToPage = useCallback(
    (pageId: string) => {
      commit((prev) => {
        const targetPage = prev.pages[pageId];
        if (!targetPage) return { ...prev, peekPageId: null };

        // If navigating to a server workspace page, also sync social active space/channel
        let nextSocial = prev.social;
        if (nextSocial) {
          if (targetPage.spaceId && nextSocial.servers[targetPage.spaceId]) {
            const srv = nextSocial.servers[targetPage.spaceId];
            const wsCh = srv.channels.find(
              (c) => c.type === 'workspace' && (c.rootPageId === pageId || c.rootPageId === targetPage.parentId)
            ) || srv.channels.find((c) => c.type === 'workspace');
            nextSocial = {
              ...nextSocial,
              socialModeActive: true,
              activeSpace: 'server',
              activeServerId: targetPage.spaceId,
              activeChannelId: wsCh?.id || nextSocial.activeChannelId,
            };
          } else if (!targetPage.spaceId && nextSocial.activeSpace !== 'private') {
            nextSocial = {
              ...nextSocial,
              activeSpace: 'private',
            };
          }
        }

        if (prev.activePageId === pageId) {
          return { ...prev, peekPageId: null, social: nextSocial };
        }
        return {
          ...prev,
          historyBack: [...prev.historyBack, prev.activePageId].slice(-40),
          historyForward: [],
          activePageId: pageId,
          peekPageId: null,
          social: nextSocial,
        };
      }, false);
    },
    [commit]
  );

  const goBack = useCallback(() => {
    commit((prev) => {
      if (prev.historyBack.length === 0) return prev;
      const target = prev.historyBack[prev.historyBack.length - 1];
      if (!prev.pages[target]) return { ...prev, historyBack: prev.historyBack.slice(0, -1) };
      return {
        ...prev,
        activePageId: target,
        historyBack: prev.historyBack.slice(0, -1),
        historyForward: [prev.activePageId, ...prev.historyForward].slice(0, 40),
        peekPageId: null,
      };
    }, false);
  }, [commit]);

  const goForward = useCallback(() => {
    commit((prev) => {
      if (prev.historyForward.length === 0) return prev;
      const target = prev.historyForward[0];
      if (!prev.pages[target]) return { ...prev, historyForward: prev.historyForward.slice(1) };
      return {
        ...prev,
        activePageId: target,
        historyBack: [...prev.historyBack, prev.activePageId].slice(-40),
        historyForward: prev.historyForward.slice(1),
        peekPageId: null,
      };
    }, false);
  }, [commit]);

  const goUpPageLevel = useCallback(() => {
    const active = state.pages[state.activePageId];
    if (!active) return;
    if (active.parentId && state.pages[active.parentId]) {
      navigateToPage(active.parentId);
    } else if (active.databaseId) {
      const dbWrapper = Object.values(state.pages).find(
        (p) => p.isDatabasePage && p.fullPageDatabaseId === active.databaseId && !p.isTrashed
      );
      if (dbWrapper) navigateToPage(dbWrapper.id);
    }
  }, [state.pages, state.activePageId, navigateToPage]);

  const openPeekPage = useCallback(
    (pageId: string, dbId?: string, viewId?: string) => {
      const targetDbId = dbId ?? state.pages[pageId]?.databaseId;
      const dbPeek = targetDbId ? state.databases[targetDbId]?.openPagesIn : undefined;
      const effectiveMode = dbPeek || state.settings.peekMode;
      if (effectiveMode === 'full') {
        navigateToPage(pageId);
        return;
      }
      commit(
        (prev) => ({
          ...prev,
          peekPageId: pageId,
          peekDatabaseId: dbId ?? prev.pages[pageId]?.databaseId ?? null,
          peekViewId: viewId ?? prev.peekViewId,
        }),
        false
      );
    },
    [commit, state.settings.peekMode, state.pages, state.databases, navigateToPage]
  );

  const closePeekPage = useCallback(() => {
    commit((prev) => ({ ...prev, peekPageId: null }), false);
  }, [commit]);

  const createPage = useCallback(
    (parentId: string | null = null, opts: Partial<Page> = {}): string => {
      const id = opts.id || uid('pg');
      const now = new Date().toISOString();
      const newPage: Page = {
        id,
        title: opts.title ?? 'Untitled',
        icon: opts.icon ?? '📄',
        cover: opts.cover ?? '',
        coverPosition: opts.coverPosition ?? 50,
        parentId,
        databaseId: opts.databaseId,
        isDatabasePage: opts.isDatabasePage,
        fullPageDatabaseId: opts.fullPageDatabaseId,
        isFavorite: opts.isFavorite ?? false,
        isTrashed: false,
        isPublic: opts.isPublic ?? true,
        style: opts.style ?? { font: 'sans', smallText: false, fullWidth: false, locked: false },
        blocks:
          opts.blocks ??
          (opts.isDatabasePage
            ? []
            : [createBlock('paragraph', id, '')]),
        propertyValues: opts.propertyValues ?? {},
        uniqueNumber: opts.uniqueNumber,
        createdAt: now,
        updatedAt: now,
      };

      commit((prev) => {
        const inheritedSpaceId =
          opts.spaceId !== undefined
            ? opts.spaceId
            : parentId && prev.pages[parentId]?.spaceId
            ? prev.pages[parentId].spaceId
            : undefined;
        const pageWithSpace: Page = { ...newPage, spaceId: inheritedSpaceId };
        const nextPages = { ...prev.pages, [id]: pageWithSpace };
        const nextOrder =
          parentId === null && !opts.databaseId && !inheritedSpaceId
            ? [...prev.pageOrder, id]
            : prev.pageOrder;
        return {
          ...prev,
          pages: nextPages,
          pageOrder: nextOrder,
          historyBack: [...prev.historyBack, prev.activePageId].slice(-40),
          historyForward: [],
          activePageId: id,
          peekPageId: null,
        };
      }, true);

      return id;
    },
    [commit]
  );

  const updatePage = useCallback(
    (pageId: string, updater: (p: Page) => Page, recordHistory = true) => {
      commit((prev) => {
        const current = prev.pages[pageId];
        if (!current) return prev;
        const updated = { ...updater(current), updatedAt: new Date().toISOString() };
        return {
          ...prev,
          pages: { ...prev.pages, [pageId]: updated },
        };
      }, recordHistory);
    },
    [commit]
  );

  const updatePageBlocks = useCallback(
    (pageId: string, blocks: Block[], recordHistory = true) => {
      updatePage(pageId, (p) => ({ ...p, blocks }), recordHistory);
    },
    [updatePage]
  );

  const createSyncedBlockGroup = useCallback(
    (content: string, type: Block['type'], properties: Block['properties']): string => {
      const groupId = uid('sync');
      commit((prev) => ({
        ...prev,
        syncedBlocks: {
          ...prev.syncedBlocks,
          [groupId]: { id: groupId, content, type, properties },
        },
      }));
      return groupId;
    },
    [commit]
  );

  const updateSyncedBlock = useCallback(
    (groupId: string, content: string, properties?: Block['properties']) => {
      commit((prev) => {
        const existing = prev.syncedBlocks[groupId] || {
          id: groupId,
          type: 'paragraph' as const,
          content: '',
          properties: {},
        };
        const mergedProps = properties ? { ...existing.properties, ...properties } : existing.properties;
        const nextPages: Record<string, Page> = {};
        const syncTree = (blocks: Block[]): Block[] =>
          blocks.map((b) => ({
            ...b,
            content: b.type === 'synced_block' && b.properties.syncedGroupId === groupId ? content : b.content,
            properties:
              b.type === 'synced_block' && b.properties.syncedGroupId === groupId
                ? { ...b.properties, ...mergedProps, syncedGroupId: groupId }
                : b.properties,
            children: b.children.length > 0 ? syncTree(b.children) : b.children,
          }));

        for (const [pid, page] of Object.entries(prev.pages)) {
          nextPages[pid] = { ...page, blocks: syncTree(page.blocks) };
        }

        return {
          ...prev,
          syncedBlocks: {
            ...prev.syncedBlocks,
            [groupId]: { ...existing, content, properties: mergedProps },
          },
          pages: nextPages,
        };
      });
    },
    [commit]
  );

  const trashPage = useCallback(
    (pageId: string) => {
      commit((prev) => {
        const target = prev.pages[pageId];
        if (!target) return prev;
        const nextPages = { ...prev.pages };
        const markTrashed = (id: string) => {
          if (nextPages[id]) {
            nextPages[id] = { ...nextPages[id], isTrashed: true, isFavorite: false };
          }
          for (const child of Object.values(nextPages)) {
            if (child.parentId === id && !child.isTrashed) {
              markTrashed(child.id);
            }
          }
        };
        markTrashed(pageId);

        let nextActive = prev.activePageId;
        if (nextPages[nextActive]?.isTrashed) {
          const fallback = Object.values(nextPages).find((p) => !p.isTrashed && !p.databaseId);
          nextActive = fallback ? fallback.id : prev.activePageId;
        }
        return {
          ...prev,
          pages: nextPages,
          activePageId: nextActive,
          peekPageId: prev.peekPageId === pageId ? null : prev.peekPageId,
        };
      });
      showToast('Moved to Trash');
    },
    [commit, showToast]
  );

  const restorePage = useCallback(
    (pageId: string) => {
      commit((prev) => {
        const page = prev.pages[pageId];
        if (!page) return prev;
        const parentAlive = page.parentId && prev.pages[page.parentId] && !prev.pages[page.parentId].isTrashed;
        const restoredParentId = page.databaseId ? page.parentId : parentAlive ? page.parentId : null;
        const nextOrder =
          restoredParentId === null && !page.databaseId && !prev.pageOrder.includes(pageId)
            ? [...prev.pageOrder, pageId]
            : prev.pageOrder;
        return {
          ...prev,
          pages: {
            ...prev.pages,
            [pageId]: { ...page, isTrashed: false, parentId: restoredParentId },
          },
          pageOrder: nextOrder,
        };
      });
      showToast('Page restored');
    },
    [commit, showToast]
  );

  const permanentlyDeletePage = useCallback(
    (pageId: string) => {
      commit((prev) => {
        const nextPages = { ...prev.pages };
        delete nextPages[pageId];
        return {
          ...prev,
          pages: nextPages,
          pageOrder: prev.pageOrder.filter((id) => id !== pageId),
        };
      });
      showToast('Permanently deleted');
    },
    [commit, showToast]
  );

  const reparentPage = useCallback(
    (pageId: string, newParentId: string | null) => {
      if (pageId === newParentId) return;
      commit((prev) => {
        const page = prev.pages[pageId];
        if (!page || page.databaseId) return prev;
        // Prevent cycles
        let cursor = newParentId;
        while (cursor) {
          if (cursor === pageId) return prev;
          cursor = prev.pages[cursor]?.parentId ?? null;
        }
        const nextOrder = prev.pageOrder.filter((id) => id !== pageId);
        if (newParentId === null) nextOrder.push(pageId);
        return {
          ...prev,
          pages: {
            ...prev.pages,
            [pageId]: { ...page, parentId: newParentId },
          },
          pageOrder: nextOrder,
        };
      });
    },
    [commit]
  );

  const createDatabase = useCallback(
    (opts: { name: string; icon?: string; asFullPage?: boolean; parentPageId?: string | null; initialViewType?: ViewType }) => {
      const dbId = uid('db');
      const titlePropId = uid('prop');
      const statusPropId = uid('prop');
      const tagsPropId = uid('prop');
      const datePropId = uid('prop');
      const scorePropId = uid('prop');
      const locationPropId = uid('prop');
      const viewId = uid('view');
      const now = new Date().toISOString();
      const viewType: ViewType = opts.initialViewType || 'table';
      const viewNames: Record<ViewType, string> = {
        table: 'Table View',
        board: 'Board View',
        timeline: 'Timeline View',
        calendar: 'Calendar View',
        list: 'List View',
        gallery: 'Gallery View',
        chart: 'Chart View',
        feed: 'Feed View',
        map: 'Map & Dashboard',
      };

      const newDb: Database = {
        id: dbId,
        name: opts.name || 'Untitled Database',
        icon: opts.icon || '🗂️',
        properties: [
          { id: titlePropId, name: 'Name', type: 'title', width: 220 },
          {
            id: statusPropId,
            name: 'Status',
            type: 'status',
            width: 130,
            options: [
              { id: uid('opt'), name: 'To-Do', color: 'gray', statusGroup: 'todo' },
              { id: uid('opt'), name: 'In Progress', color: 'blue', statusGroup: 'in_progress' },
              { id: uid('opt'), name: 'Complete', color: 'green', statusGroup: 'complete' },
            ],
          },
          {
            id: tagsPropId,
            name: 'Tags',
            type: 'multi_select',
            width: 150,
            options: [
              { id: uid('opt'), name: 'Priority', color: 'red' },
              { id: uid('opt'), name: 'Planning', color: 'purple' },
              { id: uid('opt'), name: 'Research', color: 'green' },
            ],
          },
          { id: datePropId, name: 'Date', type: 'date', width: 140 },
          { id: scorePropId, name: 'Progress', type: 'number', width: 110, numberFormat: 'bar', progressMax: 100 },
          { id: locationPropId, name: 'Location', type: 'text', width: 140 },
        ],
        views: [
          {
            id: viewId,
            name: viewNames[viewType],
            type: viewType,
            visiblePropertyIds: [titlePropId, statusPropId, tagsPropId, datePropId, scorePropId],
            filters: { id: uid('fg'), combinator: 'AND', rules: [], groups: [] },
            sorts: [],
            groupByPropertyId: viewType === 'board' ? statusPropId : undefined,
            datePropertyId: datePropId,
            chartConfig:
              viewType === 'chart'
                ? { chartType: 'bar', xAxisPropertyId: statusPropId, yAxisMode: 'count' }
                : undefined,
            calculations: { [titlePropId]: 'count_all' },
          },
        ],
        templates: [],
        automations: [],
        nextUniqueNumber: 4,
      };

      const today = new Date();
      const isoDay = (offset: number) => {
        const d = new Date(today);
        d.setDate(d.getDate() + offset);
        return d.toISOString().slice(0, 10);
      };

      const sampleItems: Page[] = [
        {
          id: uid('pg'),
          title: 'Kickoff & Architecture Spec',
          icon: '🧭',
          cover: 'linear-gradient(135deg, #1e293b 0%, #3b82f6 100%)',
          coverPosition: 50,
          parentId: dbId,
          databaseId: dbId,
          isFavorite: false,
          isTrashed: false,
          isPublic: true,
          uniqueNumber: 1,
          style: { font: 'sans', smallText: false, fullWidth: false, locked: false },
          blocks: [createBlock('paragraph', dbId, 'Initial architecture notes and key milestones.')],
          propertyValues: {
            [statusPropId]: 'Complete',
            [tagsPropId]: ['Planning'],
            [datePropId]: { start: isoDay(-2), end: isoDay(1) },
            [scorePropId]: 100,
            [locationPropId]: 'San Francisco, US',
          },
          createdAt: now,
          updatedAt: now,
        },
        {
          id: uid('pg'),
          title: 'Design System & Interactive Prototype',
          icon: '✦',
          cover: 'linear-gradient(135deg, #312e81 0%, #7c3aed 100%)',
          coverPosition: 50,
          parentId: dbId,
          databaseId: dbId,
          isFavorite: false,
          isTrashed: false,
          isPublic: true,
          uniqueNumber: 2,
          style: { font: 'sans', smallText: false, fullWidth: false, locked: false },
          blocks: [createBlock('paragraph', dbId, 'Component hierarchy, typography, and review checklist.')],
          propertyValues: {
            [statusPropId]: 'In Progress',
            [tagsPropId]: ['Priority', 'Research'],
            [datePropId]: { start: isoDay(0), end: isoDay(5) },
            [scorePropId]: 65,
            [locationPropId]: 'Zurich, CH',
          },
          createdAt: now,
          updatedAt: now,
        },
        {
          id: uid('pg'),
          title: 'Public Release & Retrospective',
          icon: '🚀',
          cover: 'linear-gradient(135deg, #064e3b 0%, #10b981 100%)',
          coverPosition: 50,
          parentId: dbId,
          databaseId: dbId,
          isFavorite: false,
          isTrashed: false,
          isPublic: true,
          uniqueNumber: 3,
          style: { font: 'sans', smallText: false, fullWidth: false, locked: false },
          blocks: [createBlock('paragraph', dbId, 'Final polish, export checks, and community showcase.')],
          propertyValues: {
            [statusPropId]: 'To-Do',
            [tagsPropId]: ['Planning'],
            [datePropId]: { start: isoDay(4), end: isoDay(9) },
            [scorePropId]: 20,
            [locationPropId]: 'Tokyo, JP',
          },
          createdAt: now,
          updatedAt: now,
        },
      ];

      let wrapperPageId: string | undefined;

      commit((prev) => {
        const nextPages: Record<string, Page> = { ...prev.pages };
        for (const it of sampleItems) {
          nextPages[it.id] = it;
        }
        let nextOrder = prev.pageOrder;
        let nextActive = prev.activePageId;

        if (opts.asFullPage) {
          wrapperPageId = uid('pg');
          const parentId = opts.parentPageId ?? null;
          nextPages[wrapperPageId] = {
            id: wrapperPageId,
            title: newDb.name,
            icon: newDb.icon,
            cover: '',
            coverPosition: 50,
            parentId,
            isDatabasePage: true,
            fullPageDatabaseId: dbId,
            isFavorite: false,
            isTrashed: false,
            isPublic: true,
            style: { font: 'sans', smallText: false, fullWidth: true, locked: false },
            blocks: [],
            propertyValues: {},
            createdAt: now,
            updatedAt: now,
          };
          if (parentId === null) nextOrder = [...nextOrder, wrapperPageId];
          nextActive = wrapperPageId;
        }

        return {
          ...prev,
          databases: { ...prev.databases, [dbId]: newDb },
          pages: nextPages,
          pageOrder: nextOrder,
          activePageId: nextActive,
        };
      });

      return { dbId, pageId: wrapperPageId };
    },
    [commit]
  );

  const updateDatabase = useCallback(
    (dbId: string, updater: (db: Database) => Database) => {
      commit((prev) => {
        const db = prev.databases[dbId];
        if (!db) return prev;
        return {
          ...prev,
          databases: { ...prev.databases, [dbId]: updater(db) },
        };
      });
    },
    [commit]
  );

  const addDatabaseProperty = useCallback(
    (dbId: string, prop: Omit<DatabaseProperty, 'id'>): string => {
      const propId = uid('prop');
      commit((prev) => {
        const db = prev.databases[dbId];
        if (!db) return prev;
        let nextDbs = { ...prev.databases };
        const fullProp: DatabaseProperty = { ...prop, id: propId };

        // Auto-create synced back-relation on target database if two-way relation
        if (fullProp.type === 'relation' && fullProp.relation?.twoWay) {
          const targetDbId = fullProp.relation.targetDatabaseId;
          const targetDb = nextDbs[targetDbId];
          if (targetDb) {
            const backPropId = uid('prop');
            fullProp.relation = {
              ...fullProp.relation,
              syncedPropertyId: backPropId,
            };
            const backProp: DatabaseProperty = {
              id: backPropId,
              name: targetDbId === dbId ? 'Related Items' : db.name,
              type: 'relation',
              width: 170,
              relation: {
                targetDatabaseId: dbId,
                twoWay: true,
                syncedPropertyId: propId,
                limit: 'unlimited',
              },
            };
            if (targetDbId === dbId) {
              // Self-relation: add both properties to same DB
              nextDbs[dbId] = {
                ...db,
                properties: [...db.properties, fullProp, backProp],
                views: db.views.map((v) => ({
                  ...v,
                  visiblePropertyIds: [...v.visiblePropertyIds, propId, backPropId],
                })),
              };
              return { ...prev, databases: nextDbs };
            } else {
              nextDbs[targetDbId] = {
                ...targetDb,
                properties: [...targetDb.properties, backProp],
                views: targetDb.views.map((v) => ({
                  ...v,
                  visiblePropertyIds: [...v.visiblePropertyIds, backPropId],
                })),
              };
            }
          }
        }

        nextDbs[dbId] = {
          ...db,
          properties: [...db.properties, fullProp],
          views: db.views.map((v) => ({
            ...v,
            visiblePropertyIds: [...v.visiblePropertyIds, propId],
          })),
        };

        return { ...prev, databases: nextDbs };
      });
      return propId;
    },
    [commit]
  );

  const updateDatabaseProperty = useCallback(
    (dbId: string, propId: string, updater: (p: DatabaseProperty) => DatabaseProperty) => {
      commit((prev) => {
        const db = prev.databases[dbId];
        if (!db) return prev;
        let nextDbs = { ...prev.databases };
        const oldProp = db.properties.find((p) => p.id === propId);
        if (!oldProp) return prev;
        const nextProp = updater(oldProp);

        // If toggling twoWay ON and no syncedPropertyId exists yet, create back-relation
        if (
          nextProp.type === 'relation' &&
          nextProp.relation?.twoWay &&
          !nextProp.relation.syncedPropertyId
        ) {
          const targetDbId = nextProp.relation.targetDatabaseId;
          const targetDb = nextDbs[targetDbId];
          if (targetDb) {
            const backPropId = uid('prop');
            nextProp.relation = { ...nextProp.relation, syncedPropertyId: backPropId };
            const backProp: DatabaseProperty = {
              id: backPropId,
              name: targetDbId === dbId ? `${nextProp.name} (Linked)` : db.name,
              type: 'relation',
              width: 170,
              relation: {
                targetDatabaseId: dbId,
                twoWay: true,
                syncedPropertyId: propId,
                limit: 'unlimited',
              },
            };
            if (targetDbId === dbId) {
              nextDbs[dbId] = {
                ...db,
                properties: [...db.properties.map((p) => (p.id === propId ? nextProp : p)), backProp],
              };
              return { ...prev, databases: nextDbs };
            } else {
              nextDbs[targetDbId] = {
                ...targetDb,
                properties: [...targetDb.properties, backProp],
              };
            }
          }
        }

        nextDbs[dbId] = {
          ...db,
          properties: db.properties.map((p) => (p.id === propId ? nextProp : p)),
        };
        return { ...prev, databases: nextDbs };
      });
    },
    [commit]
  );

  const deleteDatabaseProperty = useCallback(
    (dbId: string, propId: string) => {
      updateDatabase(dbId, (db) => ({
        ...db,
        properties: db.properties.filter((p) => p.id !== propId || p.type === 'title'),
        views: db.views.map((v) => ({
          ...v,
          visiblePropertyIds: v.visiblePropertyIds.filter((id) => id !== propId),
        })),
      }));
    },
    [updateDatabase]
  );

  const reorderDatabaseProperties = useCallback(
    (dbId: string, fromIndex: number, toIndex: number) => {
      updateDatabase(dbId, (db) => ({
        ...db,
        properties: reorderListItems(db.properties, fromIndex, toIndex),
      }));
    },
    [updateDatabase]
  );

  const duplicateDatabase = useCallback(
    (dbId: string, opts?: { sourcePageId?: string; sourceBlockId?: string }): string | null => {
      const source = state.databases[dbId];
      if (!source) return null;
      const newDbId = uid('db');
      const now = new Date().toISOString();
      const clonedDb: Database = {
        ...cloneDeep(source),
        id: newDbId,
        name: `${source.name} (Copy)`,
        views: source.views.map((v) => ({ ...cloneDeep(v), id: uid('view') })),
        templates: source.templates.map((t) => ({ ...cloneDeep(t), id: uid('tpl') })),
        automations: source.automations.map((a) => ({ ...cloneDeep(a), id: uid('auto') })),
      };

      const sourceItems = Object.values(state.pages).filter(
        (p) => p.databaseId === dbId && !p.isTrashed
      );

      commit((prev) => {
        const nextPages: Record<string, Page> = { ...prev.pages };
        for (const item of sourceItems) {
          const itemId = uid('pg');
          nextPages[itemId] = {
            ...cloneDeep(item),
            id: itemId,
            parentId: newDbId,
            databaseId: newDbId,
            createdAt: now,
            updatedAt: now,
          };
        }

        let nextOrder = prev.pageOrder;
        let nextActive = prev.activePageId;

        if (opts?.sourcePageId && opts?.sourceBlockId && nextPages[opts.sourcePageId]) {
          const host = nextPages[opts.sourcePageId];
          const newBlock = createBlock('database_view', host.id, '', {
            databaseId: newDbId,
            viewId: clonedDb.views[0]?.id,
          });
          nextPages[host.id] = {
            ...host,
            blocks: insertBlockAfter(host.blocks, opts.sourceBlockId, newBlock),
            updatedAt: now,
          };
        } else {
          const wrapperId = uid('pg');
          nextPages[wrapperId] = {
            id: wrapperId,
            title: clonedDb.name,
            icon: clonedDb.icon,
            cover: '',
            coverPosition: 50,
            parentId: null,
            isDatabasePage: true,
            fullPageDatabaseId: newDbId,
            isFavorite: false,
            isTrashed: false,
            isPublic: true,
            style: { font: 'sans', smallText: false, fullWidth: true, locked: false },
            blocks: [],
            propertyValues: {},
            createdAt: now,
            updatedAt: now,
          };
          nextOrder = [...nextOrder, wrapperId];
          nextActive = wrapperId;
        }

        return {
          ...prev,
          databases: { ...prev.databases, [newDbId]: clonedDb },
          pages: nextPages,
          pageOrder: nextOrder,
          activePageId: nextActive,
        };
      });

      showToast(`Duplicated "${source.name}"`);
      return newDbId;
    },
    [state.databases, state.pages, commit, showToast]
  );

  const convertDatabaseToFullPage = useCallback(
    (dbId: string, opts?: { sourcePageId?: string; sourceBlockId?: string }): string | null => {
      const db = state.databases[dbId];
      if (!db) return null;
      const existingWrapper = Object.values(state.pages).find(
        (p) => p.isDatabasePage && p.fullPageDatabaseId === dbId && !p.isTrashed
      );
      if (existingWrapper) {
        navigateToPage(existingWrapper.id);
        showToast(`Opened "${db.name}" as full page`);
        return existingWrapper.id;
      }

      const wrapperId = uid('pg');
      const now = new Date().toISOString();

      commit((prev) => {
        const nextPages: Record<string, Page> = { ...prev.pages };
        const parentId = opts?.sourcePageId && nextPages[opts.sourcePageId] ? opts.sourcePageId : null;
        nextPages[wrapperId] = {
          id: wrapperId,
          title: db.name,
          icon: db.icon,
          cover: '',
          coverPosition: 50,
          parentId,
          isDatabasePage: true,
          fullPageDatabaseId: dbId,
          isFavorite: false,
          isTrashed: false,
          isPublic: true,
          style: { font: 'sans', smallText: false, fullWidth: true, locked: false },
          blocks: [],
          propertyValues: {},
          createdAt: now,
          updatedAt: now,
        };

        // Replace inline database block with a clean child_page link block so nothing is lost
        if (opts?.sourcePageId && opts?.sourceBlockId && nextPages[opts.sourcePageId]) {
          const host = nextPages[opts.sourcePageId];
          nextPages[host.id] = {
            ...host,
            blocks: updateBlockInTree(host.blocks, opts.sourceBlockId, (b) => ({
              ...b,
              type: 'child_page',
              content: db.name,
              properties: { childPageId: wrapperId },
            })),
            updatedAt: now,
          };
        }

        const nextOrder = parentId === null ? [...prev.pageOrder, wrapperId] : prev.pageOrder;
        return {
          ...prev,
          pages: nextPages,
          pageOrder: nextOrder,
          activePageId: wrapperId,
          peekPageId: null,
        };
      });

      showToast(`Converted "${db.name}" to full page`);
      return wrapperId;
    },
    [state.databases, state.pages, commit, navigateToPage, showToast]
  );

  const deleteDatabase = useCallback(
    (dbId: string, opts?: { sourcePageId?: string; sourceBlockId?: string }) => {
      const db = state.databases[dbId];
      if (!db) return;

      commit((prev) => {
        const nextPages: Record<string, Page> = { ...prev.pages };
        let nextOrder = prev.pageOrder;
        let nextActive = prev.activePageId;

        if (opts?.sourcePageId && opts?.sourceBlockId && nextPages[opts.sourcePageId]) {
          const host = nextPages[opts.sourcePageId];
          const remaining = deleteBlockFromTree(host.blocks, opts.sourceBlockId);
          nextPages[host.id] = {
            ...host,
            blocks: remaining.length > 0 ? remaining : [createBlock('paragraph', host.id, '')],
            updatedAt: new Date().toISOString(),
          };
          return { ...prev, pages: nextPages };
        }

        // Full-page database removal: trash wrapper page and switch to another page
        const wrapper = Object.values(nextPages).find(
          (p) => p.isDatabasePage && p.fullPageDatabaseId === dbId && !p.isTrashed
        );
        if (wrapper) {
          nextPages[wrapper.id] = { ...wrapper, isTrashed: true, isFavorite: false };
          nextOrder = nextOrder.filter((id) => id !== wrapper.id);
          if (nextActive === wrapper.id) {
            const fallback = Object.values(nextPages).find(
              (p) => !p.isTrashed && !p.databaseId && !p.spaceId && p.id !== wrapper.id
            );
            nextActive = fallback?.id || nextActive;
          }
        }
        return {
          ...prev,
          pages: nextPages,
          pageOrder: nextOrder,
          activePageId: nextActive,
        };
      });

      showToast(opts?.sourceBlockId ? `Removed inline database "${db.name}"` : `Moved "${db.name}" to Trash`);
    },
    [state.databases, commit, showToast]
  );

  const addDatabaseView = useCallback(
    (dbId: string, type: ViewType, name?: string): string => {
      const viewId = uid('view');
      updateDatabase(dbId, (db) => {
        const statusOrSelect = db.properties.find((p) => p.type === 'status' || p.type === 'select');
        const dateProp = db.properties.find((p) => p.type === 'date');
        const numProp = db.properties.find((p) => p.type === 'number');
        const defaultName =
          name ||
          (type === 'map'
            ? 'Map / Dashboard'
            : `${type.charAt(0).toUpperCase() + type.slice(1)} View`);
        const newView: DatabaseView = {
          id: viewId,
          name: defaultName,
          type,
          visiblePropertyIds: db.properties.slice(0, 6).map((p) => p.id),
          filters: { id: uid('fg'), combinator: 'AND', rules: [], groups: [] },
          sorts: [],
          groupByPropertyId: type === 'board' ? statusOrSelect?.id : undefined,
          datePropertyId: type === 'calendar' || type === 'timeline' ? dateProp?.id : undefined,
          cardPreview: type === 'gallery' ? 'cover' : undefined,
          timelineScale: type === 'timeline' ? 'month' : undefined,
          chartConfig:
            type === 'chart'
              ? {
                  chartType: 'bar',
                  xAxisPropertyId: statusOrSelect?.id || db.properties[0]?.id,
                  yAxisMode: numProp ? 'sum' : 'count',
                  yAxisPropertyId: numProp?.id,
                }
              : undefined,
          calculations: {},
        };
        return { ...db, views: [...db.views, newView] };
      });
      return viewId;
    },
    [updateDatabase]
  );

  const updateDatabaseView = useCallback(
    (dbId: string, viewId: string, updater: (v: DatabaseView) => DatabaseView) => {
      updateDatabase(dbId, (db) => ({
        ...db,
        views: db.views.map((v) => (v.id === viewId ? updater(v) : v)),
      }));
    },
    [updateDatabase]
  );

  const duplicateDatabaseView = useCallback(
    (dbId: string, viewId: string): string | null => {
      const db = state.databases[dbId];
      const source = db?.views.find((v) => v.id === viewId);
      if (!source) return null;
      const newViewId = uid('view');
      updateDatabase(dbId, (d) => ({
        ...d,
        views: [
          ...d.views,
          {
            ...cloneDeep(source),
            id: newViewId,
            name: `${source.name} (Copy)`,
          },
        ],
      }));
      return newViewId;
    },
    [state.databases, updateDatabase]
  );

  const deleteDatabaseView = useCallback(
    (dbId: string, viewId: string) => {
      updateDatabase(dbId, (db) => {
        if (db.views.length <= 1) return db;
        return { ...db, views: db.views.filter((v) => v.id !== viewId) };
      });
    },
    [updateDatabase]
  );

  const reorderDatabaseViews = useCallback(
    (dbId: string, fromIndex: number, toIndex: number) => {
      updateDatabase(dbId, (db) => ({
        ...db,
        views: reorderListItems(db.views, fromIndex, toIndex),
      }));
    },
    [updateDatabase]
  );

  const addDatabaseItem = useCallback(
    (dbId: string, initialProps: Record<string, any> = {}, templateId?: string): string => {
      const pageId = uid('pg');
      commit((prev) => {
        const db = prev.databases[dbId];
        if (!db) return prev;
        const tpl = templateId ? db.templates.find((t) => t.id === templateId) : undefined;
        const now = new Date().toISOString();
        const uniqueNumber = db.nextUniqueNumber || 1;
        const blocks = tpl
          ? tpl.blocks.map((b) => ({ ...cloneDeep(b), id: uid('blk'), parentId: pageId }))
          : [createBlock('paragraph', pageId, '')];

        const newPage: Page = {
          id: pageId,
          title: tpl ? `${tpl.name}` : 'Untitled',
          icon: tpl?.icon || db.icon || '📄',
          cover: '',
          coverPosition: 50,
          parentId: dbId,
          databaseId: dbId,
          isFavorite: false,
          isTrashed: false,
          isPublic: true,
          uniqueNumber,
          style: { font: 'sans', smallText: false, fullWidth: false, locked: false },
          blocks,
          propertyValues: {
            ...(tpl?.propertyValues || {}),
            ...initialProps,
          },
          createdAt: now,
          updatedAt: now,
        };

        let nextState: WorkspaceState = {
          ...prev,
          pages: { ...prev.pages, [pageId]: newPage },
          databases: {
            ...prev.databases,
            [dbId]: { ...db, nextUniqueNumber: uniqueNumber + 1 },
          },
        };

        // Execute page_added automations
        nextState = runDatabaseAutomations(nextState, dbId, { type: 'page_added', pageId });
        return nextState;
      });
      return pageId;
    },
    [commit]
  );

  const updateItemProperty = useCallback(
    (pageId: string, propId: string, value: any) => {
      commit((prev) => {
        const page = prev.pages[pageId];
        if (!page || !page.databaseId) return prev;
        const db = prev.databases[page.databaseId];
        if (!db) return prev;
        const prop = db.properties.find((p) => p.id === propId);
        if (!prop) return prev;

        let nextState: WorkspaceState;

        if (prop.type === 'title') {
          nextState = {
            ...prev,
            pages: {
              ...prev.pages,
              [pageId]: { ...page, title: String(value ?? ''), updatedAt: new Date().toISOString() },
            },
          };
        } else if (prop.type === 'relation') {
          const updatedPages = applyRelationUpdate(prev, pageId, propId, Array.isArray(value) ? value : []);
          nextState = { ...prev, pages: updatedPages };
        } else {
          nextState = {
            ...prev,
            pages: {
              ...prev.pages,
              [pageId]: {
                ...page,
                propertyValues: { ...page.propertyValues, [propId]: value },
                updatedAt: new Date().toISOString(),
              },
            },
          };
        }

        // Trigger property_edited automations
        nextState = runDatabaseAutomations(nextState, db.id, {
          type: 'property_edited',
          pageId,
          propertyId: propId,
          newValue: value,
        });

        // Dispatch DATABASE_ITEM_UPDATED to server bot listeners
        const valSummary =
          prop.type === 'status' || prop.type === 'select'
            ? prop.options?.find((o) => o.id === value)?.name || String(value)
            : typeof value === 'boolean'
            ? value
              ? 'Checked'
              : 'Unchecked'
            : String(value ?? '');
        nextState = dispatchBotEvent(nextState, {
          type: 'DATABASE_ITEM_UPDATED',
          databaseId: db.id,
          pageId,
          propName: prop.name,
          valueSummary: valSummary,
        });

        return nextState;
      });
    },
    [commit]
  );

  const saveDatabaseTemplate = useCallback(
    (dbId: string, tpl: Omit<DatabaseTemplate, 'id'>) => {
      updateDatabase(dbId, (db) => ({
        ...db,
        templates: [...db.templates, { ...tpl, id: uid('tpl') }],
      }));
      showToast(`Template "${tpl.name}" saved`);
    },
    [updateDatabase, showToast]
  );

  const deleteDatabaseTemplate = useCallback(
    (dbId: string, tplId: string) => {
      updateDatabase(dbId, (db) => ({
        ...db,
        templates: db.templates.filter((t) => t.id !== tplId),
      }));
    },
    [updateDatabase]
  );

  const saveDatabaseAutomation = useCallback(
    (dbId: string, auto: DatabaseAutomation) => {
      updateDatabase(dbId, (db) => {
        const exists = db.automations.some((a) => a.id === auto.id);
        return {
          ...db,
          automations: exists
            ? db.automations.map((a) => (a.id === auto.id ? auto : a))
            : [...db.automations, auto],
        };
      });
      showToast(`Automation "${auto.name}" saved`);
    },
    [updateDatabase, showToast]
  );

  const deleteDatabaseAutomation = useCallback(
    (dbId: string, autoId: string) => {
      updateDatabase(dbId, (db) => ({
        ...db,
        automations: db.automations.filter((a) => a.id !== autoId),
      }));
    },
    [updateDatabase]
  );

  const runActions = useCallback(
    (
      actions: AutomationAction[],
      context: { pageId?: string; databaseId?: string; afterBlockId?: string } = {}
    ) => {
      const executeStep = (stepActions: AutomationAction[], skipConfirmations = false) => {
        let navTarget: string | undefined;
        let urlTarget: string | undefined;
        let confirmStep: { message: string; remainingActions: AutomationAction[] } | undefined;
        let actionLogs: string[] = [];

        commit((prev) => {
          const res = executeActionChain(prev, stepActions, {
            ...context,
            skipConfirmations,
          });
          navTarget = res.navigateToPageId;
          urlTarget = res.openUrl;
          confirmStep = res.confirmationNeeded;
          actionLogs = res.logs;
          return res.state;
        });

        if (confirmStep) {
          const pending = confirmStep;
          setPendingConfirmation({
            message: pending.message,
            onConfirm: () => {
              setPendingConfirmation(null);
              executeStep(pending.remainingActions, true);
            },
          });
          return;
        }

        if (navTarget) {
          navigateToPage(navTarget);
        }
        if (urlTarget) {
          const a = document.createElement('a');
          a.href = urlTarget;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.click();
        }
        if (actionLogs.length > 0) {
          showToast(actionLogs[actionLogs.length - 1]);
        }
      };

      executeStep(actions, false);
    },
    [commit, navigateToPage, showToast]
  );

  const updateSettings = useCallback(
    (updater: (s: WorkspaceSettings) => WorkspaceSettings) => {
      commit((prev) => ({
        ...prev,
        settings: updater(prev.settings),
      }));
    },
    [commit]
  );

  const setPeekMode = useCallback(
    (mode: PeekMode) => {
      updateSettings((s) => ({ ...s, peekMode: mode }));
    },
    [updateSettings]
  );

  const loadFullDemoOS = useCallback(() => {
    const demo = createFullDemoWorkspace();
    setHistory((prev) =>
      pushHistory(prev, {
        ...demo,
        settings: {
          ...demo.settings,
          theme: prev.present.settings.theme,
          accentColor: prev.present.settings.accentColor,
        },
      })
    );
    setSettingsOpen(false);
    showToast('Loaded Full Demo OS');
  }, [showToast]);

  const resetWorkspace = useCallback(() => {
    clearWorkspaceStorage();
    const starter = createStarterWorkspace();
    setHistory(createHistory(starter));
    setSettingsOpen(false);
    showToast('Workspace reset to Start Here');
  }, [showToast]);

  const importWorkspaceState = useCallback(
    (next: WorkspaceState) => {
      setHistory((prev) => pushHistory(prev, ensureSocialInitialized(next)));
      showToast('Workspace imported');
    },
    [showToast]
  );

  const setSplitPageId = useCallback(
    (pageId: string | null) => {
      commit((prev) => ({ ...prev, splitPageId: pageId }), false);
    },
    [commit]
  );

  const updateSocial = useCallback(
    (updater: (s: SocialState) => SocialState, recordHistory = false) => {
      commit((prev) => {
        const ensured = ensureSocialInitialized(prev);
        return {
          ...ensured,
          social: updater(ensured.social!),
        };
      }, recordHistory);
    },
    [commit]
  );

  const toggleSocialMode = useCallback(() => {
    updateSocial((s) => {
      if (s.activeSpace === 'private') {
        const nextDms = { ...s.dms };
        if (s.activeDmId && nextDms[s.activeDmId]) {
          nextDms[s.activeDmId] = { ...nextDms[s.activeDmId], unreadCount: 0 };
        }
        return {
          ...s,
          socialModeActive: true,
          activeSpace: 'dm',
          dms: nextDms,
          activeProfileUserId: null,
          profileFullPage: false,
        };
      }
      return {
        ...s,
        activeSpace: 'private',
        socialModeActive: true,
        activeThreadMessageId: null,
        profileFullPage: false,
      };
    }, false);
    setSidebarOpen(true);
  }, [updateSocial]);

  const enterPrivateSpace = useCallback(() => {
    commit((prev) => {
      const ensured = ensureSocialInitialized(prev);
      const s = ensured.social!;
      const privatePage =
        ensured.pages[ensured.activePageId] && !ensured.pages[ensured.activePageId].spaceId
          ? ensured.activePageId
          : ensured.pageOrder[0] ||
            Object.values(ensured.pages).find((p) => !p.isTrashed && !p.spaceId && !p.databaseId)?.id ||
            ensured.activePageId;
      return {
        ...ensured,
        activePageId: privatePage,
        social: {
          ...s,
          activeSpace: 'private',
          socialModeActive: true,
          keepRailInPrivate: true,
          activeThreadMessageId: null,
          profileFullPage: false,
        },
      };
    }, false);
  }, [commit]);

  const enterDmSpace = useCallback(
    (
      dmId?: string,
      subView:
        | 'chat'
        | 'friends'
        | 'feed'
        | 'statuses'
        | 'broadcast'
        | 'polls'
        | 'democracy'
        | 'gaming'
        | 'board'
        | 'jobs'
        | 'network'
        | 'random' = 'chat'
    ) => {
      updateSocial((s) => {
        const targetDmId = dmId || s.activeDmId || Object.keys(s.dms)[0] || null;
        const nextDms = { ...s.dms };
        if (targetDmId && nextDms[targetDmId] && subView === 'chat') {
          nextDms[targetDmId] = { ...nextDms[targetDmId], unreadCount: 0 };
        }
        const normalizedSubView = subView === 'statuses' ? 'feed' : subView;
        const nextFeedFilter =
          s.feedFilter &&
          s.feedFilter !== 'statuses' &&
          s.feedFilter !== 'videos' &&
          s.feedFilter !== 'deliberative'
            ? s.feedFilter
            : 'all';
        return {
          ...s,
          socialModeActive: true,
          activeSpace: 'dm',
          activeDmId: targetDmId,
          dmSubView: normalizedSubView,
          feedFilter: nextFeedFilter,
          dms: nextDms,
          activeThreadMessageId: null,
          profileFullPage: false,
        };
      }, false);
      setSidebarOpen(true);
    },
    [updateSocial]
  );

  const setFeedFilter = useCallback(
    (filter: FeedFilterMode, tag: string | null = null) => {
      const safeFilter: FeedFilterMode = filter === 'statuses' ? 'all' : filter;
      updateSocial(
        (s) => ({
          ...s,
          socialModeActive: true,
          activeSpace: 'dm',
          dmSubView: 'feed',
          feedFilter: safeFilter,
          feedTagFilter: tag,
          activeThreadMessageId: null,
          profileFullPage: false,
        }),
        false
      );
      setSidebarOpen(true);
    },
    [updateSocial]
  );

  const enterLearningSpace = useCallback(
    (opts?: {
      disciplineId?: LearningDisciplineId;
      itemId?: string;
      lessonId?: string | null;
      viewMode?: 'library' | 'reader' | 'wikigraph';
    }) => {
      updateSocial((s) => {
        const curr = s.learning;
        const nextItem = opts?.itemId ? curr.items.find((it) => it.id === opts.itemId) : undefined;
        const nextDisc = opts?.disciplineId || nextItem?.disciplineId || curr.activeDisciplineId;
        return {
          ...s,
          socialModeActive: true,
          activeSpace: 'learning',
          activeThreadMessageId: null,
          profileFullPage: false,
          learning: {
            ...curr,
            activeDisciplineId: nextDisc,
            activeItemId: opts?.itemId ?? curr.activeItemId,
            activeLessonId: opts?.lessonId !== undefined ? opts.lessonId : opts?.itemId ? null : curr.activeLessonId,
            activeViewMode: opts?.viewMode ?? curr.activeViewMode,
          },
        };
      }, false);
      setSidebarOpen(true);
    },
    [updateSocial]
  );

  const enterServerChannel = useCallback(
    (serverId: string, channelId?: string) => {
      commit((prev) => {
        const ensured = ensureSocialInitialized(prev);
        const s = ensured.social!;
        const srv = s.servers[serverId];
        if (!srv) return prev;
        const targetChannel =
          (channelId && srv.channels.find((c) => c.id === channelId)) ||
          srv.channels.find((c) => c.id === s.activeChannelId && c.serverId === serverId) ||
          srv.channels[0];
        if (!targetChannel) return prev;

        const updatedChannels = srv.channels.map((c) =>
          c.id === targetChannel.id ? { ...c, unreadCount: 0 } : c
        );

        return {
          ...ensured,
          activePageId:
            targetChannel.type === 'workspace' && targetChannel.rootPageId
              ? targetChannel.rootPageId
              : ensured.activePageId,
          social: {
            ...s,
            socialModeActive: true,
            activeSpace: 'server',
            activeServerId: serverId,
            activeServerView: 'channel',
            activeSpaceSection: getSpaceSectionForChannelType(targetChannel.type),
            activeChannelId: targetChannel.id,
            activeThreadMessageId: null,
            memberListOpen: false,
            profileFullPage: false,
            servers: {
              ...s.servers,
              [serverId]: { ...srv, channels: updatedChannels },
            },
          },
        };
      }, false);
      setSidebarOpen(true);
    },
    [commit]
  );

  const enterServerWebsite = useCallback(
    (serverId: string) => {
      commit((prev) => {
        const ensured = ensureSocialInitialized(prev);
        const s = ensured.social!;
        const srv = s.servers[serverId];
        if (!srv) return prev;
        return {
          ...ensured,
          social: {
            ...s,
            socialModeActive: true,
            activeSpace: 'server',
            activeServerId: serverId,
            activeServerView: 'website',
            activeSpaceSection: 'home',
            activeThreadMessageId: null,
            activeServerProfileId: null,
            memberListOpen: false,
            profileFullPage: false,
          },
        };
      }, false);
      setSidebarOpen(true);
    },
    [commit]
  );

  const openQuickChat = useCallback(
    (conversationId?: string) => {
      updateSocial((s) => ({
        ...s,
        quickChatOpen: true,
        quickChatTargetId: conversationId || s.quickChatTargetId || s.activeDmId || Object.keys(s.dms)[0] || null,
      }), false);
    },
    [updateSocial]
  );

  const closeQuickChat = useCallback(() => {
    updateSocial((s) => ({ ...s, quickChatOpen: false }), false);
  }, [updateSocial]);

  const openUserProfile = useCallback(
    (userId: string, fullPage = false) => {
      updateSocial((s) => ({
        ...s,
        activeProfileUserId: userId,
        profileFullPage: fullPage,
      }), false);
    },
    [updateSocial]
  );

  const closeUserProfile = useCallback(() => {
    updateSocial((s) => ({
      ...s,
      activeProfileUserId: null,
      profileFullPage: false,
    }), false);
  }, [updateSocial]);

  const openServerProfile = useCallback(
    (serverId: string) => {
      updateSocial((s) => ({
        ...s,
        activeServerProfileId: serverId,
      }), false);
    },
    [updateSocial]
  );

  const closeServerProfile = useCallback(() => {
    updateSocial((s) => ({
      ...s,
      activeServerProfileId: null,
    }), false);
  }, [updateSocial]);

  const sendChatMessage = useCallback(
    (
      conversationId: string,
      opts: {
        content: string;
        attachments?: MessageAttachment[];
        replyToId?: string;
        threadParentId?: string;
        serverId?: string | null;
        embeddedDatabaseId?: string;
        embeddedWhiteboard?: WhiteboardData;
      }
    ) => {
      const trimmed = opts.content.trim();
      const hasEmbed = Boolean(opts.embeddedDatabaseId || opts.embeddedWhiteboard);
      if (!trimmed && (!opts.attachments || opts.attachments.length === 0) && !hasEmbed) return;

      let toastMsg: string | undefined;

      commit((prev) => {
        const ensured = ensureSocialInitialized(prev);
        const social = ensured.social!;
        const authorId = social.currentUserId;
        const now = new Date().toISOString();

        // Check if this is a Bot Slash Command
        if (trimmed.startsWith('/')) {
          const parsed = parseSlashCommandInput(trimmed);
          if (parsed) {
            const cmdRes = executeSlashCommand(ensured, {
              serverId: opts.serverId ?? social.activeServerId,
              conversationId,
              authorId,
              rawInput: trimmed,
            });
            if (cmdRes.botMessage) {
              toastMsg = cmdRes.toast;
              return cmdRes.state;
            }
          }
        }

        const msg: ChatMessage = {
          id: uid('msg'),
          conversationId,
          authorId,
          content: trimmed,
          createdAt: now,
          replyToId: opts.replyToId,
          threadParentId: opts.threadParentId,
          reactions: [],
          attachments: opts.attachments || [],
          embeddedDatabaseId: opts.embeddedDatabaseId,
          embeddedWhiteboard: opts.embeddedWhiteboard,
        };

        const existing = social.messages[conversationId] || [];
        const nextDms = { ...social.dms };
        if (nextDms[conversationId]) {
          nextDms[conversationId] = { ...nextDms[conversationId], lastActivityAt: now };
        }

        let nextState: WorkspaceState = {
          ...ensured,
          social: {
            ...social,
            dms: nextDms,
            messages: {
              ...social.messages,
              [conversationId]: [...existing, msg],
            },
          },
        };

        if (opts.serverId) {
          nextState = dispatchBotEvent(nextState, {
            type: 'MESSAGE_CREATE',
            serverId: opts.serverId,
            conversationId,
            message: msg,
          });
        }

        return nextState;
      }, false);

      if (toastMsg) showToast(toastMsg);
    },
    [commit, showToast]
  );

  const toggleMessageReaction = useCallback(
    (conversationId: string, messageId: string, emoji: string) => {
      updateSocial((s) => {
        const list = s.messages[conversationId] || [];
        const uidCurr = s.currentUserId;
        return {
          ...s,
          messages: {
            ...s.messages,
            [conversationId]: list.map((m) => {
              if (m.id !== messageId) return m;
              const existing = m.reactions.find((r) => r.emoji === emoji);
              let nextReactions = m.reactions;
              if (existing) {
                if (existing.userIds.includes(uidCurr)) {
                  nextReactions = m.reactions
                    .map((r) =>
                      r.emoji === emoji ? { ...r, userIds: r.userIds.filter((u) => u !== uidCurr) } : r
                    )
                    .filter((r) => r.userIds.length > 0);
                } else {
                  nextReactions = m.reactions.map((r) =>
                    r.emoji === emoji ? { ...r, userIds: [...r.userIds, uidCurr] } : r
                  );
                }
              } else {
                nextReactions = [...m.reactions, { emoji, userIds: [uidCurr] }];
              }
              return { ...m, reactions: nextReactions };
            }),
          },
        };
      }, false);
    },
    [updateSocial]
  );

  const editChatMessage = useCallback(
    (conversationId: string, messageId: string, content: string) => {
      updateSocial((s) => ({
        ...s,
        messages: {
          ...s.messages,
          [conversationId]: (s.messages[conversationId] || []).map((m) =>
            m.id === messageId ? { ...m, content, editedAt: new Date().toISOString() } : m
          ),
        },
      }), false);
    },
    [updateSocial]
  );

  const deleteChatMessage = useCallback(
    (conversationId: string, messageId: string) => {
      updateSocial((s) => ({
        ...s,
        activeThreadMessageId: s.activeThreadMessageId === messageId ? null : s.activeThreadMessageId,
        messages: {
          ...s.messages,
          [conversationId]: (s.messages[conversationId] || []).filter(
            (m) => m.id !== messageId && m.threadParentId !== messageId
          ),
        },
      }), false);
    },
    [updateSocial]
  );

  const togglePinMessage = useCallback(
    (conversationId: string, messageId: string) => {
      updateSocial((s) => ({
        ...s,
        messages: {
          ...s.messages,
          [conversationId]: (s.messages[conversationId] || []).map((m) =>
            m.id === messageId ? { ...m, pinned: !m.pinned } : m
          ),
        },
      }), false);
    },
    [updateSocial]
  );

  const triggerBotInteraction = useCallback(
    (conversationId: string, messageId: string, customId: string) => {
      let navId: string | undefined;
      let toastMsg: string | undefined;
      commit((prev) => {
        const ensured = ensureSocialInitialized(prev);
        const res = handleBotInteraction(ensured, {
          conversationId,
          messageId,
          customId,
          userId: ensured.social!.currentUserId,
        });
        navId = res.navigatePageId;
        toastMsg = res.toast;
        return res.state;
      }, false);

      if (navId) {
        const target = state.pages[navId];
        if (target?.databaseId) {
          openPeekPage(navId, target.databaseId);
        } else {
          navigateToPage(navId);
        }
      }
      if (toastMsg) showToast(toastMsg);
    },
    [commit, navigateToPage, openPeekPage, showToast, state.pages]
  );

  const saveMessageToWorkspaceAction = useCallback(
    (message: ChatMessage, targetPageId?: string) => {
      let title = '';
      commit((prev) => {
        const res = saveMessageToWorkspace(prev, message, targetPageId);
        title = res.targetPageTitle;
        return res.state;
      }, true);
      if (title) showToast(`Saved message to "${title}"`);
    },
    [commit, showToast]
  );

  const saveMediaToWorkspaceAction = useCallback(
    (
      item: { title: string; caption: string; mediaUrl: string; mediaType: 'image' | 'gif' | 'video'; authorName: string },
      targetPageId?: string
    ) => {
      let title = '';
      commit((prev) => {
        const res = saveMediaPostToWorkspace(prev, item, targetPageId);
        title = res.targetPageTitle;
        return res.state;
      }, true);
      if (title) showToast(`Saved "${item.title}" to "${title}"`);
    },
    [commit, showToast]
  );

  const publishPageToServerAction = useCallback(
    (pageId: string, serverId: string, channelId: string) => {
      let publishedId: string | null = null;
      commit((prev) => {
        const res = publishPageToServerChannel(prev, pageId, serverId, channelId);
        publishedId = res.publishedPageId;
        return res.state;
      }, true);
      if (publishedId) {
        const srvName = state.social?.servers[serverId]?.name || 'server';
        showToast(`Published page to ${srvName}`);
      }
    },
    [commit, showToast, state.social?.servers]
  );

  const createServerAction = useCallback(
    (opts: { name: string; icon?: string; accentColor?: string; description?: string }): string => {
      let createdId = '';
      commit((prev) => {
        const res = createNewServer(ensureSocialInitialized(prev), opts);
        createdId = res.serverId;
        return res.state;
      }, false);
      if (createdId) showToast(`Created space "${opts.name}"`);
      return createdId;
    },
    [commit, showToast]
  );

  const saveForumPostToWorkspaceAction = useCallback(
    (post: ForumPost, targetPageId?: string) => {
      let title = '';
      commit((prev) => {
        const res = saveForumPostToWorkspace(prev, post, targetPageId);
        title = res.targetPageTitle;
        return res.state;
      }, true);
      if (title) showToast(`Saved "${post.title}" to "${title}"`);
    },
    [commit, showToast]
  );

  const addStrangerToDmsAction = useCallback(
    (
      persona: RandomMatchPersona,
      transcript: { sender: 'me' | 'stranger'; content: string; createdAt: string }[]
    ) => {
      commit((prev) => addStrangerToFriendsAndDm(ensureSocialInitialized(prev), persona, transcript).state, false);
      showToast(`Added ${persona.displayName} to Direct Messages`);
    },
    [commit, showToast]
  );

  const createChannelAction = useCallback(
    (opts: {
      serverId: string;
      categoryId: string;
      name: string;
      type: ChannelType;
      topic?: string;
      isPublic?: boolean;
    }) => {
      commit((prev) => {
        const res = createServerChannel(ensureSocialInitialized(prev), opts);
        if (!res.state.social) return res.state;
        return {
          ...res.state,
          social: {
            ...res.state.social,
            activeServerView: 'channel',
            activeSpaceSection: getSpaceSectionForChannelType(opts.type),
          },
        };
      }, false);
      const label =
        opts.type === 'workspace'
          ? 'workspace page'
          : opts.type === 'media'
          ? 'gallery'
          : opts.type === 'voice'
          ? 'room'
          : 'channel';
      showToast(`Created ${label} "${opts.name}"`);
    },
    [commit, showToast]
  );

  // Global Workspace Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      // Undo / Redo (when not typing inside a plain input/textarea, or when Mod+Z pressed globally)
      if (mod && e.key.toLowerCase() === 'z' && !target?.closest('[data-formula-editor]')) {
        if (!inInput || e.shiftKey) {
          e.preventDefault();
          if (e.shiftKey) redo();
          else undo();
          return;
        }
      }

      // Quick Find: Cmd/Ctrl + K or Cmd/Ctrl + P
      if (mod && (e.key.toLowerCase() === 'k' || e.key.toLowerCase() === 'p')) {
        // Allow Cmd+K inside contenteditable with active text selection for Link
        if (e.key.toLowerCase() === 'k' && inInput) {
          const sel = window.getSelection();
          if (sel && sel.toString().length > 0) return;
        }
        e.preventDefault();
        setQuickFindOpen((v) => !v);
        return;
      }

      // Toggle Messages & Spaces (Dual-Mode): Cmd/Ctrl + Shift + M
      if (mod && e.shiftKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        toggleSocialMode();
        return;
      }

      // Toggle Sidebar: Cmd/Ctrl + \
      if (mod && e.key === '\\') {
        e.preventDefault();
        setSidebarOpen((v) => !v);
        return;
      }

      // Dark/Light Mode: Cmd/Ctrl + Shift + L
      if (mod && e.shiftKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        updateSettings((s) => ({ ...s, theme: s.theme === 'dark' ? 'light' : 'dark' }));
        return;
      }

      // New Page: Cmd/Ctrl + N
      if (mod && !e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        createPage(null);
        return;
      }

      // Go up one page level: Cmd/Ctrl + Shift + U
      if (mod && e.shiftKey && e.key.toLowerCase() === 'u') {
        e.preventDefault();
        goUpPageLevel();
        return;
      }

      // Back / Forward: Cmd/Ctrl + [ and ]
      if (mod && e.key === '[') {
        e.preventDefault();
        goBack();
        return;
      }
      if (mod && e.key === ']') {
        e.preventDefault();
        goForward();
        return;
      }

      // Help Drawer: Cmd/Ctrl + ? (or Cmd/Ctrl + Shift + /)
      if (mod && (e.key === '?' || (e.shiftKey && e.key === '/'))) {
        e.preventDefault();
        setHelpOpen((v) => !v);
        return;
      }

      // Escape closes top-most modal
      if (e.key === 'Escape') {
        if (pendingConfirmation) {
          setPendingConfirmation(null);
        } else if (quickFindOpen) {
          setQuickFindOpen(false);
        } else if (helpOpen) {
          setHelpOpen(false);
        } else if (settingsOpen) {
          setSettingsOpen(false);
        } else if (trashOpen) {
          setTrashOpen(false);
        } else if (exportOpen) {
          setExportOpen(false);
        } else if (state.social?.activeServerProfileId) {
          closeServerProfile();
        } else if (state.social?.activeProfileUserId) {
          closeUserProfile();
        } else if (state.social?.serverSettingsServerId) {
          updateSocial((s) => ({ ...s, serverSettingsServerId: null }), false);
        } else if (state.peekPageId) {
          closePeekPage();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    undo,
    redo,
    updateSettings,
    createPage,
    goUpPageLevel,
    goBack,
    goForward,
    pendingConfirmation,
    quickFindOpen,
    helpOpen,
    settingsOpen,
    trashOpen,
    exportOpen,
    state.peekPageId,
    state.social?.activeProfileUserId,
    state.social?.serverSettingsServerId,
    closePeekPage,
    toggleSocialMode,
    closeUserProfile,
    updateSocial,
  ]);

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      state,
      canUndo: checkCanUndo(history),
      canRedo: checkCanRedo(history),
      undo,
      redo,
      toast,
      showToast,
      pendingConfirmation,
      dismissConfirmation: () => setPendingConfirmation(null),
      sidebarOpen,
      setSidebarOpen,
      quickFindOpen,
      setQuickFindOpen,
      settingsOpen,
      setSettingsOpen,
      settingsTab,
      setSettingsTab,
      openSettingsTab,
      helpOpen,
      setHelpOpen,
      trashOpen,
      setTrashOpen,
      exportOpen,
      setExportOpen,
      navigateToPage,
      goBack,
      goForward,
      goUpPageLevel,
      openPeekPage,
      closePeekPage,
      createPage,
      updatePage,
      trashPage,
      restorePage,
      permanentlyDeletePage,
      reparentPage,
      updatePageBlocks,
      updateSyncedBlock,
      createSyncedBlockGroup,
      createDatabase,
      updateDatabase,
      duplicateDatabase,
      convertDatabaseToFullPage,
      deleteDatabase,
      addDatabaseProperty,
      updateDatabaseProperty,
      deleteDatabaseProperty,
      reorderDatabaseProperties,
      addDatabaseView,
      updateDatabaseView,
      duplicateDatabaseView,
      deleteDatabaseView,
      reorderDatabaseViews,
      addDatabaseItem,
      updateItemProperty,
      saveDatabaseTemplate,
      deleteDatabaseTemplate,
      saveDatabaseAutomation,
      deleteDatabaseAutomation,
      runActions,
      updateSettings,
      setPeekMode,
      setSplitPageId,
      loadFullDemoOS,
      resetWorkspace,
      importWorkspaceState,
      updateSocial,
      toggleSocialMode,
      enterPrivateSpace,
      enterDmSpace,
      enterLearningSpace,
      enterServerChannel,
      enterServerWebsite,
      setFeedFilter,
      openQuickChat,
      closeQuickChat,
      openUserProfile,
      closeUserProfile,
      openServerProfile,
      closeServerProfile,
      sendChatMessage,
      toggleMessageReaction,
      editChatMessage,
      deleteChatMessage,
      togglePinMessage,
      triggerBotInteraction,
      saveMessageToWorkspace: saveMessageToWorkspaceAction,
      saveMediaToWorkspace: saveMediaToWorkspaceAction,
      saveForumPostToWorkspace: saveForumPostToWorkspaceAction,
      addStrangerToDms: addStrangerToDmsAction,
      publishPageToServer: publishPageToServerAction,
      createServer: createServerAction,
      createChannel: createChannelAction,
    }),
    [
      state,
      history,
      undo,
      redo,
      toast,
      showToast,
      pendingConfirmation,
      sidebarOpen,
      quickFindOpen,
      settingsOpen,
      settingsTab,
      openSettingsTab,
      helpOpen,
      trashOpen,
      exportOpen,
      navigateToPage,
      goBack,
      goForward,
      goUpPageLevel,
      openPeekPage,
      closePeekPage,
      createPage,
      updatePage,
      trashPage,
      restorePage,
      permanentlyDeletePage,
      reparentPage,
      updatePageBlocks,
      updateSyncedBlock,
      createSyncedBlockGroup,
      createDatabase,
      updateDatabase,
      duplicateDatabase,
      convertDatabaseToFullPage,
      deleteDatabase,
      addDatabaseProperty,
      updateDatabaseProperty,
      deleteDatabaseProperty,
      reorderDatabaseProperties,
      addDatabaseView,
      updateDatabaseView,
      duplicateDatabaseView,
      deleteDatabaseView,
      reorderDatabaseViews,
      addDatabaseItem,
      updateItemProperty,
      saveDatabaseTemplate,
      deleteDatabaseTemplate,
      saveDatabaseAutomation,
      deleteDatabaseAutomation,
      runActions,
      updateSettings,
      setPeekMode,
      setSplitPageId,
      loadFullDemoOS,
      resetWorkspace,
      importWorkspaceState,
      updateSocial,
      toggleSocialMode,
      enterPrivateSpace,
      enterDmSpace,
      enterLearningSpace,
      enterServerChannel,
      enterServerWebsite,
      setFeedFilter,
      openQuickChat,
      closeQuickChat,
      openUserProfile,
      closeUserProfile,
      openServerProfile,
      closeServerProfile,
      sendChatMessage,
      toggleMessageReaction,
      editChatMessage,
      deleteChatMessage,
      togglePinMessage,
      triggerBotInteraction,
      saveMessageToWorkspaceAction,
      saveMediaToWorkspaceAction,
      saveForumPostToWorkspaceAction,
      addStrangerToDmsAction,
      publishPageToServerAction,
      createServerAction,
      createChannelAction,
    ]
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
};

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}

export { updateBlockInTree };
