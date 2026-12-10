import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Bookmark,
  BookOpen,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronsLeft,
  Compass,
  Database as DatabaseIcon,
  FilePlus2,
  FileText,
  Film,
  Flag,
  Flame,
  Gamepad2,
  Globe,
  GraduationCap,
  GripVertical,
  Headphones,
  Image as ImageIcon,
  Landmark,
  LayoutGrid,
  ListMusic,
  Lock,
  MapPin,
  MessageSquare,
  Network,
  Pencil,
  Plus,
  Radio,
  Search,
  Settings,
  ShieldCheck,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Star,
  Store,
  Trash2,
  UserCheck,
  Users,
  Video,
  Vote,
  X,
  Zap,
} from 'lucide-react';
import {
  BoardListingType,
  ChannelType,
  FeedFilterMode,
  GameGenre,
  Page,
  ServerChannel,
  SpaceSection,
} from '../types/workspace';
import { useWorkspace } from '../store/WorkspaceContext';
import {
  computeDisciplineProgress,
  prioritizeDisciplinesBySubjects,
  resolveMatchingDisciplinesForSubjects,
} from '../engine/learning';
import { collectPublicDeliberativePosts } from '../engine/forum';
import {
  buildLatestStatusesList,
  buildLatestStoriesList,
  deleteChannelFromList,
  filterChannelsBySection,
  reorderChannelsInSection,
  resolveActiveSpaceSection,
  updateChannelInList,
} from '../engine/spaceStudio';
import { formatRelativeTime } from '../engine/socialActions';
import { computeWeeklyGigCapacity, toggleBoardVisibleType } from '../engine/communityHubs';
import { removeNetworkOption } from '../engine/networking';
import { BROADCAST_CATEGORIES } from '../engine/broadcast';
import { createSeededNetworkingState } from '../data/networkingSeedData';
import {
  createSeededBroadcastState,
  createSeededDemocracyState,
} from '../data/broadcastDemocracySeedData';
import {
  createSeededJobsHub,
  DEFAULT_BOARD_VISIBLE_TYPES,
} from '../data/communityHubsSeedData';
import { UserAvatar } from './social/UserAvatar';
import { FluentEmoji } from './FluentEmoji';

