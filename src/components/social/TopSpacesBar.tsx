import React, { useState } from 'react';
import {
  BookOpen,
  Briefcase,
  Compass,
  Gamepad2,
  GraduationCap,
  Landmark,
  MessageSquareText,
  MessagesSquare,
  Pin,
  Plus,
  Radio,
  Settings,
  Store,
  Users,
} from 'lucide-react';
import { useWorkspace } from '../../store/WorkspaceContext';
import { getDmUnreadCount, getServerUnreadCount } from '../../engine/socialActions';
import {
  getPinnedServerIds,
  getUnpinnedServerIds,
  reorderSpaceOrder,
  togglePinnedServer,
} from '../../engine/spaceStudio';
import { FluentEmoji } from '../FluentEmoji';
import { CreateServerModal } from './CreateServerModal';
import { PWAInstallButton } from '../pwa/PWAInstallButton';

interface HoverTip {
  label: string;
  sub?: string;
  x: number;
  y: number;
}

interface TopSpacesBarProps {
  onOpenMobileAppModal?: () => void;
}

export const TopSpacesBar: React.FC<TopSpacesBarProps> = ({ onOpenMobileAppModal }) => {
  const {
    state,
    enterPrivateSpace,
    enterDmSpace,
    enterLearningSpace,
    enterServerWebsite,
    setFeedFilter,
    updateSocial,
    setSettingsOpen,
  } = useWorkspace();

  const [createSpaceOpen, setCreateSpaceOpen] = useState(false);
  const [unpinnedMenuOpen, setUnpinnedMenuOpen] = useState(false);
  const [hoveredTip, setHoveredTip] = useState<HoverTip | null>(null);
  const [draggedSpaceId, setDraggedSpaceId] = useState<string | null>(null);
  const [dropSpaceId, setDropSpaceId] = useState<string | null>(null);

  const social = state.social;
  if (!social) return null;

  const activeSpace = social.activeSpace;
  const isJournalActive = activeSpace === 'private';
  const isFeedActive = activeSpace === 'dm' && social.dmSubView === 'feed';
  const isBroadcastActive = activeSpace === 'dm' && social.dmSubView === 'broadcast';
  const isPollsActive = activeSpace === 'dm' && social.dmSubView === 'polls';
  const isDemocracyActive = activeSpace === 'dm' && social.dmSubView === 'democracy';
  const isGamingActive = activeSpace === 'dm' && social.dmSubView === 'gaming';
  const isBoardActive = activeSpace === 'dm' && social.dmSubView === 'board';
  const isJobsActive = activeSpace === 'dm' && social.dmSubView === 'jobs';
  const isNetworkActive =
    activeSpace === 'dm' &&
    (social.dmSubView === 'network' || social.dmSubView === 'random');
  const isChatsActive =
    activeSpace === 'dm' &&
    !isFeedActive &&
    !isBroadcastActive &&
    !isPollsActive &&
    !isDemocracyActive &&
    !isGamingActive &&
    !isBoardActive &&
    !isJobsActive &&
    !isNetworkActive;
  const isLearningActive = activeSpace === 'learning';

  const activeServer =
    activeSpace === 'server' && social.activeServerId
      ? social.servers[social.activeServerId]
      : null;

  const dmUnread = getDmUnreadCount(social);
  const pinnedSpaceIds = getPinnedServerIds(social.serverOrder, social.unpinnedServerIds);
  const unpinnedSpaceIds = getUnpinnedServerIds(social.serverOrder, social.unpinnedServerIds);

  const showTip = (el: HTMLElement, label: string, sub?: string) => {
    if (draggedSpaceId) return;
    const rect = el.getBoundingClientRect();
    setHoveredTip({
      label,
      sub,
      x: rect.left + rect.width / 2,
      y: rect.bottom + 8,
    });
  };

  const clearTip = () => setHoveredTip(null);

  const handleDropSpace = (targetId: string) => {
    if (draggedSpaceId && draggedSpaceId !== targetId) {
      updateSocial((s) => ({
        ...s,
        serverOrder: reorderSpaceOrder(s.serverOrder, draggedSpaceId, targetId),
      }));
    }
    setDraggedSpaceId(null);
    setDropSpaceId(null);
  };

  const activeContextLabel = isJournalActive
    ? 'Personal Journal'
    : isChatsActive
    ? social.dmSubView === 'friends'
      ? 'Chats · Friends'
      : 'Chats'
    : isNetworkActive
    ? social.dmSubView === 'random'
      ? 'Meet & Network · Random Match'
      : 'Meet & Network'
    : isFeedActive
    ? 'Feed'
    : isBroadcastActive
    ? 'Live & Podcasts'
    : isLearningActive
    ? 'Official Learning'
    : isPollsActive
    ? 'Commentary Forums'
    : isDemocracyActive
    ? 'Democracy & Parties'
    : isGamingActive
    ? 'Gaming Hub'
    : isBoardActive
    ? 'Marketplace'
    : isJobsActive
    ? 'Jobs & Talent Match'
    : activeServer?.name || 'Space';

  const navItems: {
    id: string;
    testId: string;
    label: string;
    sub: string;
    active: boolean;
    badge?: number;
    icon: React.ReactNode;
    onClick: () => void;
  }[] = [
    {
      id: 'journal',
      testId: 'dock-personal-journal',
      label: 'Personal Journal',
      sub: 'Private notes & databases',
      active: isJournalActive,
      icon: <BookOpen className="w-[15px] h-[15px]" strokeWidth={2} />,
      onClick: () => enterPrivateSpace(),
    },
    {
      id: 'chats',
      testId: 'dock-social-hub',
      label: 'Chats',
      sub: 'Direct messages, statuses & stories',
      active: isChatsActive,
      badge: dmUnread,
      icon: <MessagesSquare className="w-[15px] h-[15px]" strokeWidth={2} />,
      onClick: () => enterDmSpace(undefined, 'chat'),
    },
    {
      id: 'network',
      testId: 'dock-network',
      label: 'Meet & Network',
      sub: 'Nearby people grid, interest filters & random match',
      active: isNetworkActive,
      icon: <Users className="w-[15px] h-[15px]" strokeWidth={2} />,
      onClick: () => enterDmSpace(undefined, 'network'),
    },
    {
      id: 'feed',
      testId: 'dock-feed',
      label: 'Feed',
      sub: 'Visual posts, shorts, pins & official spaces',
      active: isFeedActive,
      icon: <Compass className="w-[15px] h-[15px]" strokeWidth={2} />,
      onClick: () => setFeedFilter('all', null),
    },
    {
      id: 'broadcast',
      testId: 'dock-broadcast',
      label: 'Live & Podcasts',
      sub: 'Livestreams, audio & video podcasts, and long-form shows',
      active: isBroadcastActive,
      icon: <Radio className="w-[15px] h-[15px]" strokeWidth={2} />,
      onClick: () => enterDmSpace(undefined, 'broadcast'),
    },
    {
      id: 'learning',
      testId: 'dock-learning',
      label: 'Learning',
      sub: 'Official curriculum & 3D WikiGraph',
      active: isLearningActive,
      icon: <GraduationCap className="w-[15px] h-[15px]" strokeWidth={2} />,
      onClick: () => enterLearningSpace(),
    },
    {
      id: 'polls',
      testId: 'dock-polls',
      label: 'Commentary Forums',
      sub: 'Reddit-style threads, nested debates & community polls',
      active: isPollsActive,
      icon: <MessageSquareText className="w-[15px] h-[15px]" strokeWidth={2} />,
      onClick: () => enterDmSpace(undefined, 'polls'),
    },
    {
      id: 'democracy',
      testId: 'dock-democracy',
      label: 'Democracy & Parties',
      sub: 'Verified political threads, grassroots parties & People’s Mandate',
      active: isDemocracyActive,
      icon: <Landmark className="w-[15px] h-[15px]" strokeWidth={2} />,
      onClick: () => enterDmSpace(undefined, 'democracy'),
    },
    {
      id: 'gaming',
      testId: 'dock-gaming',
      label: 'Gaming',
      sub: 'New releases, genres & indie playtests',
      active: isGamingActive,
      icon: <Gamepad2 className="w-[15px] h-[15px]" strokeWidth={2} />,
      onClick: () => enterDmSpace(undefined, 'gaming'),
    },
    {
      id: 'board',
      testId: 'dock-board',
      label: 'Marketplace',
      sub: 'Collaborative goods, services & Spaces recruiting',
      active: isBoardActive,
      icon: <Store className="w-[15px] h-[15px]" strokeWidth={2} />,
      onClick: () => enterDmSpace(undefined, 'board'),
    },
    {
      id: 'jobs',
      testId: 'dock-jobs',
      label: 'Jobs & Employment',
      sub: 'Swipe match, live interviews & CV studio',
      active: isJobsActive,
      badge: social.jobsHub?.matches.length || 0,
      icon: <Briefcase className="w-[15px] h-[15px]" strokeWidth={2} />,
      onClick: () => enterDmSpace(undefined, 'jobs'),
    },
  ];

  return (
    <>
      <nav
        aria-label="Primary navigation and spaces dock"
        data-testid="top-spaces-bar"
        className="w-full h-11 shrink-0 border-b border-neutral-200 dark:border-[#27272E] bg-[#F2F2F0] dark:bg-[#0C0C0F] px-3 sm:px-5 flex items-center justify-between gap-3 select-none z-30"
      >
        <div
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0 flex-1 h-full"
          onScroll={clearTip}
        >
          {/* Core Navigation Icons: Journal · Chats · Feed · Learning · Polls */}
          <div className="flex items-center gap-1.5 shrink-0 h-full">
            {navItems.map((item) => (
              <div key={item.id} className="relative h-full flex items-center">
                <button
                  type="button"
                  data-testid={item.testId}
                  aria-label={item.label}
                  aria-current={item.active ? 'page' : undefined}
                  onClick={item.onClick}
                  onMouseEnter={(e) => showTip(e.currentTarget, item.label, item.sub)}
                  onMouseLeave={clearTip}
                  onFocus={(e) => showTip(e.currentTarget, item.label, item.sub)}
                  onBlur={clearTip}
                  className={`group relative w-8 h-8 flex items-center justify-center transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                    item.active
                      ? 'rounded-[10px] text-white shadow-xs'
                      : 'rounded-[16px] hover:rounded-[10px] bg-white dark:bg-[#1B1B21] text-neutral-600 dark:text-[#A5A5B2] hover:text-neutral-900 dark:hover:text-[#ECECEF] border border-neutral-200/90 dark:border-[#282832] hover:border-neutral-300 dark:hover:border-[#3A3A47]'
                  }`}
                  style={item.active ? { backgroundColor: 'var(--accent)' } : undefined}
                >
                  {item.icon}
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-mono tabular-nums font-bold flex items-center justify-center ring-2 ring-[#F2F2F0] dark:ring-[#0C0C0F]">
                      {item.badge}
                    </span>
                  )}
                </button>
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 h-[2.5px] rounded-t-full transition-all duration-150 ${
                    item.active ? 'w-4 opacity-100' : 'w-0 opacity-0'
                  }`}
                  style={item.active ? { backgroundColor: 'var(--accent)' } : undefined}
                />
              </div>
            ))}
          </div>

          {/* Hairline Vertical Divider separating Core Sections from Pinned / Joined Spaces */}
          <div
            aria-hidden="true"
            className="h-4 w-px bg-neutral-300/90 dark:bg-[#27272E] mx-1 shrink-0"
          />

          {/* Horizontal Drag-to-Reorder Pinned / Joined Spaces Strip */}
          <div className="flex items-center gap-1.5 shrink-0 h-full" aria-label="Pinned and joined spaces">
            {pinnedSpaceIds.map((srvId) => {
              const srv = social.servers[srvId];
              if (!srv) return null;
              const isActive = activeSpace === 'server' && social.activeServerId === srvId;
              const isDragging = draggedSpaceId === srvId;
              const isDropTarget = dropSpaceId === srvId && draggedSpaceId !== srvId;
              const unread = getServerUnreadCount(srv);
              const memberCount = Object.keys(srv.memberRoles).length;

              return (
                <div
                  key={srvId}
                  onDragOver={(e) => {
                    if (draggedSpaceId && draggedSpaceId !== srvId) {
                      e.preventDefault();
                      setDropSpaceId(srvId);
                    }
                  }}
                  onDragLeave={() => {
                    if (dropSpaceId === srvId) setDropSpaceId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDropSpace(srvId);
                  }}
                  className="relative h-full flex items-center"
                >
                  <button
                    type="button"
                    draggable
                    data-testid={`dock-space-${srvId}`}
                    aria-label={srv.name}
                    aria-current={isActive ? 'page' : undefined}
                    onDragStart={(e) => {
                      clearTip();
                      setDraggedSpaceId(srvId);
                      e.dataTransfer.setData('text/space-id', srvId);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragEnd={() => {
                      setDraggedSpaceId(null);
                      setDropSpaceId(null);
                    }}
                    onClick={() => enterServerWebsite(srvId)}
                    onMouseEnter={(e) =>
                      showTip(
                        e.currentTarget,
                        srv.name,
                        `${memberCount} ${memberCount === 1 ? 'member' : 'members'} · Drag to reorder`
                      )
                    }
                    onMouseLeave={clearTip}
                    onFocus={(e) =>
                      showTip(
                        e.currentTarget,
                        srv.name,
                        `${memberCount} ${memberCount === 1 ? 'member' : 'members'} · Drag to reorder`
                      )
                    }
                    onBlur={clearTip}
                    className={`group relative w-8 h-8 flex items-center justify-center transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                      isDragging ? 'opacity-45 scale-95' : ''
                    } ${
                      isDropTarget
                        ? 'ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[#F2F2F0] dark:ring-offset-[#0C0C0F]'
                        : ''
                    } ${
                      isActive
                        ? 'rounded-[10px] border shadow-xs'
                        : 'rounded-[16px] hover:rounded-[10px] bg-white dark:bg-[#1B1B21] border border-neutral-200/90 dark:border-[#282832] hover:border-neutral-300 dark:hover:border-[#3A3A47]'
                    }`}
                    style={
                      isActive
                        ? {
                            backgroundColor: srv.accentColor
                              ? `${srv.accentColor}26`
                              : 'var(--accent-soft)',
                            borderColor: srv.accentColor || 'var(--accent)',
                          }
                        : undefined
                    }
                  >
                    <FluentEmoji emoji={srv.icon || srv.shortCode} size={18} />

                    {unread > 0 && !isActive && (
                      <span
                        className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full ring-2 ring-[#F2F2F0] dark:ring-[#0C0C0F]"
                        style={{ backgroundColor: srv.accentColor || 'var(--accent)' }}
                        aria-label={`${unread} unread`}
                      />
                    )}
                  </button>

                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 h-[2.5px] rounded-t-full transition-all duration-150 ${
                      isActive ? 'w-4 opacity-100' : 'w-0 opacity-0'
                    }`}
                    style={
                      isActive
                        ? { backgroundColor: srv.accentColor || 'var(--accent)' }
                        : undefined
                    }
                  />
                </div>
              );
            })}

            {/* Unpinned Joined Spaces Drawer Trigger (only shown when user has unpinned any Space) */}
            {unpinnedSpaceIds.length > 0 && (
              <div className="relative h-full flex items-center">
                <button
                  type="button"
                  data-testid="dock-unpinned-spaces"
                  aria-label={`${unpinnedSpaceIds.length} unpinned spaces`}
                  aria-expanded={unpinnedMenuOpen}
                  onClick={() => {
                    clearTip();
                    setUnpinnedMenuOpen((v) => !v);
                  }}
                  onMouseEnter={(e) =>
                    showTip(
                      e.currentTarget,
                      'Unpinned Spaces',
                      `${unpinnedSpaceIds.length} joined · click to open or re-pin`
                    )
                  }
                  onMouseLeave={clearTip}
                  className={`w-8 h-8 rounded-[16px] hover:rounded-[10px] flex items-center justify-center text-[11px] font-mono font-semibold transition-all duration-150 ease-out border ${
                    unpinnedMenuOpen
                      ? 'rounded-[10px] border-[var(--accent)] bg-[var(--accent-soft)] text-neutral-900 dark:text-[#ECECEF]'
                      : 'bg-white dark:bg-[#1B1B21] border-neutral-200/90 dark:border-[#282832] text-neutral-600 dark:text-[#A5A5B2] hover:text-neutral-900 dark:hover:text-[#ECECEF]'
                  }`}
                >
                  +{unpinnedSpaceIds.length}
                </button>
              </div>
            )}

            {/* Add / Join Space Squircle */}
            <div className="relative h-full flex items-center">
              <button
                type="button"
                data-testid="dock-add-space"
                aria-label="Create or Join Space"
                onClick={() => setCreateSpaceOpen(true)}
                onMouseEnter={(e) =>
                  showTip(e.currentTarget, 'Add Space', 'Create or pin a collaborative Space')
                }
                onMouseLeave={clearTip}
                onFocus={(e) =>
                  showTip(e.currentTarget, 'Add Space', 'Create or pin a collaborative Space')
                }
                onBlur={clearTip}
                className="w-8 h-8 rounded-[16px] hover:rounded-[10px] flex items-center justify-center text-neutral-500 dark:text-[#9A9AA6] hover:text-emerald-600 dark:hover:text-emerald-400 bg-transparent hover:bg-emerald-500/10 border border-dashed border-neutral-300 dark:border-[#32323D] hover:border-emerald-500/50 transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={2} />
              </button>
            </div>
          </div>
        </div>

        {/* Right Zone: Quiet Active Context Indicator + Mobile App / APK + Settings */}
        <div className="flex items-center gap-2 shrink-0">
          <span
            data-testid="dock-active-label"
            className="hidden lg:inline text-xs font-medium text-neutral-500 dark:text-[#8E8E9B] whitespace-nowrap truncate max-w-[200px]"
          >
            {activeContextLabel}
          </span>
          <div
            aria-hidden="true"
            className="hidden lg:block h-3.5 w-px bg-neutral-200 dark:bg-[#27272E]"
          />
          {onOpenMobileAppModal && (
            <PWAInstallButton onOpenModal={onOpenMobileAppModal} />
          )}
          <button
            type="button"
            data-testid="top-bar-settings-btn"
            aria-label="Open Workspace Settings"
            onClick={() => setSettingsOpen(true)}
            onMouseEnter={(e) => showTip(e.currentTarget, 'Workspace Settings')}
            onMouseLeave={clearTip}
            onFocus={(e) => showTip(e.currentTarget, 'Workspace Settings')}
            onBlur={clearTip}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:bg-neutral-200/70 dark:hover:bg-[#1C1C20] transition-colors shrink-0"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
        </div>
      </nav>

      {/* Unpinned Spaces Popover */}
      {unpinnedMenuOpen && unpinnedSpaceIds.length > 0 && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setUnpinnedMenuOpen(false)}
          />
          <div
            role="dialog"
            aria-label="Unpinned Spaces"
            className="fixed left-4 top-[92px] z-50 w-64 rounded-xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl p-2 space-y-1"
          >
            <div className="px-2 py-1 text-[11px] font-medium text-neutral-400 dark:text-[#666672]">
              Unpinned Joined Spaces
            </div>
            {unpinnedSpaceIds.map((srvId) => {
              const srv = social.servers[srvId];
              if (!srv) return null;
              return (
                <div
                  key={srvId}
                  className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-[#232329]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      enterServerWebsite(srvId);
                      setUnpinnedMenuOpen(false);
                    }}
                    className="flex-1 flex items-center gap-2 min-w-0 text-left"
                  >
                    <FluentEmoji emoji={srv.icon || srv.shortCode} size={16} />
                    <span className="text-xs font-medium text-neutral-900 dark:text-[#ECECEF] truncate">
                      {srv.name}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Pin ${srv.name} to top bar`}
                    title="Pin to top bar"
                    onClick={() => {
                      updateSocial((s) => ({
                        ...s,
                        unpinnedServerIds: togglePinnedServer(s.unpinnedServerIds, srvId),
                      }));
                    }}
                    className="p-1 rounded-md text-neutral-400 hover:text-[var(--accent)] hover:bg-neutral-200/70 dark:hover:bg-[#2C2C34]"
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Unclipped Fixed-Position Dock Tooltip */}
      {hoveredTip && (
        <div
          role="tooltip"
          style={{
            left: `${Math.max(150, Math.min(window.innerWidth - 150, hoveredTip.x))}px`,
            top: `${hoveredTip.y}px`,
          }}
          className="fixed -translate-x-1/2 z-50 pointer-events-none px-2.5 py-1.5 rounded-lg bg-neutral-900 dark:bg-[#1F1F26] text-white dark:text-[#ECECEF] border border-neutral-800 dark:border-[#32323D] shadow-xl whitespace-nowrap"
        >
          <div className="text-xs font-semibold leading-tight">{hoveredTip.label}</div>
          {hoveredTip.sub && (
            <div className="text-[10px] text-neutral-400 dark:text-[#9A9AA6] mt-0.5 leading-tight">
              {hoveredTip.sub}
            </div>
          )}
        </div>
      )}

      <CreateServerModal open={createSpaceOpen} onClose={() => setCreateSpaceOpen(false)} />
    </>
  );
};
