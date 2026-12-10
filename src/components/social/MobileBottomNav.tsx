import React, { useState } from 'react';
import {
  BookOpen,
  Briefcase,
  Compass,
  Gamepad2,
  GraduationCap,
  Landmark,
  LayoutGrid,
  MessageSquareText,
  MessagesSquare,
  PanelLeft,
  Radio,
  Settings,
  Smartphone,
  Store,
  Users,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../store/WorkspaceContext';
import { getDmUnreadCount } from '../../engine/socialActions';
import { getPinnedServerIds } from '../../engine/spaceStudio';
import { resolveMobileBottomTab } from '../../engine/mobileApp';
import { FluentEmoji } from '../FluentEmoji';

interface MobileBottomNavProps {
  onOpenMobileAppModal: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  onOpenMobileAppModal,
}) => {
  const {
    state,
    sidebarOpen,
    setSidebarOpen,
    enterPrivateSpace,
    enterDmSpace,
    enterLearningSpace,
    enterServerWebsite,
    setFeedFilter,
    setSettingsOpen,
  } = useWorkspace();

  const [moreOpen, setMoreOpen] = useState(false);

  const social = state.social;
  if (!social || social.profileFullPage) return null;

  const activeTab = resolveMobileBottomTab(social.activeSpace, social.dmSubView);
  const dmUnread = getDmUnreadCount(social);
  const pinnedSpaceIds = getPinnedServerIds(social.serverOrder, social.unpinnedServerIds);

  const runAndClose = (fn: () => void) => {
    fn();
    setMoreOpen(false);
    setSidebarOpen(false);
  };

  return (
    <>
      <nav
        aria-label="Mobile bottom navigation"
        data-testid="mobile-bottom-nav"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-neutral-200 dark:border-[#27272E] bg-[#F8F8F7]/95 dark:bg-[#121216]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] select-none"
      >
        <div className="grid grid-cols-5 h-14 px-1">
          <button
            type="button"
            data-testid="mobile-tab-chats"
            onClick={() => runAndClose(() => enterDmSpace(undefined, 'chat'))}
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
              activeTab === 'chats' && !moreOpen
                ? 'text-[var(--accent)]'
                : 'text-neutral-500 dark:text-[#9A9AA6]'
            }`}
          >
            <span className="relative">
              <MessagesSquare className="w-5 h-5" strokeWidth={activeTab === 'chats' ? 2.2 : 1.8} />
              {dmUnread > 0 && (
                <span className="absolute -top-1 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-mono font-bold flex items-center justify-center">
                  {dmUnread}
                </span>
              )}
            </span>
            <span>Chats</span>
          </button>

          <button
            type="button"
            data-testid="mobile-tab-feed"
            onClick={() => runAndClose(() => setFeedFilter('all', null))}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
              activeTab === 'feed' && !moreOpen
                ? 'text-[var(--accent)]'
                : 'text-neutral-500 dark:text-[#9A9AA6]'
            }`}
          >
            <Compass className="w-5 h-5" strokeWidth={activeTab === 'feed' ? 2.2 : 1.8} />
            <span>Feed</span>
          </button>

          <button
            type="button"
            data-testid="mobile-tab-broadcast"
            onClick={() => runAndClose(() => enterDmSpace(undefined, 'broadcast'))}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
              activeTab === 'broadcast' && !moreOpen
                ? 'text-[var(--accent)]'
                : 'text-neutral-500 dark:text-[#9A9AA6]'
            }`}
          >
            <Radio className="w-5 h-5" strokeWidth={activeTab === 'broadcast' ? 2.2 : 1.8} />
            <span>Live</span>
          </button>

          <button
            type="button"
            data-testid="mobile-tab-democracy"
            onClick={() => runAndClose(() => enterDmSpace(undefined, 'democracy'))}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
              activeTab === 'democracy' && !moreOpen
                ? 'text-[var(--accent)]'
                : 'text-neutral-500 dark:text-[#9A9AA6]'
            }`}
          >
            <Landmark className="w-5 h-5" strokeWidth={activeTab === 'democracy' ? 2.2 : 1.8} />
            <span>Civic</span>
          </button>

          <button
            type="button"
            data-testid="mobile-tab-more"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((v) => !v)}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
              moreOpen || activeTab === 'more'
                ? 'text-[var(--accent)]'
                : 'text-neutral-500 dark:text-[#9A9AA6]'
            }`}
          >
            <LayoutGrid className="w-5 h-5" strokeWidth={moreOpen || activeTab === 'more' ? 2.2 : 1.8} />
            <span>More</span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" Drawer Sheet */}
      {moreOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/55 backdrop-blur-[2px]"
          onClick={() => setMoreOpen(false)}
        >
          <div
            role="dialog"
            aria-label="All Folio OS sections"
            data-testid="mobile-more-sheet"
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-2xl bg-white dark:bg-[#17171C] border-t border-neutral-200 dark:border-[#27272E] shadow-2xl max-h-[82vh] flex flex-col pb-[env(safe-area-inset-bottom)]"
          >
            <div className="px-4 py-3 border-b border-neutral-200 dark:border-[#27272E] flex items-center justify-between">
              <span className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
                Explore Folio OS
              </span>
              <button
                type="button"
                aria-label="Close sections menu"
                onClick={() => setMoreOpen(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 dark:hover:text-[#ECECEF]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-4">
              {/* Install App / Android APK Highlight Card */}
              <button
                type="button"
                data-testid="mobile-sheet-install-btn"
                onClick={() => {
                  setMoreOpen(false);
                  onOpenMobileAppModal();
                }}
                className="w-full p-3 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] flex items-center justify-between gap-3 text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <Smartphone className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF]">
                      Install Mobile App &amp; Android APK
                    </div>
                    <div className="text-[11px] text-neutral-600 dark:text-[#A5A5B2] truncate">
                      Add to Home Screen or package an Android .apk
                    </div>
                  </div>
                </div>
              </button>

              {/* All Core Sections Grid */}
              <div className="grid grid-cols-2 gap-2">
                {[
                  {
                    label: 'Personal Journal',
                    icon: BookOpen,
                    onClick: () => runAndClose(() => enterPrivateSpace()),
                  },
                  {
                    label: 'Meet & Network',
                    icon: Users,
                    onClick: () => runAndClose(() => enterDmSpace(undefined, 'network')),
                  },
                  {
                    label: 'Learning',
                    icon: GraduationCap,
                    onClick: () => runAndClose(() => enterLearningSpace()),
                  },
                  {
                    label: 'Commentary Forums',
                    icon: MessageSquareText,
                    onClick: () => runAndClose(() => enterDmSpace(undefined, 'polls')),
                  },
                  {
                    label: 'Gaming Hub',
                    icon: Gamepad2,
                    onClick: () => runAndClose(() => enterDmSpace(undefined, 'gaming')),
                  },
                  {
                    label: 'Marketplace',
                    icon: Store,
                    onClick: () => runAndClose(() => enterDmSpace(undefined, 'board')),
                  },
                  {
                    label: 'Jobs & Employment',
                    icon: Briefcase,
                    onClick: () => runAndClose(() => enterDmSpace(undefined, 'jobs')),
                  },
                  {
                    label: sidebarOpen ? 'Hide Section Drawer' : 'Open Section Drawer',
                    icon: PanelLeft,
                    onClick: () => {
                      setMoreOpen(false);
                      setSidebarOpen((v) => !v);
                    },
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.onClick}
                      className="flex items-center gap-2.5 p-3 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#1E1E24] text-left text-xs font-medium text-neutral-800 dark:text-[#ECECEF] active:scale-[0.98] transition-transform"
                    >
                      <Icon className="w-4 h-4 text-[var(--accent)] shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Pinned Spaces */}
              {pinnedSpaceIds.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-[#666672]">
                    Pinned Spaces
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {pinnedSpaceIds.map((srvId) => {
                      const srv = social.servers[srvId];
                      if (!srv) return null;
                      return (
                        <button
                          key={srvId}
                          type="button"
                          onClick={() => runAndClose(() => enterServerWebsite(srvId))}
                          className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#1E1E24] text-xs font-medium text-neutral-800 dark:text-[#ECECEF]"
                        >
                          <FluentEmoji emoji={srv.icon || srv.shortCode} size={16} />
                          <span>{srv.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Settings Shortcut */}
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  setSettingsOpen(true);
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-neutral-200 dark:border-[#27272E] text-xs font-medium text-neutral-600 dark:text-[#A5A5B2]"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Workspace Settings</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