export const Sidebar: React.FC = () => {
  const {
    state,
    sidebarOpen,
    setSidebarOpen,
    navigateToPage,
    createPage,
    createDatabase,
    trashPage,
    reparentPage,
    updateSettings,
    setQuickFindOpen,
    setSettingsOpen,
    openSettingsTab,
    setTrashOpen,
    enterDmSpace,
    enterLearningSpace,
    enterServerChannel,
    enterServerWebsite,
    setFeedFilter,
    openUserProfile,
    updateSocial,
    createChannel,
  } = useWorkspace();

  const [peekHover, setPeekHover] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({
    page_start_here: true,
    page_os_home: true,
    page_srv_atelier_wiki: true,
  });
  const [expandedDisciplines, setExpandedDisciplines] = useState<Record<string, boolean>>({
    philosophy: true,
    maths_science: true,
    health_psychology: false,
    law_politics: false,
    history_culture: false,
    design_craft: false,
  });
  const [expandedCourses, setExpandedCourses] = useState<Record<string, boolean>>({
    learn_epistemology: true,
  });
  const [expandedSpaceSections, setExpandedSpaceSections] = useState<
    Record<'discuss' | 'workspaces' | 'media' | 'rooms', boolean>
  >({
    discuss: true,
    workspaces: true,
    media: true,
    rooms: true,
  });
  const [draggedPageId, setDraggedPageId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [dmSearch, setDmSearch] = useState('');
  const [chatSidebarTab, setChatSidebarTab] = useState<'chats' | 'statuses' | 'stories'>('chats');
  const [newChModal, setNewChModal] = useState<{ serverId: string; categoryId: string } | null>(null);
  const [newChName, setNewChName] = useState('');
  const [newChType, setNewChType] = useState<ChannelType>('text');
  const [newChPublic, setNewChPublic] = useState(true);
  const [editingChannelId, setEditingChannelId] = useState<string | null>(null);
  const [editingChannelName, setEditingChannelName] = useState('');
  const [draggedChannelId, setDraggedChannelId] = useState<string | null>(null);
  const [dropChannelId, setDropChannelId] = useState<string | null>(null);

  const social = state.social;
  const activeSpace = social?.activeSpace || 'private';
  const sidebarWidth = Math.max(200, Math.min(420, state.settings.sidebarWidth || 256));

  // Private OS pages only (exclude server workspace pages)
  const privatePages = useMemo(
    () => Object.values(state.pages).filter((p) => !p.isTrashed && !p.databaseId && !p.spaceId),
    [state.pages]
  );

  const favorites = useMemo(
    () => privatePages.filter((p) => p.isFavorite),
    [privatePages]
  );

  const trashedCount = useMemo(
    () => Object.values(state.pages).filter((p) => p.isTrashed).length,
    [state.pages]
  );

  const rootPages = useMemo(() => {
    const ordered: Page[] = [];
    const seen = new Set<string>();
    for (const id of state.pageOrder) {
      const p = state.pages[id];
      if (p && !p.isTrashed && !p.databaseId && !p.spaceId && p.parentId === null) {
        ordered.push(p);
        seen.add(id);
      }
    }
    for (const p of privatePages) {
      if (p.parentId === null && !seen.has(p.id)) {
        ordered.push(p);
      }
    }
    return ordered;
  }, [state.pageOrder, state.pages, privatePages]);

  const childrenMap = useMemo(() => {
    const map: Record<string, Page[]> = {};
    for (const p of Object.values(state.pages)) {
      if (!p.isTrashed && !p.databaseId && p.parentId) {
        if (!map[p.parentId]) map[p.parentId] = [];
        map[p.parentId].push(p);
      }
    }
    return map;
  }, [state.pages]);

  const toggleExpand = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = sidebarWidth;
    const onMove = (ev: MouseEvent) => {
      const nextW = Math.max(200, Math.min(420, startW + (ev.clientX - startX)));
      updateSettings((s) => ({ ...s, sidebarWidth: nextW }));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const renderIcon = (icon: string, isDb?: boolean) => {
    if (icon) {
      return <FluentEmoji emoji={icon} size={16} />;
    }
    return isDb ? (
      <DatabaseIcon className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
    ) : (
      <FluentEmoji emoji="📄" size={16} />
    );
  };

  const renderPageNode = (page: Page, depth = 0) => {
    const kids = childrenMap[page.id] || [];
    const isExpanded = Boolean(expandedIds[page.id]);
    const isActive = state.activePageId === page.id;
    const isDropTarget = dropTargetId === page.id;

    return (
      <div key={page.id}>
        <div
          draggable
          onDragStart={(e) => {
            setDraggedPageId(page.id);
            e.dataTransfer.setData('text/page-id', page.id);
            e.dataTransfer.effectAllowed = 'move';
          }}
          onDragOver={(e) => {
            if (draggedPageId && draggedPageId !== page.id) {
              e.preventDefault();
              setDropTargetId(page.id);
            }
          }}
          onDragLeave={() => {
            if (dropTargetId === page.id) setDropTargetId(null);
          }}
          onDrop={(e) => {
            e.preventDefault();
            const src = e.dataTransfer.getData('text/page-id') || draggedPageId;
            if (src && src !== page.id) {
              reparentPage(src, page.id);
              setExpandedIds((prev) => ({ ...prev, [page.id]: true }));
            }
            setDraggedPageId(null);
            setDropTargetId(null);
          }}
          onDragEnd={() => {
            setDraggedPageId(null);
            setDropTargetId(null);
          }}
          className={`group flex items-center gap-1 pr-1.5 py-1 rounded-md text-sm transition-colors ${
            isActive
              ? 'bg-neutral-200/80 dark:bg-[#232329] text-neutral-900 dark:text-neutral-50 font-medium'
              : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#232329]/60'
          } ${isDropTarget ? 'ring-1 ring-[var(--accent)] bg-[var(--accent-soft)]' : ''}`}
          style={{ paddingLeft: `${8 + depth * 14}px` }}
        >
          <button
            type="button"
            aria-label={isExpanded ? `Collapse ${page.title}` : `Expand ${page.title}`}
            onClick={(e) => toggleExpand(page.id, e)}
            className={`p-0.5 rounded hover:bg-neutral-200 dark:hover:bg-[#2C2C34] text-neutral-400 transition-colors ${
              kids.length === 0 ? 'opacity-30' : 'opacity-100'
            }`}
          >
            {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => navigateToPage(page.id)}
            className="flex-1 flex items-center gap-2 min-w-0 text-left truncate py-0.5"
          >
            {renderIcon(page.icon, page.isDatabasePage)}
            <span className="truncate">{page.title || 'Untitled'}</span>
          </button>

          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
            <button
              type="button"
              aria-label={`Add subpage to ${page.title}`}
              title="Add subpage"
              onClick={(e) => {
                e.stopPropagation();
                setExpandedIds((prev) => ({ ...prev, [page.id]: true }));
                createPage(page.id);
              }}
              className="p-1 rounded hover:bg-neutral-200 dark:hover:bg-[#2C2C34] text-neutral-500 dark:text-[#9A9AA6]"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label={`Delete ${page.title}`}
              title="Move to trash"
              onClick={(e) => {
                e.stopPropagation();
                trashPage(page.id);
              }}
              className="p-1 rounded hover:bg-neutral-200 dark:hover:bg-[#2C2C34] text-neutral-500 hover:text-red-600 dark:text-[#9A9AA6] dark:hover:text-red-400"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {isExpanded && kids.length > 0 && (
          <div>{kids.map((child) => renderPageNode(child, depth + 1))}</div>
        )}
      </div>
    );
  };

  // --- CONTEXT 1: PRIVATE PERSONAL JOURNAL SIDEBAR ---
  const renderPrivateSidebar = () => (
    <>
      {/* Primary Utility Actions */}
      <div className="px-2 py-1.5 space-y-0.5">
        <button
          type="button"
          onClick={() => setQuickFindOpen(true)}
          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-sm text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-[#232329] transition-colors"
        >
          <span className="flex items-center gap-2">
            <Search className="w-4 h-4 text-neutral-400" />
            <span>Quick Find</span>
          </span>
          <kbd className="text-[11px] font-mono text-neutral-400">⌘K</kbd>
        </button>

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-sm text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-[#232329] transition-colors"
        >
          <Settings className="w-4 h-4 text-neutral-400" />
          <span>Settings & Demo OS</span>
        </button>
      </div>

      {/* Scrollable Private Tree Area */}
      <nav aria-label="Workspace pages" className="flex-1 overflow-y-auto px-2 py-2 space-y-4">
        {state.settings.modules.favorites && favorites.length > 0 && (
          <div>
            <div className="px-2.5 mb-1 text-xs font-medium text-neutral-400 dark:text-[#666672]">
              Favorites
            </div>
            <div className="space-y-0.5">
              {favorites.map((page) => (
                <button
                  key={`fav_${page.id}`}
                  type="button"
                  onClick={() => navigateToPage(page.id)}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-sm transition-colors ${
                    state.activePageId === page.id
                      ? 'bg-neutral-200/80 dark:bg-[#232329] text-neutral-900 dark:text-neutral-50 font-medium'
                      : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#232329]/60'
                  }`}
                >
                  {renderIcon(page.icon, page.isDatabasePage)}
                  <span className="truncate flex-1 text-left">{page.title || 'Untitled'}</span>
                  <Star className="w-3 h-3 text-amber-500 fill-amber-500 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}

        <div
          onDragOver={(e) => {
            if (draggedPageId) e.preventDefault();
          }}
          onDrop={(e) => {
            if (dropTargetId) return;
            const src = e.dataTransfer.getData('text/page-id') || draggedPageId;
            if (src) reparentPage(src, null);
            setDraggedPageId(null);
          }}
        >
          <div className="flex items-center justify-between px-2.5 mb-1">
            <span className="text-xs font-medium text-neutral-400 dark:text-[#666672]">
              Workspace
            </span>
            <button
              type="button"
              aria-label="New page"
              title="New page (Cmd/Ctrl + N)"
              onClick={() => createPage(null)}
              className="p-1 rounded text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-200/70 dark:hover:bg-[#232329]"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-0.5">
            {rootPages.map((page) => renderPageNode(page, 0))}
          </div>

          <div className="mt-2 pt-2 border-t border-neutral-200/70 dark:border-[#27272E]/70 space-y-0.5">
            <button
              type="button"
              onClick={() => createPage(null)}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-200/60 dark:hover:bg-[#232329] transition-colors"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>Add a page</span>
            </button>
            {state.settings.modules.databases && (
              <button
                type="button"
                onClick={() => createDatabase({ name: 'New Database', asFullPage: true })}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-200/60 dark:hover:bg-[#232329] transition-colors"
              >
                <DatabaseIcon className="w-3.5 h-3.5" />
                <span>New full-page database</span>
              </button>
            )}
          </div>
        </div>
      </nav>

      {/* Bottom Footer: Trash */}
      {state.settings.modules.trash && (
        <div className="p-2 border-t border-neutral-200/80 dark:border-[#27272E]/80">
          <button
            type="button"
            onClick={() => setTrashOpen(true)}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-sm text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-[#232329] transition-colors"
          >
            <span className="flex items-center gap-2">
              <Trash2 className="w-4 h-4 text-neutral-400" />
              <span>Trash</span>
            </span>
            {trashedCount > 0 && (
              <span className="text-xs font-mono tabular-nums text-neutral-400">{trashedCount}</span>
            )}
          </button>
        </div>
      )}
    </>
  );

  // --- CONTEXT 2: DIRECT MESSAGES, DISCOVERY FEED & DEMOCRATIC POLLS SIDEBAR ---
  const renderDmSidebar = () => {
    if (!social) return null;
    const isBroadcastTab = social.dmSubView === 'broadcast';
    const isPollsTab = social.dmSubView === 'polls';
    const isDemocracyTab = social.dmSubView === 'democracy';
    const isGamingTab = social.dmSubView === 'gaming';
    const isBoardTab = social.dmSubView === 'board';
    const isJobsTab = social.dmSubView === 'jobs';
    const isNetworkTab = social.dmSubView === 'network' || social.dmSubView === 'random';
    const isFeedTab = social.dmSubView === 'feed' || social.dmSubView === 'statuses';
    const activeFeedFilter: FeedFilterMode =
      social.feedFilter &&
      social.feedFilter !== 'statuses' &&
      social.feedFilter !== 'videos' &&
      social.feedFilter !== 'deliberative'
        ? social.feedFilter
        : 'all';

    const publicDeliberations = collectPublicDeliberativePosts(social);

    if (isBroadcastTab) {
      const bc = social.broadcast || createSeededBroadcastState();
      const liveNowCount = bc.streams.filter((s) => s.status === 'live').length;
      return (
        <nav aria-label="Live and podcasts navigation" className="flex-1 overflow-y-auto px-2 py-2.5 space-y-4">
          <div className="space-y-0.5">
            <div className="px-2.5 mb-1.5 text-[11px] font-medium text-neutral-400 dark:text-[#666672]">
              Broadcast Studio
            </div>
            {(
              [
                { id: 'live', label: 'Live Now', icon: <Radio className="w-4 h-4 text-rose-500" />, count: liveNowCount },
                { id: 'podcasts', label: 'Podcasts', icon: <Headphones className="w-4 h-4 text-neutral-400" />, count: bc.shows.length },
                { id: 'videos', label: 'Videos & Shows', icon: <Film className="w-4 h-4 text-neutral-400" /> },
                { id: 'subscriptions', label: 'Library & Queue', icon: <ListMusic className="w-4 h-4 text-neutral-400" />, count: bc.queueEpisodeIds.length },
              ] as const
            ).map((item) => {
              const active = bc.activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    updateSocial(
                      (s) => ({
                        ...s,
                        broadcast: {
                          ...(s.broadcast || createSeededBroadcastState()),
                          activeTab: item.id,
                        },
                      }),
                      false
                    )
                  }
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-sm transition-colors ${
                    active
                      ? 'bg-neutral-200/80 dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF] font-medium'
                      : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]/60'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </span>
                  {'count' in item && item.count !== undefined && (
                    <span className="text-[11px] font-mono tabular-nums text-neutral-400 dark:text-[#666672]">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div>
            <div className="px-2.5 mb-1.5 text-[11px] font-medium text-neutral-400 dark:text-[#666672]">
              Categories
            </div>
            <div className="space-y-0.5">
              {BROADCAST_CATEGORIES.map((cat) => {
                const selected = bc.selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() =>
                      updateSocial(
                        (s) => ({
                          ...s,
                          broadcast: {
                            ...(s.broadcast || createSeededBroadcastState()),
                            selectedCategory: cat,
                          },
                        }),
                        false
                      )
                    }
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                      selected
                        ? 'bg-[var(--accent-soft)] text-neutral-900 dark:text-[#ECECEF] font-medium'
                        : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]/60'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>
        </nav>
      );
    }

    if (isDemocracyTab) {
      const dem = social.democracy || createSeededDemocracyState();
      return (
        <nav aria-label="Democracy and political parties navigation" className="flex-1 overflow-y-auto px-2 py-2.5 space-y-4">
          <div className="px-1">
            <div
              className={`px-2.5 py-2 rounded-lg border text-[11px] flex items-center justify-between gap-2 ${
                dem.isCurrentUserVerified
                  ? 'bg-emerald-500/8 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-500/8 border-amber-500/25 text-amber-700 dark:text-amber-300'
              }`}
            >
              <span className="flex items-center gap-1.5 font-semibold truncate">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{dem.isCurrentUserVerified ? 'Verified Citizen' : 'Unverified Guest'}</span>
              </span>
              <span className="font-mono text-[10px] opacity-80">
                {dem.isCurrentUserVerified ? 'ID OK' : 'LOCKED'}
              </span>
            </div>
          </div>

          <div className="space-y-0.5">
            <div className="px-2.5 mb-1.5 text-[11px] font-medium text-neutral-400 dark:text-[#666672]">
              Civic Assembly
            </div>
            {(
              [
                { id: 'mandate', label: "People's Mandate", icon: <Sparkles className="w-4 h-4 text-blue-500" />, count: dem.policyItems.length },
                { id: 'parties', label: 'Parties & Movements', icon: <Flag className="w-4 h-4 text-neutral-400" />, count: dem.parties.length },
                { id: 'threads', label: 'Verified Threads', icon: <BadgeCheck className="w-4 h-4 text-neutral-400" />, count: dem.threads.length },
                { id: 'ballots', label: 'Official Ballots', icon: <Vote className="w-4 h-4 text-neutral-400" />, count: (social.politicalMeasures || []).length },
              ] as const
            ).map((item) => {
              const active = dem.activeTab === item.id && (item.id !== 'parties' || !dem.activePartyId);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    updateSocial(
                      (s) => ({
                        ...s,
                        democracy: {
                          ...(s.democracy || createSeededDemocracyState()),
                          activeTab: item.id,
                          activePartyId: null,
                        },
                      }),
                      false
                    )
                  }
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-sm transition-colors ${
                    active
                      ? 'bg-neutral-200/80 dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF] font-medium'
                      : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]/60'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-neutral-400 dark:text-[#666672]">
                    {item.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div>
            <div className="px-2.5 mb-1.5 text-[11px] font-medium text-neutral-400 dark:text-[#666672]">
              Grassroots Party Walls
            </div>
            <div className="space-y-0.5">
              {dem.parties.map((party) => {
                const selected = dem.activeTab === 'parties' && dem.activePartyId === party.id;
                return (
                  <button
                    key={party.id}
                    type="button"
                    onClick={() =>
                      updateSocial(
                        (s) => ({
                          ...s,
                          democracy: {
                            ...(s.democracy || createSeededDemocracyState()),
                            activeTab: 'parties',
                            activePartyId: party.id,
                          },
                        }),
                        false
                      )
                    }
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                      selected
                        ? 'bg-[var(--accent-soft)] text-neutral-900 dark:text-[#ECECEF] font-medium'
                        : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]/60'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span>{party.emblem}</span>
                      <span className="truncate">{party.name}</span>
                    </span>
                    <span className="text-[10px] font-mono tabular-nums text-neutral-400 shrink-0">
                      {party.memberIds.length}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </nav>
      );
    }

    if (isNetworkTab) {
      const net = social.networking || createSeededNetworkingState();
      return (
        <nav aria-label="Meet and network navigation" className="flex-1 overflow-y-auto px-2 py-2.5 space-y-4">
          <div className="space-y-1">
            <div className="px-2.5 mb-1.5 text-[11px] font-medium text-neutral-400 dark:text-[#666672]">
              Discovery
            </div>
            <button
              type="button"
              onClick={() => enterDmSpace(undefined, 'network')}
              className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm transition-colors ${
                social.dmSubView === 'network'
                  ? 'bg-neutral-200/80 dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF] font-medium'
                  : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]/60'
              }`}
            >
              <LayoutGrid className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>People Grid</span>
            </button>
            <button
              type="button"
              data-testid="sidebar-network-random-btn"
              onClick={() => enterDmSpace(undefined, 'random')}
              className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                social.dmSubView === 'random'
                  ? 'bg-blue-600 text-white'
                  : 'bg-blue-600/10 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 hover:bg-blue-600/20'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <Shuffle className="w-4 h-4 shrink-0" />
                <span className="truncate">Random Match</span>
              </span>
              <span className="text-[10px] font-mono uppercase opacity-80 shrink-0">1:1</span>
            </button>
          </div>

          <div className="px-1">
            <button
              type="button"
              onClick={() =>
                updateSocial(
                  (s) => {
                    const prev = s.networking || createSeededNetworkingState();
                    return {
                      ...s,
                      networking: {
                        ...prev,
                        locationFilterEnabled: !prev.locationFilterEnabled,
                      },
                    };
                  },
                  false
                )
              }
              className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] text-xs font-medium text-neutral-800 dark:text-[#ECECEF] hover:border-neutral-300 dark:hover:border-[#3A3A47] transition-colors"
            >
              <span className="flex items-center gap-2 min-w-0">
                {net.locationFilterEnabled ? (
                  <MapPin className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                ) : (
                  <Globe className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                )}
                <span className="truncate">Location Filter</span>
              </span>
              <span
                className={`text-[10px] font-mono font-semibold ${
                  net.locationFilterEnabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-neutral-400'
                }`}
              >
                {net.locationFilterEnabled ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>

          <div>
            <div className="flex items-center justify-between px-2.5 mb-1.5">
              <span className="text-[11px] font-medium text-neutral-400 dark:text-[#666672]">
                Remembered Options
              </span>
              <span className="text-[10px] font-mono tabular-nums text-neutral-400">
                {net.savedOptions.length}
              </span>
            </div>
            {net.savedOptions.length === 0 ? (
              <div className="px-2.5 text-[11px] text-neutral-400 dark:text-[#666672]">
                Search &amp; add options on the grid to remember your filters.
              </div>
            ) : (
              <div className="px-1.5 flex flex-wrap gap-1">
                {net.savedOptions.map((opt) => (
                  <span
                    key={opt}
                    className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-md text-[11px] font-medium bg-blue-600/12 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300"
                  >
                    <span>{opt}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${opt}`}
                      onClick={() =>
                        updateSocial(
                          (s) => {
                            const prev = s.networking || createSeededNetworkingState();
                            return {
                              ...s,
                              networking: {
                                ...prev,
                                savedOptions: removeNetworkOption(prev.savedOptions, opt),
                              },
                            };
                          },
                          false
                        )
                      }
                      className="p-0.5 rounded hover:bg-blue-600/20"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </nav>
      );
    }

    if (isGamingTab) {
      const games = social.games || [];
      const activeGenre = social.gameGenreFilter || 'All';
      const genres: (GameGenre | 'All')[] = [
        'All',
        'Adventure',
        'Strategy',
        'Mystery',
        'Indie RPG',
        'Co-op',
        'Puzzle',
      ];
      return (
        <nav aria-label="Gaming genres" className="flex-1 overflow-y-auto px-2 py-2.5 space-y-4">
          <div>
            <div className="px-2.5 mb-1.5 text-[11px] font-medium text-neutral-400 dark:text-[#666672]">
              Genres
            </div>
            <div className="space-y-0.5">
              {genres.map((genre) => {
                const count =
                  genre === 'All'
                    ? games.length
                    : games.filter((g) => g.genre === genre).length;
                const selected = activeGenre === genre;
                return (
                  <button
                    key={genre}
                    type="button"
                    onClick={() =>
                      updateSocial((s) => ({ ...s, gameGenreFilter: genre }), false)
                    }
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-sm transition-colors ${
                      selected
                        ? 'bg-neutral-200/80 dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF] font-medium'
                        : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]/60 hover:text-neutral-900 dark:hover:text-[#ECECEF]'
                    }`}
                  >
                    <span className="truncate">
                      {genre === 'All' ? 'All Games' : genre}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-neutral-400 dark:text-[#666672]">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="px-2.5 pt-3 border-t border-neutral-200/70 dark:border-[#27272E]/70 text-[11px] text-neutral-500 dark:text-[#9A9AA6] leading-relaxed">
            Use the layout toggle in the main stage to switch between Genre Rows, Grid, or List views, or click <strong className="text-neutral-700 dark:text-[#ECECEF]">Add Game</strong> to submit your own project.
          </div>
        </nav>
      );
    }

    if (isBoardTab) {
      const listings = social.boardListings || [];
      const visibleTypes =
        social.boardVisibleTypes && social.boardVisibleTypes.length > 0
          ? social.boardVisibleTypes
          : DEFAULT_BOARD_VISIBLE_TYPES;
      const items: { type: BoardListingType; label: string }[] = [
        { type: 'product', label: 'Products' },
        { type: 'service', label: 'Services & App Making' },
        { type: 'server_recruiting', label: 'Spaces Recruiting' },
        { type: 'bounty', label: 'Open Bounties' },
      ];
      return (
        <nav aria-label="Marketplace filters" className="flex-1 overflow-y-auto px-2 py-2.5 space-y-4">
          <div>
            <div className="px-2.5 mb-1.5 text-[11px] font-medium text-neutral-400 dark:text-[#666672]">
              Visible in Marketplace
            </div>
            <div className="space-y-1">
              {items.map((item) => {
                const enabled = visibleTypes.includes(item.type);
                const count = listings.filter((l) => l.type === item.type).length;
                return (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() =>
                      updateSocial(
                        (s) => ({
                          ...s,
                          boardVisibleTypes: toggleBoardVisibleType(
                            s.boardVisibleTypes && s.boardVisibleTypes.length > 0
                              ? s.boardVisibleTypes
                              : DEFAULT_BOARD_VISIBLE_TYPES,
                            item.type
                          ),
                        }),
                        false
                      )
                    }
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                      enabled
                        ? 'bg-neutral-200/75 dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF] font-medium'
                        : 'text-neutral-500 dark:text-[#787886] hover:bg-neutral-100 dark:hover:bg-[#232329]/50'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-3.5 h-3.5 rounded flex items-center justify-center border shrink-0 ${
                          enabled
                            ? 'border-transparent text-white'
                            : 'border-neutral-300 dark:border-[#3A3A47]'
                        }`}
                        style={enabled ? { backgroundColor: 'var(--accent)' } : undefined}
                      >
                        {enabled && <Check className="w-2.5 h-2.5" strokeWidth={2.5} />}
                      </span>
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-neutral-400 dark:text-[#666672]">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="px-2.5 pt-3 border-t border-neutral-200/70 dark:border-[#27272E]/70 text-[11px] text-neutral-500 dark:text-[#9A9AA6] leading-relaxed">
            Customize which storefronts appear across your communal collaborative marketplace — from handmade goods and app-making services to Spaces recruiting teammates.
          </div>
        </nav>
      );
    }

    if (isJobsTab) {
      const seeded = createSeededJobsHub();
      const rawHub = social.jobsHub || seeded;
      const hub = {
        ...seeded,
        ...rawHub,
        preferences: { ...seeded.preferences!, ...(rawHub.preferences || {}) },
        contracts:
          rawHub.contracts && rawHub.contracts.length > 0
            ? rawHub.contracts
            : seeded.contracts || [],
      };
      const gigCap = computeWeeklyGigCapacity(
        hub.contracts,
        hub.preferences.weeklyCapacityHours
      );
      const setJobsView = (
        tab: 'discover' | 'matches' | 'contracts' | 'cv',
        discoverKind?: 'role' | 'talent'
      ) => {
        updateSocial(
          (s) => {
            const prev = s.jobsHub || createSeededJobsHub();
            return {
              ...s,
              jobsHub: {
                ...prev,
                activeTab: tab,
                discoverKind: discoverKind || prev.discoverKind,
              },
            };
          },
          false
        );
      };

      return (
        <nav aria-label="Jobs and employment navigation" className="flex-1 overflow-y-auto px-2 py-2.5 space-y-4">
          <div className="space-y-0.5">
            <div className="px-2.5 mb-1.5 text-[11px] font-medium text-neutral-400 dark:text-[#666672]">
              Work &amp; Opportunities
            </div>
            <button
              type="button"
              onClick={() => setJobsView('discover', 'role')}
              className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-sm transition-colors ${
                hub.activeTab === 'discover' && hub.discoverKind === 'role'
                  ? 'bg-neutral-200/80 dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF] font-medium'
                  : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]/60'
              }`}
            >
              <Flame className="w-4 h-4 text-[var(--accent)]" />
              <span>Match Roles</span>
            </button>
            <button
              type="button"
              onClick={() => setJobsView('discover', 'talent')}
              className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-sm transition-colors ${
                hub.activeTab === 'discover' && hub.discoverKind === 'talent'
                  ? 'bg-neutral-200/80 dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF] font-medium'
                  : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]/60'
              }`}
            >
              <Users className="w-4 h-4 text-neutral-400" />
              <span>Meet Talent</span>
            </button>
            <button
              type="button"
              onClick={() => setJobsView('matches')}
              className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-sm transition-colors ${
                hub.activeTab === 'matches'
                  ? 'bg-neutral-200/80 dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF] font-medium'
                  : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]/60'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Video className="w-4 h-4 text-neutral-400 shrink-0" />
                <span className="truncate">Interviews</span>
              </span>
              <span className="text-[11px] font-mono tabular-nums text-neutral-400">
                {hub.matches.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setJobsView('contracts')}
              className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-sm transition-colors ${
                hub.activeTab === 'contracts'
                  ? 'bg-neutral-200/80 dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF] font-medium'
                  : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]/60'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-neutral-400 shrink-0" />
                <span className="truncate">Contracts &amp; Hours</span>
              </span>
              <span className="text-[11px] font-mono tabular-nums text-neutral-400">
                {hub.contracts.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setJobsView('cv')}
              className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-sm transition-colors ${
                hub.activeTab === 'cv'
                  ? 'bg-neutral-200/80 dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF] font-medium'
                  : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]/60'
              }`}
            >
              <FileText className="w-4 h-4 text-neutral-400" />
              <span>Career Profile &amp; CV</span>
            </button>
          </div>

          {/* Multi-Job Weekly Gig Hours Card */}
          <button
            type="button"
            onClick={() => setJobsView('contracts')}
            className="w-[calc(100%-0.75rem)] mx-1.5 p-3 rounded-xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] text-left space-y-2 hover:border-neutral-300 dark:hover:border-[#3A3A47] transition-colors"
          >
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-medium text-neutral-700 dark:text-[#CFCFD8]">
                Weekly Gig Hours
              </span>
              <span className="font-mono tabular-nums text-[var(--accent)] font-semibold">
                {gigCap.committedHours}/{gigCap.capacityHours}h
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-neutral-100 dark:bg-[#26262E] overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${gigCap.utilizationPercent}%`,
                  backgroundColor: gigCap.isOverbooked ? '#f59e0b' : 'var(--accent)',
                }}
              />
            </div>
            <div className="text-[10px] text-neutral-500 dark:text-[#8E8E9E]">
              {gigCap.activeContractsCount}{' '}
              {gigCap.activeContractsCount === 1 ? 'active contract' : 'active contracts'} ·{' '}
              {gigCap.remainingHours}h open
            </div>
          </button>

          {/* Compact Career Profile Snippet */}
          <button
            type="button"
            onClick={() => setJobsView('cv')}
            className="w-[calc(100%-0.75rem)] mx-1.5 p-3 rounded-xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] text-left space-y-1 hover:border-neutral-300 dark:hover:border-[#3A3A47] transition-colors"
          >
            <div className="text-[11px] font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
              {hub.cv.fullName}
            </div>
            <div className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] truncate">
              {hub.cv.headline}
            </div>
            <div className="pt-0.5 text-[10px] font-mono tabular-nums text-neutral-400">
              {hub.preferences.industries.length} industries · {hub.cv.skills.length} skills
            </div>
          </button>
        </nav>
      );
    }

    if (isPollsTab) {
      const activePollsType = social.pollsTypeFilter || 'all';
      const activeCommunity = social.pollsCommunityFilter || null;
      const pollCount = publicDeliberations.filter((e) => Boolean(e.post.poll)).length;
      const proposalCount = publicDeliberations.filter((e) => {
        const fl = (e.post.flair || '').toLowerCase();
        return fl.includes('rfc') || fl.includes('proposal');
      }).length;
      const debateCount = publicDeliberations.filter((e) => {
        const fl = (e.post.flair || '').toLowerCase();
        return fl.includes('debate') || fl.includes('question');
      }).length;

      const communitiesMap = new Map<
        string,
        { serverId: string; serverName: string; serverIcon: string; channelId: string; channelName: string; count: number }
      >();
      for (const sid of social.serverOrder) {
        const srv = social.servers[sid];
        if (!srv) continue;
        for (const ch of srv.channels) {
          if (ch.type === 'democratic' && ch.isPublic !== false) {
            communitiesMap.set(ch.id, {
              serverId: srv.id,
              serverName: srv.name,
              serverIcon: srv.icon,
              channelId: ch.id,
              channelName: ch.name,
              count: (social.forumPosts?.[ch.id] || []).length,
            });
          }
        }
      }
      const communities = Array.from(communitiesMap.values());

      const typeItems = [
        { id: 'all' as const, label: 'All Threads & Polls', count: publicDeliberations.length },
        { id: 'polls' as const, label: 'Community Polls', count: pollCount },
        { id: 'proposals' as const, label: 'RFCs & Proposals', count: proposalCount },
        { id: 'debates' as const, label: 'Open Debates', count: debateCount },
      ];

      return (
        <nav aria-label="Commentary forums filters" className="flex-1 overflow-y-auto px-2 py-2.5 space-y-4">
          <div>
            <div className="px-2.5 mb-1.5 text-[11px] font-medium text-neutral-400 dark:text-[#666672]">
              Commentary Streams
            </div>
            <div className="space-y-0.5">
              {typeItems.map((item) => {
                const selected = activePollsType === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`polls-filter-${item.id}`}
                    onClick={() =>
                      updateSocial((s) => ({ ...s, pollsTypeFilter: item.id }), false)
                    }
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-sm transition-colors ${
                      selected
                        ? 'bg-neutral-200/80 dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF] font-medium'
                        : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]/60 hover:text-neutral-900 dark:hover:text-[#ECECEF]'
                    }`}
                  >
                    <span className="truncate">{item.label}</span>
                    <span className="text-[11px] font-mono tabular-nums text-neutral-400 dark:text-[#666672]">
                      {item.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between px-2.5 mb-1.5">
              <span className="text-[11px] font-medium text-neutral-400 dark:text-[#666672]">
                Communities
              </span>
              {activeCommunity && (
                <button
                  type="button"
                  onClick={() =>
                    updateSocial((s) => ({ ...s, pollsCommunityFilter: null }), false)
                  }
                  className="text-[10px] text-[var(--accent)] hover:underline"
                >
                  All
                </button>
              )}
            </div>
            <div className="space-y-0.5">
              {communities.map((comm) => {
                const selected = activeCommunity === comm.channelId;
                return (
                  <button
                    key={comm.channelId}
                    type="button"
                    onClick={() =>
                      updateSocial(
                        (s) => ({
                          ...s,
                          pollsCommunityFilter: selected ? null : comm.channelId,
                        }),
                        false
                      )
                    }
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                      selected
                        ? 'bg-[var(--accent-soft)] text-neutral-900 dark:text-[#ECECEF] font-medium'
                        : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]/60'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <FluentEmoji emoji={comm.serverIcon} size={14} />
                      <span className="truncate">
                        {comm.serverName} / {comm.channelName}
                      </span>
                    </span>
                    <span className="text-[10px] font-mono tabular-nums text-neutral-400 dark:text-[#666672] shrink-0">
                      {comm.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </nav>
      );
    }

    const allDms = Object.values(social.dms).sort((a, b) =>
      b.lastActivityAt.localeCompare(a.lastActivityAt)
    );
    const filteredDms = allDms.filter((dm) => {
      if (!dmSearch.trim()) return true;
      const q = dmSearch.toLowerCase();
      if (dm.name?.toLowerCase().includes(q)) return true;
      return dm.participantIds.some((uid) =>
        social.users[uid]?.displayName.toLowerCase().includes(q)
      );
    });
    const directList = filteredDms.filter((d) => d.kind === 'dm');
    const groupList = filteredDms.filter((d) => d.kind === 'group');

    // Collect trending tags from feed posts & public deliberations
    const tagCounts: Record<string, number> = {};
    for (const p of social.feedPosts || []) {
      for (const t of p.tags || []) {
        tagCounts[t] = (tagCounts[t] || 0) + 1;
      }
    }
    for (const item of publicDeliberations) {
      const f = item.post.flair.toLowerCase();
      tagCounts[f] = (tagCounts[f] || 0) + 1;
    }
    const trendingTags = Object.entries(tagCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);

    const feedFilters: {
      id: FeedFilterMode;
      label: string;
      icon: React.ReactNode;
      count?: number;
    }[] = [
      { id: 'all', label: 'All Feed', icon: <Compass className="w-4 h-4" /> },
      { id: 'following', label: 'Following', icon: <UserCheck className="w-4 h-4" /> },
      { id: 'shorts', label: 'Shorts', icon: <Zap className="w-4 h-4" /> },
      { id: 'pins', label: 'Pins', icon: <LayoutGrid className="w-4 h-4" /> },
      { id: 'servers', label: 'Official Spaces', icon: <Building2 className="w-4 h-4" /> },
      { id: 'saved', label: 'Saved', icon: <Bookmark className="w-4 h-4" /> },
    ];

    return (
      <>
        {/* Context-Aware Body: Feed Filters & Topics vs Chats & Random Match */}
        {isFeedTab ? (
          <nav aria-label="Feed filters and topics" className="flex-1 overflow-y-auto px-2 py-2 space-y-4">
            <div>
              <div className="px-2.5 mb-1.5 text-[11px] font-medium text-neutral-400 dark:text-[#666672]">
                Streams
              </div>
              <div className="space-y-0.5">
                {feedFilters.map((f) => {
                  const selected = activeFeedFilter === f.id && !social.feedTagFilter;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFeedFilter(f.id, null)}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-sm transition-colors ${
                        selected
                          ? 'bg-neutral-200/80 dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF] font-medium'
                          : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]/60 hover:text-neutral-900 dark:hover:text-[#ECECEF]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className={selected ? 'text-[var(--accent)]' : 'text-neutral-400 dark:text-[#666672]'}>
                          {f.icon}
                        </span>
                        <span className="truncate">{f.label}</span>
                      </span>
                      {typeof f.count === 'number' && f.count > 0 && (
                        <span className="text-[11px] font-mono tabular-nums text-neutral-400 dark:text-[#666672]">
                          {f.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {trendingTags.length > 0 && (
              <div>
                <div className="flex items-center justify-between px-2.5 mb-1.5">
                  <span className="text-[11px] font-medium text-neutral-400 dark:text-[#666672]">
                    Trending Topics
                  </span>
                  {social.feedTagFilter && (
                    <button
                      type="button"
                      onClick={() => setFeedFilter(activeFeedFilter, null)}
                      className="text-[10px] text-[var(--accent)] hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="space-y-0.5">
                  {trendingTags.map(([tag, count]) => {
                    const active = social.feedTagFilter === tag;
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setFeedFilter('all', active ? null : tag)}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                          active
                            ? 'bg-[var(--accent-soft)] text-neutral-900 dark:text-[#ECECEF] font-medium'
                            : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]/60'
                        }`}
                      >
                        <span className="truncate">#{tag}</span>
                        <span className="text-[10px] font-mono tabular-nums text-neutral-400 dark:text-[#666672]">
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </nav>
        ) : (
          <>
            {/* Three Side-by-Side Toggles Right at the Top of the Chat List (Above Random Match) */}
            <div className="px-2.5 pt-2.5 pb-1 shrink-0">
              <div
                role="tablist"
                aria-label="Chats list mode"
                data-testid="chat-sidebar-mode-tabs"
                className="grid grid-cols-3 gap-0.5 p-0.5 rounded-lg bg-neutral-200/75 dark:bg-[#111113] border border-neutral-200/90 dark:border-[#27272E]"
              >
                {([
                  { id: 'chats', label: 'Chats' },
                  { id: 'statuses', label: 'Statuses' },
                  { id: 'stories', label: 'Stories' },
                ] as const).map((tab) => {
                  const active = chatSidebarTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      data-testid={`chat-sidebar-tab-${tab.id}`}
                      onClick={() => setChatSidebarTab(tab.id)}
                      className={`py-1.5 px-1.5 rounded-md text-[11px] transition-colors whitespace-nowrap truncate ${
                        active
                          ? 'bg-white dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF] font-semibold shadow-2xs'
                          : 'text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF] font-medium'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {chatSidebarTab === 'statuses' ? (
              (() => {
                const latestStatuses = buildLatestStatusesList(
                  social.users,
                  social.statuses,
                  social.currentUserId,
                  dmSearch
                );
                const statusLabelMap = {
                  online: 'Online',
                  idle: 'Idle',
                  dnd: 'Do Not Disturb',
                  offline: 'Offline',
                } as const;

                return (
                  <div
                    data-testid="chat-sidebar-statuses-panel"
                    className="flex-1 flex flex-col min-h-0"
                  >
                    <div className="px-2.5 pt-1.5 pb-1.5">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          aria-label="Filter latest statuses"
                          value={dmSearch}
                          onChange={(e) => setDmSearch(e.target.value)}
                          placeholder="Filter statuses..."
                          className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                        />
                      </div>
                    </div>

                    <div className="px-3 pt-1 pb-1.5 flex items-center justify-between">
                      <span className="text-[11px] font-semibold tracking-wide text-neutral-500 dark:text-[#9A9AA6]">
                        Latest Status
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-neutral-400 dark:text-[#666672]">
                        {latestStatuses.length}
                      </span>
                    </div>

                    <nav
                      aria-label="Latest status list"
                      className="flex-1 overflow-y-auto px-2 pb-3 space-y-2"
                    >
                      {latestStatuses.length === 0 ? (
                        <div className="px-3 py-6 text-center text-xs text-neutral-400 dark:text-[#666672]">
                          No matching statuses right now.
                        </div>
                      ) : (
                        latestStatuses.map((entry) => {
                          const existingDm = Object.values(social.dms).find(
                            (d) =>
                              d.kind === 'dm' &&
                              d.participantIds.includes(social.currentUserId) &&
                              d.participantIds.includes(entry.user.id)
                          );
                          return (
                            <div
                              key={entry.user.id}
                              data-testid={`sidebar-status-card-${entry.user.id}`}
                              className="rounded-xl bg-white dark:bg-[#1B1B20] border border-neutral-200/90 dark:border-[#27272E] p-2.5 space-y-2 hover:border-neutral-300 dark:hover:border-[#383844] transition-colors"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => openUserProfile(entry.user.id)}
                                  className="flex items-center gap-2 min-w-0 text-left hover:opacity-85"
                                >
                                  <UserAvatar user={entry.user} size="xs" showStatus />
                                  <div className="min-w-0">
                                    <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                                      {entry.user.displayName}
                                    </div>
                                    <div className="text-[10.5px] text-neutral-500 dark:text-[#8E8E9B] truncate">
                                      {statusLabelMap[entry.user.status]}
                                      {entry.createdAt ? ` · ${formatRelativeTime(entry.createdAt)}` : ''}
                                    </div>
                                  </div>
                                </button>

                                {existingDm && entry.user.id !== social.currentUserId && (
                                  <button
                                    type="button"
                                    aria-label={`Message ${entry.user.displayName}`}
                                    title={`Chat with ${entry.user.displayName}`}
                                    onClick={() => enterDmSpace(existingDm.id, 'chat')}
                                    className="p-1.5 rounded-md text-neutral-400 hover:text-[var(--accent)] hover:bg-neutral-100 dark:hover:bg-[#26262F] transition-colors shrink-0"
                                  >
                                    <MessageSquare className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>

                              {/* High-Clarity Status Readout */}
                              <div className="rounded-lg bg-[#F7F7F5] dark:bg-[#131317] border border-neutral-200/70 dark:border-[#25252E] px-2.5 py-2 space-y-1">
                                <div className="flex items-start gap-2">
                                  {entry.emoji && (
                                    <span className="mt-0.5 shrink-0">
                                      <FluentEmoji emoji={entry.emoji} size={15} />
                                    </span>
                                  )}
                                  <p className="text-[12.5px] font-medium leading-snug text-neutral-900 dark:text-[#F0F0F4] break-words">
                                    {entry.text}
                                  </p>
                                </div>
                                {entry.activityTag && (
                                  <div className="text-[10.5px] text-neutral-500 dark:text-[#9A9AA6] pl-0.5 truncate">
                                    {entry.activityTag}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </nav>
                  </div>
                );
              })()
            ) : chatSidebarTab === 'stories' ? (
              (() => {
                const latestStories = buildLatestStoriesList(
                  social.users,
                  social.statuses,
                  social.currentUserId,
                  dmSearch
                );

                return (
                  <div
                    data-testid="chat-sidebar-stories-panel"
                    className="flex-1 flex flex-col min-h-0"
                  >
                    <div className="px-2.5 pt-1.5 pb-1.5">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          aria-label="Filter latest stories"
                          value={dmSearch}
                          onChange={(e) => setDmSearch(e.target.value)}
                          placeholder="Filter stories..."
                          className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                        />
                      </div>
                    </div>

                    <div className="px-3 pt-1 pb-1.5 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold tracking-wide text-neutral-500 dark:text-[#9A9AA6]">
                        Latest Story
                      </span>
                      <button
                        type="button"
                        data-testid="sidebar-share-story-btn"
                        onClick={() => window.dispatchEvent(new CustomEvent('folio:compose-story'))}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Share</span>
                      </button>
                    </div>

                    <nav
                      aria-label="Latest story list"
                      className="flex-1 overflow-y-auto px-2 pb-3 space-y-2"
                    >
                      {latestStories.length === 0 ? (
                        <div className="px-3 py-6 text-center text-xs text-neutral-400 dark:text-[#666672]">
                          No active 24h stories yet.
                        </div>
                      ) : (
                        latestStories.map((entry) => (
                          <button
                            key={entry.user.id}
                            type="button"
                            data-testid={`sidebar-story-card-${entry.user.id}`}
                            onClick={() =>
                              window.dispatchEvent(
                                new CustomEvent('folio:open-story', {
                                  detail: { userId: entry.user.id },
                                })
                              )
                            }
                            className="w-full text-left rounded-xl bg-white dark:bg-[#1B1B20] border border-neutral-200/90 dark:border-[#27272E] p-2.5 space-y-2 hover:border-[var(--accent)] transition-colors"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="relative w-9 h-9 rounded-full p-[2px] bg-gradient-to-tr from-[var(--accent)] via-indigo-400 to-emerald-400 shrink-0">
                                <div className="w-full h-full rounded-full bg-white dark:bg-[#1B1B20] p-[1px] flex items-center justify-center overflow-hidden">
                                  <UserAvatar user={entry.user} size="xs" showStatus={false} />
                                </div>
                                {entry.latestStory.emoji && (
                                  <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-white dark:bg-[#1C1C22] border border-neutral-200 dark:border-[#2C2C36] flex items-center justify-center">
                                    <FluentEmoji emoji={entry.latestStory.emoji} size={10} />
                                  </span>
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-1.5">
                                  <span className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                                    {entry.isCurrentUser ? 'Your Story' : entry.user.displayName}
                                  </span>
                                  <span className="text-[10px] font-mono tabular-nums text-neutral-400 shrink-0">
                                    {formatRelativeTime(entry.latestStory.createdAt)}
                                  </span>
                                </div>
                                <div className="text-[10.5px] text-neutral-500 dark:text-[#8E8E9B] truncate">
                                  {entry.latestStory.activityTag || '24h Story'}
                                  {entry.storyCount > 1 ? ` · ${entry.storyCount} updates` : ''}
                                </div>
                              </div>
                            </div>

                            {entry.latestStory.mediaUrl && (
                              <div className="h-20 w-full rounded-lg overflow-hidden border border-neutral-200/70 dark:border-[#27272E] bg-neutral-100 dark:bg-[#131317]">
                                <img
                                  src={entry.latestStory.mediaUrl}
                                  alt={entry.latestStory.text}
                                  className="w-full h-full object-cover"
                                  loading="lazy"
                                />
                              </div>
                            )}

                            <p className="text-xs text-neutral-700 dark:text-[#D4D4DF] leading-snug line-clamp-2">
                              {entry.latestStory.text}
                            </p>
                          </button>
                        ))
                      )}
                    </nav>
                  </div>
                );
              })()
            ) : (
              <>
                <div className="px-2.5 pt-1.5 pb-1.5">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      aria-label="Search conversations"
                      value={dmSearch}
                      onChange={(e) => setDmSearch(e.target.value)}
                      placeholder="Find conversation..."
                      className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-[#111113] border border-neutral-200 dark:border-[#27272E] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                    />
                  </div>
                </div>

                <nav aria-label="Direct messages navigation" className="flex-1 overflow-y-auto px-2 py-1.5 space-y-4">
                  <div className="space-y-0.5">
                    <button
                      type="button"
                      onClick={() => enterDmSpace(undefined, 'friends')}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm transition-colors ${
                        social.dmSubView === 'friends'
                          ? 'bg-neutral-200/80 dark:bg-[#232329] text-neutral-900 dark:text-neutral-50 font-medium'
                          : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#232329]/60'
                      }`}
                    >
                      <Users className="w-4 h-4 text-neutral-400" />
                      <span>Friends &amp; Profiles</span>
                    </button>
                  </div>

                  {/* Direct Messages */}
                  <div>
                    <div className="px-2.5 mb-1 text-xs font-medium text-neutral-400 dark:text-[#666672]">
                      Direct Messages
                    </div>
                    <div className="space-y-0.5">
                      {directList.map((dm) => {
                        const otherId =
                          dm.participantIds.find((id) => id !== social.currentUserId) || dm.participantIds[0];
                        const other = social.users[otherId];
                        const isActive = social.dmSubView === 'chat' && social.activeDmId === dm.id;
                        return (
                          <button
                            key={dm.id}
                            type="button"
                            onClick={() => enterDmSpace(dm.id, 'chat')}
                            className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-left transition-colors ${
                              isActive
                                ? 'bg-neutral-200/80 dark:bg-[#232329] text-neutral-900 dark:text-neutral-50 font-medium'
                                : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#232329]/60'
                            }`}
                          >
                            <UserAvatar user={other} size="sm" showStatus />
                            <div className="min-w-0 flex-1">
                              <div className="text-sm truncate">{other?.displayName || 'Direct Message'}</div>
                              {other?.customStatus && (
                                <div className="text-[11px] text-neutral-400 truncate">{other.customStatus}</div>
                              )}
                            </div>
                            {dm.unreadCount > 0 && (
                              <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-mono tabular-nums font-semibold">
                                {dm.unreadCount}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Group Chats */}
                  <div>
                    <div className="px-2.5 mb-1 text-xs font-medium text-neutral-400 dark:text-[#666672]">
                      Group Chats
                    </div>
                    <div className="space-y-0.5">
                      {groupList.map((dm) => {
                        const isActive = social.dmSubView === 'chat' && social.activeDmId === dm.id;
                        return (
                          <button
                            key={dm.id}
                            type="button"
                            onClick={() => enterDmSpace(dm.id, 'chat')}
                            className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-left transition-colors ${
                              isActive
                                ? 'bg-neutral-200/80 dark:bg-[#232329] text-neutral-900 dark:text-neutral-50 font-medium'
                                : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#232329]/60'
                            }`}
                          >
                            <span className="w-7 h-7 rounded-full bg-neutral-200 dark:bg-[#232329] flex items-center justify-center text-xs font-semibold shrink-0">
                              <Users className="w-3.5 h-3.5 text-neutral-600 dark:text-neutral-300" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="text-sm truncate">{dm.name || 'Group Chat'}</div>
                              <div className="text-[11px] text-neutral-400">
                                {dm.participantIds.length} members
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </nav>
              </>
            )}
          </>
        )}
      </>
    );
  };

  // --- CONTEXT 3: EDITORIAL SPACE STUDIO SECTION-FILTERED SIDEBAR ---
  const renderServerSidebar = () => {
    if (!social || !social.activeServerId) return null;
    const server = social.servers[social.activeServerId];
    if (!server) return null;

    const activeChannel =
      social.activeChannelId
        ? server.channels.find((c) => c.id === social.activeChannelId) || null
        : null;
    const activeSection: SpaceSection = resolveActiveSpaceSection(
      social.activeServerView,
      social.activeSpaceSection,
      activeChannel
    );

    const defaultCategoryId = server.categories[0]?.id || 'cat_general';
    const discussChannels = filterChannelsBySection(server.channels, 'discuss');
    const workspaceChannels = filterChannelsBySection(server.channels, 'workspaces');
    const mediaChannels = filterChannelsBySection(server.channels, 'media');
    const roomChannels = filterChannelsBySection(server.channels, 'rooms');

    const switchSection = (section: SpaceSection) => {
      if (section === 'home') {
        enterServerWebsite(server.id);
        return;
      }
      if (section === 'rooms') {
        updateSocial(
          (s) => ({
            ...s,
            activeSpace: 'server',
            activeServerId: server.id,
            activeServerView: 'channel',
            activeSpaceSection: 'rooms',
            activeChannelId: null,
            activeThreadMessageId: null,
            profileFullPage: false,
          }),
          false
        );
        return;
      }
      const list = filterChannelsBySection(server.channels, section);
      if (list[0]) {
        enterServerChannel(server.id, list[0].id);
      } else {
        updateSocial(
          (s) => ({
            ...s,
            activeSpace: 'server',
            activeServerId: server.id,
            activeServerView: 'channel',
            activeSpaceSection: section,
            activeChannelId: null,
            activeThreadMessageId: null,
            profileFullPage: false,
          }),
          false
        );
      }
    };

    const openCreateModal = (defaultType: ChannelType) => {
      setNewChModal({ serverId: server.id, categoryId: defaultCategoryId });
      setNewChName('');
      setNewChType(defaultType);
      setNewChPublic(true);
    };

    const commitRenameChannel = (channelId: string) => {
      const trimmed = editingChannelName.trim();
      if (trimmed) {
        updateSocial((s) => {
          const srv = s.servers[server.id];
          if (!srv) return s;
          return {
            ...s,
            servers: {
              ...s.servers,
              [server.id]: {
                ...srv,
                channels: updateChannelInList(srv.channels, channelId, { name: trimmed }),
              },
            },
          };
        });
      }
      setEditingChannelId(null);
      setEditingChannelName('');
    };

    const handleToggleChannelPublic = (ch: ServerChannel) => {
      const nextPublic = !(ch.isPublic !== false);
      updateSocial((s) => {
        const srv = s.servers[server.id];
        if (!srv) return s;
        return {
          ...s,
          servers: {
            ...s.servers,
            [server.id]: {
              ...srv,
              channels: updateChannelInList(srv.channels, ch.id, { isPublic: nextPublic }),
            },
          },
        };
      });
    };

    const handleDeleteChannel = (ch: ServerChannel, section: SpaceSection) => {
      updateSocial((s) => {
        const srv = s.servers[server.id];
        if (!srv) return s;
        const nextChannels = deleteChannelFromList(srv.channels, ch.id);
        const remainingInSection = filterChannelsBySection(nextChannels, section);
        const nextActiveId =
          s.activeChannelId === ch.id
            ? section === 'rooms'
              ? null
              : remainingInSection[0]?.id || null
            : s.activeChannelId;
        return {
          ...s,
          activeChannelId: nextActiveId,
          servers: {
            ...s.servers,
            [server.id]: {
              ...srv,
              channels: nextChannels,
            },
          },
        };
      });
    };

    const handleDropChannel = (targetId: string, section: SpaceSection) => {
      if (!draggedChannelId || draggedChannelId === targetId) return;
      updateSocial((s) => {
        const srv = s.servers[server.id];
        if (!srv) return s;
        return {
          ...s,
          servers: {
            ...s.servers,
            [server.id]: {
              ...srv,
              channels: reorderChannelsInSection(srv.channels, section, draggedChannelId, targetId),
            },
          },
        };
      });
      setDraggedChannelId(null);
      setDropChannelId(null);
    };

    const renderEditableRow = (
      ch: ServerChannel,
      section: SpaceSection,
      iconNode: React.ReactNode,
      metaBadge?: React.ReactNode
    ) => {
      const isActive = social.activeServerView !== 'website' && social.activeChannelId === ch.id;
      const isEditing = editingChannelId === ch.id;
      const isDropTarget = dropChannelId === ch.id;

      return (
        <div
          key={ch.id}
          draggable={!isEditing}
          onDragStart={(e) => {
            setDraggedChannelId(ch.id);
            e.dataTransfer.setData('text/channel-id', ch.id);
            e.dataTransfer.effectAllowed = 'move';
          }}
          onDragOver={(e) => {
            if (draggedChannelId && draggedChannelId !== ch.id) {
              e.preventDefault();
              setDropChannelId(ch.id);
            }
          }}
          onDragLeave={() => {
            if (dropChannelId === ch.id) setDropChannelId(null);
          }}
          onDrop={(e) => {
            e.preventDefault();
            handleDropChannel(ch.id, section);
          }}
          onDragEnd={() => {
            setDraggedChannelId(null);
            setDropChannelId(null);
          }}
          className={`group flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-[13px] transition-all ${
            isActive
              ? 'bg-neutral-200/85 dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF] font-medium shadow-2xs'
              : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-200/50 dark:hover:bg-[#232329]/60 hover:text-neutral-900 dark:hover:text-[#ECECEF]'
          } ${isDropTarget ? 'ring-1 ring-[var(--accent)] bg-[var(--accent-soft)]' : ''}`}
        >
          <GripVertical className="w-3 h-3 text-neutral-300 dark:text-[#444452] opacity-0 group-hover:opacity-100 shrink-0 cursor-grab -ml-1" />

          {isEditing ? (
            <div className="flex-1 flex items-center gap-1 min-w-0">
              <input
                type="text"
                autoFocus
                value={editingChannelName}
                onChange={(e) => setEditingChannelName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitRenameChannel(ch.id);
                  if (e.key === 'Escape') setEditingChannelId(null);
                }}
                className="flex-1 min-w-0 px-2 py-0.5 text-xs rounded-md bg-white dark:bg-[#111113] border border-[var(--accent)] text-neutral-900 dark:text-[#ECECEF] focus:outline-none"
              />
              <button
                type="button"
                aria-label="Save channel name"
                onClick={() => commitRenameChannel(ch.id)}
                className="p-1 rounded text-emerald-600 dark:text-emerald-400 hover:bg-neutral-200/70 dark:hover:bg-[#2C2C34]"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Cancel rename"
                onClick={() => setEditingChannelId(null)}
                className="p-1 rounded text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => enterServerChannel(server.id, ch.id)}
                className="flex-1 flex items-center gap-2 min-w-0 text-left"
              >
                {iconNode}
                <span className="truncate">{ch.name}</span>
              </button>

              {/* Inline hover actions: public toggle (for democratic), rename, delete */}
              <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                {ch.type === 'democratic' && (
                  <button
                    type="button"
                    aria-label={ch.isPublic !== false ? 'Set forum private' : 'Make forum public'}
                    title={ch.isPublic !== false ? 'Public in Global Feed (click to make Space-only)' : 'Space-only (click to make Public)'}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleChannelPublic(ch);
                    }}
                    className={`p-1 rounded hover:bg-neutral-200/80 dark:hover:bg-[#2C2C34] ${
                      ch.isPublic !== false ? 'text-emerald-600 dark:text-emerald-400' : 'text-neutral-400'
                    }`}
                  >
                    {ch.isPublic !== false ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                  </button>
                )}
                <button
                  type="button"
                  aria-label={`Rename ${ch.name}`}
                  title="Rename"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingChannelId(ch.id);
                    setEditingChannelName(ch.name);
                  }}
                  className="p-1 rounded text-neutral-400 hover:text-neutral-800 dark:hover:text-[#ECECEF] hover:bg-neutral-200/80 dark:hover:bg-[#2C2C34]"
                >
                  <Pencil className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${ch.name}`}
                  title="Delete"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteChannel(ch, section);
                  }}
                  className="p-1 rounded text-neutral-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-neutral-200/80 dark:hover:bg-[#2C2C34]"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>

              {metaBadge && <div className="group-hover:hidden shrink-0">{metaBadge}</div>}
            </>
          )}
        </div>
      );
    };

    const toggleSpaceSection = (sec: 'discuss' | 'workspaces' | 'media' | 'rooms') => {
      setExpandedSpaceSections((prev) => ({ ...prev, [sec]: !prev[sec] }));
    };

    const discussUnread = discussChannels.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
    const activeVoiceCount = roomChannels.reduce(
      (sum, ch) => sum + (social.voiceRooms[ch.id]?.length || 0),
      0
    );

    const renderSectionHeader = (
      sec: 'discuss' | 'workspaces' | 'media' | 'rooms',
      label: string,
      addType: ChannelType,
      badge?: React.ReactNode
    ) => {
      const isOpen = expandedSpaceSections[sec];
      return (
        <div className="group/sec flex items-center justify-between gap-1 px-1.5 py-1">
          <button
            type="button"
            data-testid={`space-section-toggle-${sec}`}
            aria-expanded={isOpen}
            onClick={() => toggleSpaceSection(sec)}
            className="flex-1 flex items-center gap-1.5 min-w-0 text-left text-[11.5px] font-semibold text-neutral-500 dark:text-[#8E8E9B] hover:text-neutral-900 dark:hover:text-[#ECECEF] transition-colors"
          >
            {isOpen ? (
              <ChevronDown className="w-3.5 h-3.5 text-neutral-400 dark:text-[#666672] shrink-0" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-neutral-400 dark:text-[#666672] shrink-0" />
            )}
            <span className="truncate">{label}</span>
            {badge}
          </button>
          <button
            type="button"
            aria-label={`Add new item in ${label}`}
            title={`New in ${label}`}
            onClick={() => {
              setExpandedSpaceSections((prev) => ({ ...prev, [sec]: true }));
              openCreateModal(addType);
            }}
            className="p-0.5 rounded-md opacity-0 group-hover/sec:opacity-100 focus:opacity-100 text-neutral-400 hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:bg-neutral-200/70 dark:hover:bg-[#232329] transition-all shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      );
    };

    const isWebsiteActive = social.activeServerView === 'website';
    const isAllRoomsActive =
      !isWebsiteActive && activeSection === 'rooms' && (!activeChannel || activeChannel.type !== 'voice');

    return (
      <>
        {/* Unified Collapsible Space Navigation (Zero Trapping — Always Full Overview) */}
        <nav
          aria-label={`${server.name} navigation`}
          className="flex-1 overflow-y-auto px-2 py-2.5 space-y-3"
        >
          {/* Pinned Public Website Destination */}
          <div>
            <button
              type="button"
              data-testid="space-nav-website"
              onClick={() => enterServerWebsite(server.id)}
              className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-[13px] transition-colors ${
                isWebsiteActive
                  ? 'bg-neutral-200/85 dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF] font-medium shadow-2xs'
                  : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-200/50 dark:hover:bg-[#232329]/60 hover:text-neutral-900 dark:hover:text-[#ECECEF]'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <Globe
                  className={`w-4 h-4 shrink-0 ${
                    isWebsiteActive ? 'text-[var(--accent)]' : 'text-neutral-400 dark:text-[#666672]'
                  }`}
                />
                <span className="truncate">Public Website</span>
              </span>
              <span className="text-[10px] font-mono text-neutral-400 dark:text-[#666672] shrink-0">
                Live
              </span>
            </button>
          </div>

          {/* 1. Discussions (Live Channels & Democratic Forums) */}
          <div className="space-y-0.5">
            {renderSectionHeader(
              'discuss',
              'Discussions',
              'text',
              !expandedSpaceSections.discuss && discussUnread > 0 ? (
                <span
                  className="ml-1 min-w-[16px] h-[16px] px-1 rounded-full text-white text-[9px] font-mono tabular-nums font-semibold flex items-center justify-center"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  {discussUnread}
                </span>
              ) : null
            )}
            {expandedSpaceSections.discuss && (
              <div className="space-y-0.5 pl-1">
                {discussChannels.length === 0 ? (
                  <p className="px-2.5 py-1.5 text-xs text-neutral-400 dark:text-[#666672]">
                    No channels yet
                  </p>
                ) : (
                  discussChannels.map((ch) =>
                    renderEditableRow(
                      ch,
                      'discuss',
                      ch.type === 'democratic' ? (
                        <Vote className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                      ) : (
                        <MessageSquare className="w-3.5 h-3.5 text-neutral-400 dark:text-[#8E8E9B] shrink-0" />
                      ),
                      (ch.unreadCount || 0) > 0 && social.activeChannelId !== ch.id ? (
                        <span
                          className="min-w-[17px] h-[17px] px-1 rounded-full text-white text-[10px] font-mono tabular-nums font-semibold flex items-center justify-center"
                          style={{ backgroundColor: 'var(--accent)' }}
                        >
                          {ch.unreadCount}
                        </span>
                      ) : ch.type === 'democratic' && ch.isPublic !== false ? (
                        <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">
                          Public
                        </span>
                      ) : null
                    )
                  )
                )}
              </div>
            )}
          </div>

          {/* 2. Workspaces (Shared Notion Pages & Databases) */}
          <div className="space-y-0.5">
            {renderSectionHeader('workspaces', 'Workspaces', 'workspace')}
            {expandedSpaceSections.workspaces && (
              <div className="space-y-0.5 pl-1">
                {workspaceChannels.length === 0 ? (
                  <p className="px-2.5 py-1.5 text-xs text-neutral-400 dark:text-[#666672]">
                    No shared pages yet
                  </p>
                ) : (
                  workspaceChannels.map((ch) => {
                    const isActive =
                      !isWebsiteActive && social.activeChannelId === ch.id;
                    const wsRootPage = ch.rootPageId ? state.pages[ch.rootPageId] : undefined;
                    const wsSubpages = wsRootPage ? childrenMap[wsRootPage.id] || [] : [];

                    return (
                      <div key={ch.id} className="space-y-0.5">
                        <div
                          className={`group flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[13px] transition-colors ${
                            isActive && (!wsRootPage || state.activePageId === wsRootPage.id)
                              ? 'bg-neutral-200/85 dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF] font-medium'
                              : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-200/50 dark:hover:bg-[#232329]/60 hover:text-neutral-900 dark:hover:text-[#ECECEF]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => enterServerChannel(server.id, ch.id)}
                            className="flex-1 flex items-center gap-2 min-w-0 text-left"
                          >
                            {wsRootPage?.icon ? (
                              <FluentEmoji emoji={wsRootPage.icon} size={15} />
                            ) : (
                              <FileText className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                            )}
                            <span className="truncate">{wsRootPage?.title || ch.name}</span>
                          </button>

                          {ch.rootPageId && (
                            <button
                              type="button"
                              aria-label={`Add subpage to ${ch.name}`}
                              title="Add subpage"
                              onClick={(e) => {
                                e.stopPropagation();
                                setExpandedIds((prev) => ({ ...prev, [ch.rootPageId!]: true }));
                                createPage(ch.rootPageId!, { spaceId: server.id });
                              }}
                              className="p-0.5 rounded opacity-0 group-hover:opacity-100 text-neutral-400 hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:bg-neutral-200/80 dark:hover:bg-[#2C2C34]"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {wsSubpages.length > 0 && (
                          <div className="pl-2 space-y-0.5">
                            {wsSubpages.map((sub) => renderPageNode(sub, 1))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}

                <button
                  type="button"
                  onClick={() => {
                    const firstRoot = workspaceChannels[0]?.rootPageId || null;
                    const created = createDatabase({
                      name: `${server.shortCode} Database`,
                      asFullPage: true,
                    });
                    if (created.pageId) {
                      navigateToPage(created.pageId);
                      if (firstRoot) {
                        reparentPage(created.pageId, firstRoot);
                      }
                    }
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs text-neutral-400 dark:text-[#666672] hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:bg-neutral-200/50 dark:hover:bg-[#232329]/60 transition-colors"
                >
                  <DatabaseIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>New Database</span>
                </button>
              </div>
            )}
          </div>

          {/* 3. Media Galleries */}
          <div className="space-y-0.5">
            {renderSectionHeader('media', 'Media', 'media')}
            {expandedSpaceSections.media && (
              <div className="space-y-0.5 pl-1">
                {mediaChannels.length === 0 ? (
                  <p className="px-2.5 py-1.5 text-xs text-neutral-400 dark:text-[#666672]">
                    No media galleries yet
                  </p>
                ) : (
                  mediaChannels.map((ch) => {
                    const count = (social.mediaItems[ch.id] || []).length;
                    return renderEditableRow(
                      ch,
                      'media',
                      <ImageIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />,
                      <span className="text-[11px] font-mono tabular-nums text-neutral-400 dark:text-[#666672]">
                        {count}
                      </span>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* 4. Voice & Video Rooms */}
          <div className="space-y-0.5">
            {renderSectionHeader(
              'rooms',
              'Rooms',
              'voice',
              activeVoiceCount > 0 ? (
                <span className="ml-1 inline-flex items-center gap-1 text-[10px] font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  {activeVoiceCount}
                </span>
              ) : null
            )}
            {expandedSpaceSections.rooms && (
              <div className="space-y-0.5 pl-1">
                <button
                  type="button"
                  data-testid="space-nav-all-rooms"
                  onClick={() => switchSection('rooms')}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-[13px] transition-colors ${
                    isAllRoomsActive
                      ? 'bg-neutral-200/85 dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF] font-medium'
                      : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-200/50 dark:hover:bg-[#232329]/60 hover:text-neutral-900 dark:hover:text-[#ECECEF]'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <LayoutGrid className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                    <span className="truncate">All Rooms</span>
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-neutral-400 dark:text-[#666672]">
                    {roomChannels.length}
                  </span>
                </button>

                {roomChannels.map((ch) => {
                  const voiceUsers = social.voiceRooms[ch.id] || [];
                  return (
                    <div key={ch.id}>
                      {renderEditableRow(
                        ch,
                        'rooms',
                        <Headphones className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />,
                        voiceUsers.length > 0 ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            {voiceUsers.length}
                          </span>
                        ) : null
                      )}
                      {voiceUsers.length > 0 && (
                        <div className="pl-7 py-1 space-y-1">
                          {voiceUsers.map((vp) => {
                            const member = social.users[vp.userId];
                            if (!member) return null;
                            return (
                              <button
                                key={vp.userId}
                                type="button"
                                onClick={() => openUserProfile(member.id)}
                                className="w-full flex items-center gap-2 py-0.5 text-xs text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF]"
                              >
                                <UserAvatar
                                  user={member}
                                  size="xs"
                                  ringSpeaking={vp.speaking && !vp.muted}
                                />
                                <span className="truncate">{member.displayName}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        {/* Space Footer: Roles & Bot Studio shortcut */}
        <div className="p-2 border-t border-neutral-200/80 dark:border-[#27272E]/80">
          <button
            type="button"
            onClick={() =>
              updateSocial((s) => ({ ...s, serverSettingsServerId: server.id }), false)
            }
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-medium text-neutral-600 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:bg-neutral-200/70 dark:hover:bg-[#232329] transition-colors"
          >
            <span className="flex items-center gap-2">
              <SlidersHorizontal className="w-3.5 h-3.5 text-neutral-400" />
              <span>Roles &amp; Bot Studio</span>
            </span>
            <span className="font-mono tabular-nums text-[11px] text-neutral-400 dark:text-[#666672]">
              {server.botIds.length} bots
            </span>
          </button>
        </div>
      </>
    );
  };

  // --- CONTEXT 4: OFFICIAL LEARNING DISCIPLINE-GROUPED CURRICULUM SIDEBAR ---
  const renderLearningSidebar = () => {
    const learning = social?.learning;
    if (!learning) return null;
    const completedSet = new Set(learning.completedLessonIds || []);

    const selectedSubjects = learning.selectedSubjects || [];
    const matchedDiscs = resolveMatchingDisciplinesForSubjects(selectedSubjects);
    const orderedDisciplines = prioritizeDisciplinesBySubjects(
      learning.disciplines,
      selectedSubjects
    );

    return (
      <>
        {/* Explore / Reader / WikiGraph Quick Toggle in Sidebar */}
        <div className="px-2.5 pt-2.5 pb-1.5">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-neutral-200/70 dark:bg-[#111113] border border-neutral-200/90 dark:border-[#27272E]">
            <button
              type="button"
              onClick={() => enterLearningSpace({ viewMode: 'library' })}
              className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                learning.activeViewMode === 'library'
                  ? 'bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF] shadow-xs border border-neutral-200/80 dark:border-[#27272E]'
                  : 'text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF]'
              }`}
            >
              <Compass className="w-3 h-3" />
              <span>Explore</span>
            </button>
            <button
              type="button"
              onClick={() => enterLearningSpace({ viewMode: 'reader' })}
              className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                learning.activeViewMode === 'reader'
                  ? 'bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF] shadow-xs border border-neutral-200/80 dark:border-[#27272E]'
                  : 'text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF]'
              }`}
            >
              <BookOpen className="w-3 h-3" />
              <span>Reader</span>
            </button>
            <button
              type="button"
              onClick={() => enterLearningSpace({ viewMode: 'wikigraph' })}
              className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                learning.activeViewMode === 'wikigraph'
                  ? 'bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF] shadow-xs border border-neutral-200/80 dark:border-[#27272E]'
                  : 'text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF]'
              }`}
            >
              <Network className="w-3 h-3" />
              <span>Graph</span>
            </button>
          </div>
        </div>

        <nav aria-label="Official Learning Disciplines" className="flex-1 overflow-y-auto px-2 py-2 space-y-2.5">
          {orderedDisciplines.map((disc) => {
            const isMatchedInterest = matchedDiscs.has(disc.id);
            const discOpen = expandedDisciplines[disc.id] ?? (isMatchedInterest || true);
            const discItems = learning.items.filter((it) => it.disciplineId === disc.id);
            const prog = computeDisciplineProgress(
              learning.items,
              disc.id,
              learning.completedLessonIds || []
            );

            return (
              <div
                key={disc.id}
                className={`space-y-0.5 rounded-lg transition-colors ${
                  isMatchedInterest
                    ? 'bg-[var(--accent-soft)]/50 ring-1 ring-[var(--accent)]/25 p-1'
                    : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    setExpandedDisciplines((prev) => ({ ...prev, [disc.id]: !discOpen }))
                  }
                  className="w-full flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg text-xs font-semibold text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-200/60 dark:hover:bg-[#232329]/70 transition-colors"
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    {discOpen ? (
                      <ChevronDown className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                    )}
                    <FluentEmoji emoji={disc.icon} size={15} />
                    <span className="truncate">{disc.name}</span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    {isMatchedInterest && (
                      <span className="text-[9px] font-medium text-[var(--accent)] whitespace-nowrap">
                        Focus
                      </span>
                    )}
                    <span className="text-[10px] font-mono tabular-nums text-neutral-400 dark:text-[#9A9AA6]">
                      {prog.completed}/{prog.total}
                    </span>
                  </span>
                </button>

                {discOpen && (
                  <div className="pl-3 space-y-0.5">
                    {discItems.map((item) => {
                      const isItemActive =
                        learning.activeViewMode === 'reader' &&
                        learning.activeItemId === item.id &&
                        !learning.activeLessonId;
                      const hasLessons = Boolean(item.lessons && item.lessons.length > 0);
                      const courseExpanded = expandedCourses[item.id] ?? (learning.activeItemId === item.id);
                      const itemDone = !hasLessons && completedSet.has(item.id);

                      return (
                        <div key={item.id}>
                          <div className="flex items-center gap-0.5">
                            {hasLessons ? (
                              <button
                                type="button"
                                aria-label={`Toggle lessons for ${item.title}`}
                                onClick={() =>
                                  setExpandedCourses((prev) => ({
                                    ...prev,
                                    [item.id]: !courseExpanded,
                                  }))
                                }
                                className="p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-[#ECECEF] shrink-0"
                              >
                                {courseExpanded ? (
                                  <ChevronDown className="w-3 h-3" />
                                ) : (
                                  <ChevronRight className="w-3 h-3" />
                                )}
                              </button>
                            ) : (
                              <span className="w-5 shrink-0" />
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                enterLearningSpace({
                                  disciplineId: disc.id,
                                  itemId: item.id,
                                  lessonId: null,
                                  viewMode: 'reader',
                                })
                              }
                              className={`flex-1 flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-md text-xs text-left min-w-0 transition-colors ${
                                isItemActive
                                  ? 'bg-neutral-200/85 dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF] font-medium'
                                  : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-200/50 dark:hover:bg-[#232329]/50 hover:text-neutral-900 dark:hover:text-[#ECECEF]'
                              }`}
                            >
                              <span className="flex items-center gap-1.5 min-w-0">
                                <FluentEmoji emoji={item.icon} size={14} />
                                <span className="truncate">{item.title}</span>
                              </span>
                              {itemDone ? (
                                <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                              ) : (
                                <span className="text-[9px] font-mono uppercase text-neutral-400 dark:text-[#666672] shrink-0">
                                  {item.kind === 'course' ? 'CRS' : 'WIKI'}
                                </span>
                              )}
                            </button>
                          </div>

                          {/* Nested Lesson Subpages */}
                          {hasLessons && courseExpanded && (
                            <div className="pl-6 mt-0.5 space-y-0.5 border-l border-neutral-200/80 dark:border-[#27272E] ml-2.5">
                              {item.lessons!.map((lesson) => {
                                const lessonActive =
                                  learning.activeViewMode === 'reader' &&
                                  learning.activeItemId === item.id &&
                                  learning.activeLessonId === lesson.id;
                                const lessonDone = completedSet.has(lesson.id);
                                return (
                                  <button
                                    key={lesson.id}
                                    type="button"
                                    onClick={() =>
                                      enterLearningSpace({
                                        disciplineId: disc.id,
                                        itemId: item.id,
                                        lessonId: lesson.id,
                                        viewMode: 'reader',
                                      })
                                    }
                                    className={`w-full flex items-center justify-between gap-1.5 px-2 py-1 rounded-md text-[11px] text-left transition-colors ${
                                      lessonActive
                                        ? 'bg-[var(--accent-soft)] text-neutral-900 dark:text-[#ECECEF] font-medium'
                                        : 'text-neutral-500 dark:text-[#9A9AA6] hover:bg-neutral-200/50 dark:hover:bg-[#232329]/50'
                                    }`}
                                  >
                                    <span className="truncate">{lesson.title}</span>
                                    {lessonDone && (
                                      <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Bottom Notion Bridge Link */}
        <div className="px-2 py-2 border-t border-neutral-200/80 dark:border-[#27272E]/80">
          <button
            type="button"
            onClick={() => openSettingsTab('notion')}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs font-medium text-neutral-600 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:bg-neutral-200/70 dark:hover:bg-[#232329] transition-colors"
          >
            <span className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Notion Bridge &amp; Sync</span>
            </span>
            <span className="text-[10px] font-mono text-neutral-400">API</span>
          </button>
        </div>
      </>
    );
  };

  const collapseButton = sidebarOpen ? (
    <button
      type="button"
      aria-label="Collapse sidebar"
      title="Collapse sidebar (Cmd/Ctrl + \)"
      onClick={() => setSidebarOpen(false)}
      className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 dark:text-[#9A9AA6] dark:hover:text-neutral-100 hover:bg-neutral-200/70 dark:hover:bg-[#232329] transition-colors shrink-0"
    >
      <ChevronsLeft className="w-4 h-4" />
    </button>
  ) : null;

  const activeServer =
    activeSpace === 'server' && social?.activeServerId
      ? social.servers[social.activeServerId]
      : null;
  const isFeedSidebar =
    activeSpace === 'dm' &&
    (social?.dmSubView === 'feed' || social?.dmSubView === 'statuses');
  const isBroadcastSidebar = activeSpace === 'dm' && social?.dmSubView === 'broadcast';
  const isPollsSidebar = activeSpace === 'dm' && social?.dmSubView === 'polls';
  const isDemocracySidebar = activeSpace === 'dm' && social?.dmSubView === 'democracy';
  const isGamingSidebar = activeSpace === 'dm' && social?.dmSubView === 'gaming';
  const isBoardSidebar = activeSpace === 'dm' && social?.dmSubView === 'board';
  const isJobsSidebar = activeSpace === 'dm' && social?.dmSubView === 'jobs';
  const isNetworkSidebar =
    activeSpace === 'dm' &&
    (social?.dmSubView === 'network' || social?.dmSubView === 'random');
  const isLearningSidebar = activeSpace === 'learning';

  const sidebarHeaderTitle =
    activeSpace === 'private'
      ? 'Personal Journal'
      : isLearningSidebar
      ? 'Official Learning'
      : isBroadcastSidebar
      ? 'Live & Podcasts'
      : isPollsSidebar
      ? 'Commentary Forums'
      : isDemocracySidebar
      ? 'Democracy & Parties'
      : isGamingSidebar
      ? 'Gaming Hub'
      : isBoardSidebar
      ? 'Marketplace'
      : isJobsSidebar
      ? 'Jobs & Employment'
      : isNetworkSidebar
      ? 'Meet & Network'
      : isFeedSidebar
      ? 'Feed'
      : activeSpace === 'dm'
      ? 'Chats'
      : activeServer?.name || 'Space';

  const sidebarHeaderIcon =
    activeSpace === 'private' ? (
      <BookOpen className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
    ) : isLearningSidebar ? (
      <GraduationCap className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
    ) : isBroadcastSidebar ? (
      <Radio className="w-3.5 h-3.5 text-rose-500 shrink-0" />
    ) : isPollsSidebar ? (
      <MessageSquare className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
    ) : isDemocracySidebar ? (
      <Landmark className="w-3.5 h-3.5 text-blue-500 shrink-0" />
    ) : isGamingSidebar ? (
      <Gamepad2 className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
    ) : isBoardSidebar ? (
      <Store className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
    ) : isJobsSidebar ? (
      <Briefcase className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
    ) : isNetworkSidebar ? (
      <Users className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
    ) : isFeedSidebar ? (
      <Compass className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
    ) : activeServer ? (
      <FluentEmoji emoji={activeServer.icon || activeServer.shortCode} size={16} />
    ) : (
      <MessageSquare className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
    );

  const sidebarContent = (
    <div
      style={{ width: `${sidebarWidth}px` }}
      className="relative flex flex-col h-full bg-[#F7F7F5] dark:bg-[#151518] border-r border-neutral-200 dark:border-[#27272E] select-none"
    >
      {/* Context-Aware Sidebar Top Header (exact h-11 to align with TopBar) */}
      <div className="h-11 px-3 border-b border-neutral-200/80 dark:border-[#27272E]/80 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {sidebarHeaderIcon}
          <span className="text-[13px] font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
            {sidebarHeaderTitle}
          </span>
        </div>
        {collapseButton}
      </div>

      {activeSpace === 'dm'
        ? renderDmSidebar()
        : activeSpace === 'learning'
        ? renderLearningSidebar()
        : activeSpace === 'server'
        ? renderServerSidebar()
        : renderPrivateSidebar()}

      {/* Resizable Drag Handle (200px - 420px) */}
      {sidebarOpen && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize sidebar"
          title="Drag to resize sidebar"
          onMouseDown={startResize}
          className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-[var(--accent)]/40 transition-colors z-20"
        />
      )}
    </div>
  );

  return (
    <>
      {sidebarOpen ? (
        <>
          <div
            aria-hidden="true"
            onClick={() => setSidebarOpen(false)}
            className="md:hidden fixed inset-0 z-40 bg-black/50 backdrop-blur-[1px]"
          />
          <aside className="fixed inset-y-0 left-0 z-50 md:static md:z-auto shrink-0 h-full max-w-[85vw] shadow-2xl md:shadow-none">
            {sidebarContent}
          </aside>
        </>
      ) : (
        <div
          className="hidden md:block fixed left-0 top-28 bottom-0 z-40"
          onMouseEnter={() => setPeekHover(true)}
          onMouseLeave={() => setPeekHover(false)}
        >
          <div className="w-2.5 h-full" aria-hidden="true" />
          {peekHover && (
            <aside className="fixed left-0 top-28 bottom-4 z-50 shadow-2xl rounded-r-xl overflow-hidden border border-l-0 border-neutral-200 dark:border-[#27272E]">
              {sidebarContent}
            </aside>
          )}
        </div>
      )}

      {/* Create Channel Modal */}
      {newChModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setNewChModal(null)}
        >
          <div
            role="dialog"
            aria-label="Create Channel"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
                Create Channel
              </h3>
              <button
                type="button"
                aria-label="Close create channel modal"
                onClick={() => setNewChModal(null)}
                className="p-1 rounded text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-medium text-neutral-500 dark:text-[#9A9AA6]">Channel Type</span>
              <div className="grid grid-cols-2 gap-1.5">
                {([
                  { id: 'text', label: '# Live Chat', sub: 'Real-time stream' },
                  { id: 'democratic', label: '🗳️ Democratic Chat', sub: 'Reddit-style forum' },
                  { id: 'workspace', label: '📄 Workspace', sub: 'Notion pages & DBs' },
                  { id: 'media', label: '🖼️ Gallery', sub: 'Photos, GIFs & video' },
                  { id: 'voice', label: '🔊 Voice Huddle', sub: 'Full-stage audio/video' },
                ] as const).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setNewChType(t.id)}
                    className={`px-2.5 py-2 rounded-lg text-xs border text-left transition-colors ${
                      newChType === t.id
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-neutral-900 dark:text-[#ECECEF]'
                        : 'border-neutral-200 dark:border-[#27272E] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-[#232329]'
                    }`}
                  >
                    <div className="font-medium">{t.label}</div>
                    <div className="text-[10px] text-neutral-400 dark:text-[#9A9AA6] mt-0.5">{t.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="new-ch-name" className="block text-xs font-medium text-neutral-500 mb-1">
                Channel Name
              </label>
              <input
                id="new-ch-name"
                autoFocus
                type="text"
                value={newChName}
                onChange={(e) => setNewChName(e.target.value)}
                placeholder={newChType === 'democratic' ? 'e.g. open-polls' : 'e.g. sprint-notes'}
                className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF]"
              />
            </div>

            {newChType === 'democratic' && (
              <label className="flex items-start justify-between gap-3 p-2.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#151518] cursor-pointer">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-neutral-900 dark:text-[#ECECEF]">
                    Make Public (Visible in Global Feed)
                  </div>
                  <div className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] mt-0.5">
                    Surface polls and deliberations in Discovery Feed &amp; Server Website.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={newChPublic}
                  onChange={(e) => setNewChPublic(e.target.checked)}
                  className="accent-[var(--accent)] w-4 h-4 mt-0.5 shrink-0"
                />
              </label>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewChModal(null)}
                className="px-3 py-1.5 text-xs rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-[#232329]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!newChName.trim()) return;
                  createChannel({
                    serverId: newChModal.serverId,
                    categoryId: newChModal.categoryId,
                    name: newChName.trim(),
                    type: newChType,
                    isPublic: newChType === 'democratic' ? newChPublic : undefined,
                  });
                  setNewChModal(null);
                }}
                className="px-3.5 py-1.5 text-xs font-medium rounded-lg text-white"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Create Channel
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
