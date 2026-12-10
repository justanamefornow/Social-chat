import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  ChevronsRight,
  Columns2,
  Compass,
  Download,
  FileText,
  Gamepad2,
  Globe,
  GraduationCap,
  Headphones,
  HelpCircle,
  Image as ImageIcon,
  Landmark,
  Lock,
  MessageCircle,
  MessageSquare,
  MessagesSquare,
  Moon,
  MoreHorizontal,
  Pin,
  PinOff,
  Radio,
  Redo2,
  Send,
  Settings,
  Shuffle,
  Sliders,
  Sparkles,
  Star,
  Store,
  Sun,
  Undo2,
  Unlock,
  Users,
  Vote,
  X,
} from 'lucide-react';
import { Page, PageFont } from '../types/workspace';
import { useWorkspace } from '../store/WorkspaceContext';
import { getTotalUnreadCount } from '../engine/socialActions';
import { summarizeSpaceMembers, togglePinnedServer } from '../engine/spaceStudio';
import { FluentEmoji } from './FluentEmoji';
import { UserAvatar } from './social/UserAvatar';
import { MemberListDrawer } from './social/MemberListDrawer';

export const TopBar: React.FC = () => {
  const {
    state,
    sidebarOpen,
    setSidebarOpen,
    navigateToPage,
    goBack,
    goForward,
    canUndo,
    canRedo,
    undo,
    redo,
    updatePage,
    updateSettings,
    openSettingsTab,
    setExportOpen,
    setHelpOpen,
    setSplitPageId,
    toggleSocialMode,
    publishPageToServer,
    updateSocial,
  } = useWorkspace();

  const [styleMenuOpen, setStyleMenuOpen] = useState(false);
  const [splitMenuOpen, setSplitMenuOpen] = useState(false);
  const [publishSubOpen, setPublishSubOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!styleMenuOpen && !splitMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setStyleMenuOpen(false);
        setSplitMenuOpen(false);
        setPublishSubOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [styleMenuOpen, splitMenuOpen]);

  const social = state.social;
  const activeSpace = social?.activeSpace || 'private';
  const activeServer =
    activeSpace === 'server' && social?.activeServerId
      ? social.servers[social.activeServerId]
      : null;
  const activeChannel =
    activeServer && social?.activeChannelId
      ? activeServer.channels.find((c) => c.id === social.activeChannelId) || null
      : null;
  const activeDm =
    activeSpace === 'dm' && social?.activeDmId
      ? social.dms[social.activeDmId]
      : null;

  const isViewingServerWebsite =
    activeSpace === 'server' && Boolean(activeServer) && social?.activeServerView === 'website';

  const isViewingPage =
    activeSpace === 'private' ||
    (activeSpace === 'server' && !isViewingServerWebsite && activeChannel?.type === 'workspace');

  const activePage = isViewingPage ? state.pages[state.activePageId] : null;
  const totalUnread = getTotalUnreadCount(social);

  const breadcrumbs = useMemo(() => {
    if (!activePage) return [];
    const trail: Page[] = [];
    const seen = new Set<string>();
    let curr: Page | undefined = activePage;

    while (curr && !seen.has(curr.id)) {
      seen.add(curr.id);
      trail.unshift(curr);
      if (curr.databaseId) {
        const dbWrapper = Object.values(state.pages).find(
          (p) => p.isDatabasePage && p.fullPageDatabaseId === curr!.databaseId && !p.isTrashed
        );
        curr = dbWrapper;
      } else {
        curr = curr.parentId ? state.pages[curr.parentId] : undefined;
      }
    }
    return trail;
  }, [activePage, state.pages]);

  const privatePagesForSplit = useMemo(
    () =>
      Object.values(state.pages).filter(
        (p) => !p.isTrashed && !p.spaceId && !p.databaseId && p.id !== state.activePageId
      ),
    [state.pages, state.activePageId]
  );

  const workspaceChannelsForPublish = useMemo(() => {
    if (!social) return [];
    const list: { serverId: string; serverName: string; serverIcon: string; channelId: string; channelName: string }[] = [];
    for (const sid of social.serverOrder) {
      const srv = social.servers[sid];
      if (!srv) continue;
      for (const ch of srv.channels) {
        if (ch.type === 'workspace') {
          list.push({
            serverId: srv.id,
            serverName: srv.name,
            serverIcon: srv.icon,
            channelId: ch.id,
            channelName: ch.name,
          });
        }
      }
    }
    return list;
  }, [social]);

  const spaceMemberSummary = useMemo(() => {
    if (!activeServer || !social) return { all: [], online: [], groupedByRole: [] };
    return summarizeSpaceMembers(activeServer, social.users);
  }, [activeServer, social]);

  const previewSpaceUsers =
    spaceMemberSummary.online.length > 0
      ? spaceMemberSummary.online.slice(0, 4)
      : spaceMemberSummary.all.slice(0, 4);
  const extraSpaceMembers = Math.max(0, spaceMemberSummary.all.length - previewSpaceUsers.length);

  const setFont = (font: PageFont) => {
    if (!activePage) return;
    updatePage(activePage.id, (p) => ({ ...p, style: { ...p.style, font } }));
  };

  return (
    <header className="relative h-11 shrink-0 flex items-center justify-between gap-3 px-3 bg-white dark:bg-[#111113] border-b border-neutral-200/80 dark:border-[#27272E]/80 select-none z-30">
      {/* Left Zone: Sidebar Toggle + Compact Messages Icon + Context Breadcrumbs */}
      <div className="flex items-center gap-1.5 min-w-0 flex-1">
        {!sidebarOpen && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              aria-label="Expand sidebar"
              title="Expand sidebar (Cmd/Ctrl + \)"
              onClick={() => setSidebarOpen(true)}
              className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-900 dark:text-[#9A9AA6] dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#232329] transition-colors"
            >
              <ChevronsRight className="w-4 h-4" />
            </button>
            {!social?.socialModeActive && (
              <button
                type="button"
                aria-label="Messages and Spaces"
                title="Messages & Spaces (Cmd/Ctrl + Shift + M)"
                onClick={toggleSocialMode}
                className="relative p-1.5 rounded-md text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#232329] transition-colors"
              >
                <MessagesSquare className="w-4 h-4" />
                {totalUnread > 0 && (
                  <span
                    className="absolute -top-0.5 -right-0.5 min-w-[14px] h-3.5 px-0.5 rounded-full text-[9px] font-mono font-semibold text-white flex items-center justify-center"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    {totalUnread}
                  </span>
                )}
              </button>
            )}
          </div>
        )}

        {isViewingPage ? (
          <>
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                aria-label="Go back"
                title="Back (Cmd/Ctrl + [)"
                disabled={state.historyBack.length === 0}
                onClick={goBack}
                className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-900 dark:text-[#9A9AA6] dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#232329] disabled:opacity-30 disabled:pointer-events-none transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Go forward"
                title="Forward (Cmd/Ctrl + ])"
                disabled={state.historyForward.length === 0}
                onClick={goForward}
                className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-900 dark:text-[#9A9AA6] dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#232329] disabled:opacity-30 disabled:pointer-events-none transition-colors"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1 min-w-0 ml-1 text-sm overflow-hidden">
              {activeServer && (
                <>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-neutral-400 shrink-0 hidden sm:inline-flex">
                    <FluentEmoji emoji={activeServer.icon || activeServer.shortCode} size={14} />
                    <span>{activeServer.shortCode}</span>
                  </span>
                  <span className="text-neutral-300 dark:text-neutral-600 shrink-0 hidden sm:inline">/</span>
                </>
              )}
              {breadcrumbs.map((crumb, idx) => {
                const isLast = idx === breadcrumbs.length - 1;
                return (
                  <React.Fragment key={crumb.id}>
                    {idx > 0 && <span className="text-neutral-300 dark:text-neutral-600 shrink-0">/</span>}
                    <button
                      type="button"
                      onClick={() => navigateToPage(crumb.id)}
                      className={`flex items-center gap-1.5 px-1.5 py-0.5 rounded hover:bg-neutral-100 dark:hover:bg-[#232329] transition-colors truncate max-w-[180px] ${
                        isLast
                          ? 'text-neutral-900 dark:text-[#ECECEF] font-medium'
                          : 'text-neutral-500 dark:text-[#9A9AA6]'
                      }`}
                    >
                      {crumb.icon && <FluentEmoji emoji={crumb.icon} size={15} />}
                      <span className="truncate">{crumb.title || 'Untitled'}</span>
                    </button>
                  </React.Fragment>
                );
              })}
              {activePage?.style.locked && (
                <span className="ml-1 inline-flex items-center gap-1 text-xs text-neutral-400 shrink-0">
                  <Lock className="w-3 h-3" />
                  Locked
                </span>
              )}
            </nav>
          </>
        ) : activeSpace === 'dm' && social ? (
          <div className="flex items-center gap-2 min-w-0 ml-1">
            {social.dmSubView === 'broadcast' ? (
              <>
                <Radio className="w-4 h-4 text-rose-500 shrink-0" />
                <span className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                  Live &amp; Podcasts
                </span>
                <span className="text-xs text-neutral-400 dark:text-[#9A9AA6] hidden sm:inline">
                  Livestreams, audio &amp; video podcasts, and long-form shows
                </span>
              </>
            ) : social.dmSubView === 'polls' ? (
              <>
                <MessageSquare className="w-4 h-4 text-[var(--accent)] shrink-0" />
                <span className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                  Commentary Forums
                </span>
                <span className="text-xs text-neutral-400 dark:text-[#9A9AA6] hidden sm:inline">
                  Reddit-style community threads, debates &amp; open polls
                </span>
              </>
            ) : social.dmSubView === 'democracy' ? (
              <>
                <Landmark className="w-4 h-4 text-blue-500 shrink-0" />
                <span className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                  Democracy &amp; Parties
                </span>
                <span className="text-xs text-neutral-400 dark:text-[#9A9AA6] hidden sm:inline">
                  Verified political threads, grassroots parties &amp; People&apos;s Mandate
                </span>
              </>
            ) : social.dmSubView === 'gaming' ? (
              <>
                <Gamepad2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
                <span className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                  Gaming Hub
                </span>
                <span className="text-xs text-neutral-400 dark:text-[#9A9AA6] hidden sm:inline">
                  New releases, genres &amp; contributor playtests
                </span>
              </>
            ) : social.dmSubView === 'board' ? (
              <>
                <Store className="w-4 h-4 text-[var(--accent)] shrink-0" />
                <span className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                  Marketplace
                </span>
                <span className="text-xs text-neutral-400 dark:text-[#9A9AA6] hidden sm:inline">
                  Communal goods, services, app making &amp; Spaces
                </span>
              </>
            ) : social.dmSubView === 'jobs' ? (
              <>
                <Briefcase className="w-4 h-4 text-[var(--accent)] shrink-0" />
                <span className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                  Jobs &amp; Talent Match
                </span>
                <span className="text-xs text-neutral-400 dark:text-[#9A9AA6] hidden sm:inline">
                  Swipe matching, interview studio &amp; CV builder
                </span>
              </>
            ) : social.dmSubView === 'network' ? (
              <>
                <Users className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <span className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                  Meet &amp; Network
                </span>
                <span className="text-xs text-neutral-400 dark:text-[#9A9AA6] hidden sm:inline">
                  Nearby people, shared interests &amp; random match
                </span>
              </>
            ) : social.dmSubView === 'random' ? (
              <>
                <Shuffle className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <span className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                  Random Match
                </span>
                <span className="text-xs text-neutral-400 dark:text-[#9A9AA6] hidden sm:inline">
                  Meet &amp; Network · 1-on-1 Stranger Chat
                </span>
              </>
            ) : social.dmSubView === 'feed' ? (
              <>
                <Compass className="w-4 h-4 text-neutral-500 shrink-0" />
                <span className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                  {social.feedFilter === 'deliberative'
                    ? 'Deliberative & Polls'
                    : social.feedFilter === 'servers'
                    ? 'Official Servers'
                    : social.feedFilter === 'following'
                    ? 'Following Feed'
                    : social.feedFilter === 'pins'
                    ? 'Pins'
                    : social.feedFilter === 'shorts'
                    ? 'Shorts'
                    : social.feedFilter === 'photos'
                    ? 'Photos & GIFs'
                    : social.feedFilter === 'videos'
                    ? 'Videos'
                    : social.feedFilter === 'saved'
                    ? 'Saved Posts'
                    : 'Global Feed'}
                </span>
                {social.feedTagFilter && (
                  <span className="text-xs text-neutral-400 dark:text-[#9A9AA6] hidden sm:inline">
                    · #{social.feedTagFilter}
                  </span>
                )}
              </>
            ) : social.dmSubView === 'friends' ? (
              <>
                <Users className="w-4 h-4 text-neutral-500 shrink-0" />
                <span className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                  Friends & Profiles
                </span>
              </>
            ) : activeDm ? (
              <>
                <MessageCircle className="w-4 h-4 text-neutral-500 shrink-0" />
                <span className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                  {activeDm.kind === 'group'
                    ? activeDm.name || 'Group Chat'
                    : social.users[
                        activeDm.participantIds.find((id) => id !== social.currentUserId) || ''
                      ]?.displayName || 'Direct Message'}
                </span>
                <span className="text-xs text-neutral-400 hidden sm:inline">
                  {activeDm.kind === 'group'
                    ? `${activeDm.participantIds.length} members`
                    : 'Direct Message'}
                </span>
              </>
            ) : null}
          </div>
        ) : activeSpace === 'learning' && social?.learning ? (
          (() => {
            const disc = social.learning.disciplines.find(
              (d) => d.id === social.learning.activeDisciplineId
            );
            const item = social.learning.items.find(
              (it) => it.id === social.learning.activeItemId
            );
            return (
              <div className="flex items-center gap-2 min-w-0 ml-1">
                <GraduationCap className="w-4 h-4 text-[var(--accent)] shrink-0" />
                <span className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] shrink-0">
                  Official Learning
                </span>
                {social.learning.activeViewMode === 'wikigraph' ? (
                  <>
                    <span className="text-neutral-300 dark:text-[#666672] hidden sm:inline">/</span>
                    <span className="text-xs font-medium text-neutral-500 dark:text-[#9A9AA6] hidden sm:inline">
                      WikiGraph Constellation
                    </span>
                  </>
                ) : social.learning.activeViewMode === 'library' ? (
                  <>
                    <span className="text-neutral-300 dark:text-[#666672] hidden sm:inline">/</span>
                    <span className="text-xs font-medium text-neutral-500 dark:text-[#9A9AA6] hidden sm:inline">
                      Explore Library
                    </span>
                  </>
                ) : (
                  <>
                    {disc && (
                      <>
                        <span className="text-neutral-300 dark:text-[#666672] hidden sm:inline">/</span>
                        <span className="text-xs text-neutral-500 dark:text-[#9A9AA6] hidden sm:inline truncate">
                          {disc.name}
                        </span>
                      </>
                    )}
                    {item && (
                      <>
                        <span className="text-neutral-300 dark:text-[#666672] hidden md:inline">/</span>
                        <span className="text-xs font-medium text-neutral-700 dark:text-[#ECECEF] hidden md:inline truncate max-w-[240px]">
                          {item.title}
                        </span>
                      </>
                    )}
                  </>
                )}
              </div>
            );
          })()
        ) : activeServer && isViewingServerWebsite ? (
          <div className="flex items-center gap-2 min-w-0 ml-1">
            <Globe className="w-4 h-4 text-[var(--accent)] shrink-0" />
            <span className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
              Public Website
            </span>
            {activeServer.description && (
              <span className="text-xs text-neutral-400 dark:text-[#666672] hidden xl:inline truncate max-w-[360px]">
                · {activeServer.description}
              </span>
            )}
          </div>
        ) : activeServer && activeChannel ? (
          <div className="flex items-center gap-2 min-w-0 ml-1">
            <span className="text-neutral-500 shrink-0 flex items-center">
              {activeChannel.type === 'text' ? (
                <MessageSquare className="w-4 h-4" />
              ) : activeChannel.type === 'democratic' ? (
                <Vote className="w-4 h-4 text-[var(--accent)]" />
              ) : activeChannel.type === 'media' ? (
                <ImageIcon className="w-4 h-4 text-emerald-500" />
              ) : activeChannel.type === 'voice' ? (
                <Headphones className="w-4 h-4 text-emerald-500" />
              ) : (
                <FileText className="w-4 h-4" />
              )}
            </span>
            <span className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
              {activeChannel.name}
            </span>
            {activeChannel.topic && (
              <span className="text-xs text-neutral-400 dark:text-[#666672] hidden lg:inline truncate max-w-[360px]">
                · {activeChannel.topic}
              </span>
            )}
          </div>
        ) : activeServer && social?.activeSpaceSection === 'rooms' ? (
          <div className="flex items-center gap-2 min-w-0 ml-1">
            <Headphones className="w-4 h-4 text-emerald-500 shrink-0" />
            <span className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
              All Rooms
            </span>
            <span className="text-xs text-neutral-400 dark:text-[#666672] hidden sm:inline">
              · Drop-in audio &amp; video huddles
            </span>
          </div>
        ) : null}
      </div>

      {/* Right Zone: Space Members Stack, Split View, Undo/Redo, Favorite, Appearance Menu, Help */}
      <div className="flex items-center gap-1.5 shrink-0">
        {activeSpace === 'server' && activeServer && social && (
          <>
            <button
              type="button"
              data-testid="space-members-trigger"
              aria-haspopup="dialog"
              aria-expanded={Boolean(social.memberListOpen)}
              aria-label={`View ${spaceMemberSummary.all.length} Space members (${spaceMemberSummary.online.length} online)`}
              title="Members & Roles"
              onClick={() =>
                updateSocial((s) => ({ ...s, memberListOpen: !s.memberListOpen }), false)
              }
              className={`inline-flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-full border transition-all whitespace-nowrap shrink-0 ${
                social.memberListOpen
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-neutral-900 dark:text-[#ECECEF]'
                  : 'border-neutral-200/90 dark:border-[#27272E] bg-neutral-50/80 dark:bg-[#151518] hover:border-neutral-300 dark:hover:border-[#363642] text-neutral-700 dark:text-[#ECECEF]'
              }`}
            >
              <div className="flex items-center -space-x-1.5">
                {previewSpaceUsers.map((u) => (
                  <div
                    key={u.id}
                    className="rounded-full ring-2 ring-white dark:ring-[#111113]"
                  >
                    <UserAvatar user={u} size="xs" showStatus={false} />
                  </div>
                ))}
              </div>
              <span className="text-[11px] font-mono tabular-nums font-medium text-neutral-600 dark:text-[#9A9AA6] pl-0.5">
                {extraSpaceMembers > 0 ? `+${extraSpaceMembers}` : `${spaceMemberSummary.all.length}`}
              </span>
            </button>

            {(() => {
              const isPinned = !(social.unpinnedServerIds || []).includes(activeServer.id);
              return (
                <button
                  type="button"
                  data-testid="space-pin-toggle"
                  aria-label={isPinned ? 'Unpin Space from top bar' : 'Pin Space to top bar'}
                  title={isPinned ? 'Pinned to top bar (click to unpin)' : 'Pin Space to top bar'}
                  onClick={() =>
                    updateSocial((s) => ({
                      ...s,
                      unpinnedServerIds: togglePinnedServer(s.unpinnedServerIds, activeServer.id),
                    }))
                  }
                  className={`p-1.5 rounded-md transition-colors shrink-0 ${
                    isPinned
                      ? 'text-[var(--accent)] hover:bg-neutral-100 dark:hover:bg-[#232329]'
                      : 'text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#232329]'
                  }`}
                >
                  {isPinned ? <Pin className="w-4 h-4" /> : <PinOff className="w-4 h-4" />}
                </button>
              );
            })()}

            <button
              type="button"
              data-testid="space-settings-btn"
              aria-label="Space Settings, Roles and Bot Studio"
              title="Space Settings, Roles & Bot Studio"
              onClick={() =>
                updateSocial((s) => ({ ...s, serverSettingsServerId: activeServer.id }), false)
              }
              className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-900 dark:text-[#9A9AA6] dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#232329] transition-colors shrink-0"
            >
              <Settings className="w-4 h-4" />
            </button>

            <div
              aria-hidden="true"
              className="h-4 w-px bg-neutral-200 dark:bg-[#27272E] mx-0.5 shrink-0"
            />
          </>
        )}
        {activeSpace === 'private' && activePage && state.splitPageId && (
          <button
            type="button"
            onClick={() => setSplitPageId(null)}
            title="Close split-screen view"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-[var(--accent-soft)] text-neutral-900 dark:text-white border border-[var(--accent)]/40 transition-colors"
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Close Split</span>
            <X className="w-3 h-3" />
          </button>
        )}

        {isViewingPage && (
          <>
            <button
              type="button"
              aria-label="Undo"
              title="Undo (Cmd/Ctrl + Z)"
              disabled={!canUndo}
              onClick={undo}
              className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-900 dark:text-[#9A9AA6] dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#232329] disabled:opacity-30 disabled:pointer-events-none transition-colors"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Redo"
              title="Redo (Cmd/Ctrl + Shift + Z)"
              disabled={!canRedo}
              onClick={redo}
              className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-900 dark:text-[#9A9AA6] dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#232329] disabled:opacity-30 disabled:pointer-events-none transition-colors"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </>
        )}

        {activePage && (
          <button
            type="button"
            aria-label={activePage.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            title={activePage.isFavorite ? 'Unfavorite page' : 'Favorite page'}
            onClick={() => updatePage(activePage.id, (p) => ({ ...p, isFavorite: !p.isFavorite }))}
            className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-900 dark:text-[#9A9AA6] dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#232329] transition-colors"
          >
            <Star
              className={`w-4 h-4 ${
                activePage.isFavorite ? 'text-amber-500 fill-amber-500' : ''
              }`}
            />
          </button>
        )}

        {/* Appearance & Page Style Menu (•••) — Consistently Accessible Across Private OS, Social & Learning */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            aria-label="Appearance and page style"
            title="Appearance & Page Style (•••)"
            onClick={() => {
              setStyleMenuOpen((v) => !v);
              setPublishSubOpen(false);
            }}
            className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-900 dark:text-[#9A9AA6] dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#232329] transition-colors"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {styleMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => {
                  setStyleMenuOpen(false);
                  setPublishSubOpen(false);
                }}
              />
              <div className="absolute right-0 top-full mt-1.5 w-64 rounded-xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-xl p-3 z-50 space-y-3">
                {/* Global Light / Obsidian Dark Switcher */}
                <div>
                  <div className="flex items-center justify-between text-xs font-medium text-neutral-500 dark:text-[#9A9AA6] mb-1.5">
                    <span>Appearance</span>
                    <span className="text-[10px] font-mono text-neutral-400 dark:text-[#666672]">
                      ⌘⇧L
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateSettings((s) => ({ ...s, theme: 'light' }))}
                      className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                        state.settings.theme === 'light'
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-neutral-900 dark:text-white'
                          : 'border-neutral-200 dark:border-[#27272E] text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-50 dark:hover:bg-[#232329]'
                      }`}
                    >
                      <Sun className="w-3.5 h-3.5" />
                      <span>Light</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSettings((s) => ({ ...s, theme: 'dark' }))}
                      className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                        state.settings.theme === 'dark'
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-neutral-900 dark:text-white'
                          : 'border-neutral-200 dark:border-[#27272E] text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-50 dark:hover:bg-[#232329]'
                      }`}
                    >
                      <Moon className="w-3.5 h-3.5" />
                      <span>Obsidian</span>
                    </button>
                  </div>
                </div>

                {activePage ? (
                  <>
                    <div className="pt-2 border-t border-neutral-200/80 dark:border-[#27272E]">
                      <div className="text-xs font-medium text-neutral-500 dark:text-[#9A9AA6] mb-1.5">
                        Typography
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {([
                          { id: 'sans', label: 'Sans', sample: 'Ag', cls: 'font-page-sans' },
                          { id: 'serif', label: 'Serif', sample: 'Ag', cls: 'font-page-serif' },
                          { id: 'mono', label: 'Mono', sample: 'Ag', cls: 'font-page-mono' },
                        ] as const).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setFont(f.id)}
                            className={`flex flex-col items-center py-2 px-2 rounded-lg border text-xs transition-colors ${
                              activePage.style.font === f.id
                                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-neutral-900 dark:text-white'
                                : 'border-neutral-200 dark:border-[#27272E] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-[#232329]'
                            }`}
                          >
                            <span className={`text-base font-semibold ${f.cls}`}>{f.sample}</span>
                            <span className="mt-0.5">{f.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-neutral-200/80 dark:border-[#27272E] space-y-2 text-sm">
                      <label className="flex items-center justify-between cursor-pointer py-0.5">
                        <span className="text-neutral-700 dark:text-[#ECECEF]">Small text</span>
                        <input
                          type="checkbox"
                          checked={activePage.style.smallText}
                          onChange={(e) =>
                            updatePage(activePage.id, (p) => ({
                              ...p,
                              style: { ...p.style, smallText: e.target.checked },
                            }))
                          }
                          className="accent-[var(--accent)] w-4 h-4"
                        />
                      </label>

                      <label className="flex items-center justify-between cursor-pointer py-0.5">
                        <span className="text-neutral-700 dark:text-[#ECECEF]">Full width</span>
                        <input
                          type="checkbox"
                          checked={activePage.style.fullWidth}
                          onChange={(e) =>
                            updatePage(activePage.id, (p) => ({
                              ...p,
                              style: { ...p.style, fullWidth: e.target.checked },
                            }))
                          }
                          className="accent-[var(--accent)] w-4 h-4"
                        />
                      </label>

                      <label className="flex items-center justify-between cursor-pointer py-0.5">
                        <span className="flex items-center gap-1.5 text-neutral-700 dark:text-[#ECECEF]">
                          {activePage.style.locked ? (
                            <Lock className="w-3.5 h-3.5" />
                          ) : (
                            <Unlock className="w-3.5 h-3.5" />
                          )}
                          Lock page
                        </span>
                        <input
                          type="checkbox"
                          checked={activePage.style.locked}
                          onChange={(e) =>
                            updatePage(activePage.id, (p) => ({
                              ...p,
                              style: { ...p.style, locked: e.target.checked },
                            }))
                          }
                          className="accent-[var(--accent)] w-4 h-4"
                        />
                      </label>

                      <label className="flex items-center justify-between cursor-pointer py-0.5 pt-2 border-t border-neutral-200/80 dark:border-[#27272E]">
                        <span className="text-neutral-700 dark:text-[#ECECEF]">
                          Public (included in public export)
                        </span>
                        <input
                          type="checkbox"
                          checked={activePage.isPublic}
                          onChange={(e) =>
                            updatePage(activePage.id, (p) => ({
                              ...p,
                              isPublic: e.target.checked,
                            }))
                          }
                          className="accent-[var(--accent)] w-4 h-4"
                        />
                      </label>
                    </div>
                    <div className="pt-2 border-t border-neutral-200/80 dark:border-[#27272E] space-y-1">
                      {activeSpace === 'private' && (
                        <div>
                          <button
                            type="button"
                            onClick={() => {
                              if (state.splitPageId) {
                                setSplitPageId(null);
                                setStyleMenuOpen(false);
                              } else {
                                setSplitMenuOpen((v) => !v);
                              }
                            }}
                            className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-xs font-medium text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329] transition-colors"
                          >
                            <span className="flex items-center gap-2">
                              <Columns2 className="w-3.5 h-3.5 text-neutral-400" />
                              <span>{state.splitPageId ? 'Close Split-Screen' : 'Split-Screen View'}</span>
                            </span>
                            {!state.splitPageId && (
                              <span className="text-[10px] text-neutral-400">
                                {splitMenuOpen ? '−' : '+'}
                              </span>
                            )}
                          </button>
                          {splitMenuOpen && !state.splitPageId && (
                            <div className="mt-1 pl-2 max-h-40 overflow-y-auto space-y-0.5 border-l border-neutral-200 dark:border-[#27272E]">
                              {privatePagesForSplit.length === 0 ? (
                                <div className="px-2 py-1.5 text-[11px] text-neutral-400">
                                  Create another page to split.
                                </div>
                              ) : (
                                privatePagesForSplit.map((pg) => (
                                  <button
                                    key={pg.id}
                                    type="button"
                                    onClick={() => {
                                      setSplitPageId(pg.id);
                                      setSplitMenuOpen(false);
                                      setStyleMenuOpen(false);
                                    }}
                                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left text-xs text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
                                  >
                                    <span className="shrink-0">{pg.icon || '📄'}</span>
                                    <span className="truncate">{pg.title || 'Untitled'}</span>
                                  </button>
                                ))
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {activeSpace === 'private' && workspaceChannelsForPublish.length > 0 && (
                        <div>
                          <button
                            type="button"
                            onClick={() => setPublishSubOpen((v) => !v)}
                            className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-xs font-medium text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329] transition-colors"
                          >
                            <span className="flex items-center gap-2">
                              <Send className="w-3.5 h-3.5 text-neutral-400" />
                              <span>Publish to Server</span>
                            </span>
                            <span className="text-[10px] text-neutral-400">
                              {publishSubOpen ? '−' : '+'}
                            </span>
                          </button>
                          {publishSubOpen && (
                            <div className="mt-1 pl-2 space-y-0.5 border-l border-neutral-200 dark:border-[#27272E]">
                              {workspaceChannelsForPublish.map((dest) => (
                                <button
                                  key={dest.channelId}
                                  type="button"
                                  onClick={() => {
                                    publishPageToServer(activePage.id, dest.serverId, dest.channelId);
                                    setPublishSubOpen(false);
                                    setStyleMenuOpen(false);
                                  }}
                                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left hover:bg-neutral-100 dark:hover:bg-[#232329]"
                                >
                                  <FluentEmoji emoji={dest.serverIcon} size={14} />
                                  <div className="min-w-0">
                                    <div className="text-xs font-medium text-neutral-900 dark:text-[#ECECEF] truncate">
                                      {dest.serverName}
                                    </div>
                                    <div className="text-[10px] text-neutral-400 truncate">
                                      {dest.channelName}
                                    </div>
                                  </div>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setStyleMenuOpen(false);
                          setExportOpen(true);
                        }}
                        className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs font-medium text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329] transition-colors"
                      >
                        <Download className="w-3.5 h-3.5 text-neutral-400" />
                        <span>Export / Save Workspace</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="pt-2 border-t border-neutral-200/80 dark:border-[#27272E] space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setStyleMenuOpen(false);
                        setExportOpen(true);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329] transition-colors"
                    >
                      <Download className="w-3.5 h-3.5 text-neutral-400" />
                      <span>Export / Save Workspace</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setStyleMenuOpen(false);
                        openSettingsTab('workspace');
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329] transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <Sliders className="w-3.5 h-3.5 text-neutral-400" />
                        <span>Workspace &amp; API Settings</span>
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          aria-label="Help and shortcuts"
          title="Help & Shortcuts (Cmd/Ctrl + ?)"
          onClick={() => setHelpOpen(true)}
          className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-900 dark:text-[#9A9AA6] dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#232329] transition-colors"
        >
          <HelpCircle className="w-4 h-4" />
        </button>
      </div>

      {/* Floating Figma-Style Members & Roles Popover for Active Space */}
      {activeSpace === 'server' && activeServer && <MemberListDrawer server={activeServer} />}
    </header>
  );
};
