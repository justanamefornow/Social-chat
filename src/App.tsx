import React, { Suspense, lazy, useState } from 'react';
import { AlertTriangle, ArrowLeft, Plus, RotateCcw, X } from 'lucide-react';
import { DatabaseProperty, Page } from './types/workspace';
import { WorkspaceProvider, useWorkspace } from './store/WorkspaceContext';
import { resolveActiveSpaceSection } from './engine/spaceStudio';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { PageHeader } from './components/PageHeader';
import { BlockEditor } from './components/editor/BlockEditor';
import { ChatProfileStatusBar } from './components/social/ChatProfileStatusBar';
import { TopSpacesBar } from './components/social/TopSpacesBar';
import { StoriesBar } from './components/social/StoriesBar';
import { SectionTagFilterBar } from './components/social/SectionTagFilterBar';
import { MobileBottomNav } from './components/social/MobileBottomNav';
import { OfflineIndicator } from './components/pwa/OfflineIndicator';
import { MobileAppModal } from './components/pwa/MobileAppModal';

// Lazy-load secondary views, databases, social stages, learning hub & global modals
// so initial boot fetches only the lightweight Personal Journal shell.
const DatabaseView = lazy(() =>
  import('./components/database/DatabaseView').then((m) => ({ default: m.DatabaseView }))
);
const PropertyCell = lazy(() =>
  import('./components/database/PropertyCell').then((m) => ({ default: m.PropertyCell }))
);
const FormulaEditorModal = lazy(() =>
  import('./components/database/FormulaEditorModal').then((m) => ({
    default: m.FormulaEditorModal,
  }))
);
const ItemPeekModal = lazy(() =>
  import('./components/database/ItemPeekModal').then((m) => ({ default: m.ItemPeekModal }))
);
const QuickFindModal = lazy(() =>
  import('./components/QuickFindModal').then((m) => ({ default: m.QuickFindModal }))
);
const SettingsConsole = lazy(() =>
  import('./components/SettingsConsole').then((m) => ({ default: m.SettingsConsole }))
);
const HelpDrawer = lazy(() =>
  import('./components/HelpDrawer').then((m) => ({ default: m.HelpDrawer }))
);
const TrashModal = lazy(() =>
  import('./components/TrashModal').then((m) => ({ default: m.TrashModal }))
);
const ExportImportModal = lazy(() =>
  import('./components/ExportImportModal').then((m) => ({ default: m.ExportImportModal }))
);
const ChatStage = lazy(() =>
  import('./components/social/ChatStage').then((m) => ({ default: m.ChatStage }))
);
const DemocraticChatStage = lazy(() =>
  import('./components/social/DemocraticChatStage').then((m) => ({
    default: m.DemocraticChatStage,
  }))
);
const MediaGalleryStage = lazy(() =>
  import('./components/social/MediaGalleryStage').then((m) => ({ default: m.MediaGalleryStage }))
);
const VoiceHuddleStage = lazy(() =>
  import('./components/social/VoiceHuddleStage').then((m) => ({ default: m.VoiceHuddleStage }))
);
const RandomMatchStage = lazy(() =>
  import('./components/social/RandomMatchStage').then((m) => ({ default: m.RandomMatchStage }))
);
const CreatorFeedView = lazy(() =>
  import('./components/social/CreatorFeedView').then((m) => ({ default: m.CreatorFeedView }))
);
const PollsHubStage = lazy(() =>
  import('./components/social/PollsHubStage').then((m) => ({ default: m.PollsHubStage }))
);
const BroadcastHubStage = lazy(() =>
  import('./components/social/BroadcastHubStage').then((m) => ({
    default: m.BroadcastHubStage,
  }))
);
const DemocracyHubStage = lazy(() =>
  import('./components/social/DemocracyHubStage').then((m) => ({
    default: m.DemocracyHubStage,
  }))
);
const GamingHubStage = lazy(() =>
  import('./components/social/GamingHubStage').then((m) => ({ default: m.GamingHubStage }))
);
const PublicBoardStage = lazy(() =>
  import('./components/social/PublicBoardStage').then((m) => ({ default: m.PublicBoardStage }))
);
const JobsHubStage = lazy(() =>
  import('./components/social/JobsHubStage').then((m) => ({ default: m.JobsHubStage }))
);
const NetworkingHubStage = lazy(() =>
  import('./components/social/NetworkingHubStage').then((m) => ({
    default: m.NetworkingHubStage,
  }))
);
const ServerProfileModal = lazy(() =>
  import('./components/social/ServerProfileModal').then((m) => ({
    default: m.ServerProfileModal,
  }))
);
const OfficialLearningStage = lazy(() =>
  import('./components/learning/OfficialLearningStage').then((m) => ({
    default: m.OfficialLearningStage,
  }))
);
const SpaceRoomsGrid = lazy(() =>
  import('./components/social/SpaceRoomsGrid').then((m) => ({ default: m.SpaceRoomsGrid }))
);
const UserProfileContent = lazy(() =>
  import('./components/social/UserProfileModal').then((m) => ({
    default: m.UserProfileContent,
  }))
);
const UserProfileModal = lazy(() =>
  import('./components/social/UserProfileModal').then((m) => ({ default: m.UserProfileModal }))
);
const ServerSettingsModal = lazy(() =>
  import('./components/social/ServerSettingsModal').then((m) => ({
    default: m.ServerSettingsModal,
  }))
);
const ServerWebsiteStage = lazy(() =>
  import('./components/social/ServerWebsiteStage').then((m) => ({
    default: m.ServerWebsiteStage,
  }))
);

const StageFallback: React.FC = () => (
  <div className="flex-1 h-full flex items-center justify-center bg-white dark:bg-[#111113]">
    <div className="w-5 h-5 rounded-full border-2 border-neutral-300 dark:border-[#27272E] border-t-[var(--accent)] animate-spin" />
  </div>
);

const PageCanvas: React.FC<{
  page: Page;
  isSplitPane?: boolean;
  onCloseSplit?: () => void;
  onEditFormula: (prop: DatabaseProperty, dbId: string) => void;
}> = ({ page, isSplitPane = false, onCloseSplit, onEditFormula }) => {
  const { state, restorePage, navigateToPage } = useWorkspace();

  const itemDb = page.databaseId ? state.databases[page.databaseId] : null;
  const fullPageDb =
    page.isDatabasePage && page.fullPageDatabaseId
      ? state.databases[page.fullPageDatabaseId]
      : null;

  const fontClass =
    page.style.font === 'serif'
      ? 'font-page-serif'
      : page.style.font === 'mono'
      ? 'font-page-mono'
      : 'font-page-sans';

  const textSizeClass = page.style.smallText ? 'text-[14px]' : 'text-[15.5px]';
  const containerWidthClass =
    fullPageDb || page.style.fullWidth || isSplitPane
      ? 'w-full px-6 sm:px-10'
      : 'w-full max-w-[860px] mx-auto px-10 sm:px-14';

  return (
    <div className={`flex-1 h-full overflow-y-auto overflow-x-hidden ${fontClass} ${textSizeClass}`}>
      {isSplitPane && (
        <div className="sticky top-0 z-20 flex items-center justify-between px-4 py-2 bg-neutral-50/95 dark:bg-[#151518]/95 backdrop-blur-xs border-b border-neutral-200 dark:border-[#27272E]">
          <button
            type="button"
            onClick={() => navigateToPage(page.id)}
            className="flex items-center gap-1.5 text-xs font-semibold text-neutral-700 dark:text-[#ECECEF] hover:underline truncate"
          >
            <span>{page.icon || '📄'}</span>
            <span className="truncate">{page.title || 'Untitled'}</span>
          </button>
          {onCloseSplit && (
            <button
              type="button"
              aria-label="Close split pane"
              onClick={onCloseSplit}
              className="p-1 rounded text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      <div className="pb-28">
        {page.isTrashed && (
          <div className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-900/60 px-6 py-2.5 flex items-center justify-between gap-4">
            <span className="text-xs font-medium text-amber-800 dark:text-amber-200">
              This page is in Trash. Restore it to edit and include it in your workspace tree.
            </span>
            <button
              type="button"
              onClick={() => restorePage(page.id)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-amber-600 text-white hover:bg-amber-700"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restore page
            </button>
          </div>
        )}

        <PageHeader page={page} />

        <div className={containerWidthClass}>
          {fullPageDb ? (
            <div className="mt-2">
              <Suspense fallback={<StageFallback />}>
                <DatabaseView databaseId={fullPageDb.id} />
              </Suspense>
            </div>
          ) : (
            <>
              {itemDb && (() => {
                const parentDbPage = Object.values(state.pages).find(
                  (p) => p.isDatabasePage && p.fullPageDatabaseId === itemDb.id && !p.isTrashed
                );
                return (
                  <section
                    aria-label="Database properties"
                    className="mb-6 pb-5 border-b border-neutral-200 dark:border-[#27272E]"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                        {itemDb.icon} {itemDb.name} Properties
                      </span>
                      {parentDbPage && (
                        <button
                          type="button"
                          onClick={() => navigateToPage(parentDbPage.id)}
                          className="text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 underline underline-offset-2"
                        >
                          Back to {itemDb.name}
                        </button>
                      )}
                    </div>
                    <Suspense fallback={null}>
                      <div className="space-y-1">
                        {itemDb.properties
                          .filter((p) => p.type !== 'title')
                          .map((prop) => (
                            <div
                              key={prop.id}
                              className="grid grid-cols-[160px_1fr] sm:grid-cols-[190px_1fr] items-center gap-3 py-1 px-2 -mx-2 rounded-md hover:bg-neutral-50 dark:hover:bg-[#232329]/50"
                            >
                              <span className="text-xs font-medium text-neutral-500 dark:text-[#9A9AA6] truncate">
                                {prop.name}
                              </span>
                              <div className="min-w-0">
                                <PropertyCell
                                  db={itemDb}
                                  page={page}
                                  prop={prop}
                                  onOpenPage={navigateToPage}
                                  onOpenFormulaEditor={(p) => onEditFormula(p, itemDb.id)}
                                />
                              </div>
                            </div>
                          ))}
                      </div>
                    </Suspense>
                  </section>
                );
              })()}

              <BlockEditor page={page} />
            </>
          )}
        </div>
      </div>
    </div>
  );
};

const WorkspaceShell: React.FC = () => {
  const {
    state,
    toast,
    showToast,
    pendingConfirmation,
    dismissConfirmation,
    createPage,
    setSplitPageId,
    enterServerChannel,
    createChannel,
    updateSocial,
    quickFindOpen,
    settingsOpen,
    helpOpen,
    trashOpen,
    exportOpen,
  } = useWorkspace();

  const [editingFormula, setEditingFormula] = useState<{
    prop: DatabaseProperty;
    dbId: string;
  } | null>(null);
  const [mobileAppModalOpen, setMobileAppModalOpen] = useState(false);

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

  const activePage = state.pages[state.activePageId];
  const splitPage =
    activeSpace === 'private' && state.splitPageId && state.splitPageId !== state.activePageId
      ? state.pages[state.splitPageId]
      : null;

  const renderMainStage = () => {
    // Full-page Creator Hub view
    if (social?.profileFullPage && social.activeProfileUserId) {
      return (
        <main className="flex-1 min-h-0 overflow-hidden flex flex-col">
          <Suspense fallback={<StageFallback />}>
            <UserProfileContent userId={social.activeProfileUserId} fullPage />
          </Suspense>
        </main>
      );
    }

    // Direct Messages, Random Match, Polls Hub, Democracy, Broadcast, Creator Feed & Friends Space
    if (activeSpace === 'dm' && social) {
      if (social.dmSubView === 'broadcast') {
        return (
          <main className="flex-1 min-h-0 overflow-hidden flex flex-col">
            <Suspense fallback={<StageFallback />}>
              <BroadcastHubStage />
            </Suspense>
          </main>
        );
      }
      if (social.dmSubView === 'polls') {
        return (
          <main className="flex-1 min-h-0 overflow-hidden flex flex-col">
            <Suspense fallback={<StageFallback />}>
              <PollsHubStage />
            </Suspense>
          </main>
        );
      }
      if (social.dmSubView === 'democracy') {
        return (
          <main className="flex-1 min-h-0 overflow-hidden flex flex-col">
            <Suspense fallback={<StageFallback />}>
              <DemocracyHubStage />
            </Suspense>
          </main>
        );
      }
      if (social.dmSubView === 'gaming') {
        return (
          <main className="flex-1 min-h-0 overflow-hidden flex flex-col">
            <Suspense fallback={<StageFallback />}>
              <GamingHubStage />
            </Suspense>
          </main>
        );
      }
      if (social.dmSubView === 'board') {
        return (
          <main className="flex-1 min-h-0 overflow-hidden flex flex-col">
            <Suspense fallback={<StageFallback />}>
              <PublicBoardStage />
            </Suspense>
          </main>
        );
      }
      if (social.dmSubView === 'jobs') {
        return (
          <main className="flex-1 min-h-0 overflow-hidden flex flex-col">
            <Suspense fallback={<StageFallback />}>
              <JobsHubStage />
            </Suspense>
          </main>
        );
      }
      if (social.dmSubView === 'network') {
        return (
          <main className="flex-1 min-h-0 overflow-hidden flex flex-col">
            <Suspense fallback={<StageFallback />}>
              <NetworkingHubStage />
            </Suspense>
          </main>
        );
      }
      if (social.dmSubView === 'random') {
        return (
          <main className="flex-1 min-h-0 overflow-hidden flex flex-col">
            <Suspense fallback={<StageFallback />}>
              <RandomMatchStage />
            </Suspense>
          </main>
        );
      }
      if (
        social.dmSubView === 'feed' ||
        social.dmSubView === 'statuses' ||
        social.dmSubView === 'friends'
      ) {
        return (
          <main className="flex-1 min-h-0 overflow-hidden flex flex-col">
            <Suspense fallback={<StageFallback />}>
              <CreatorFeedView />
            </Suspense>
          </main>
        );
      }
      if (activeDm) {
        const dmTitle =
          activeDm.kind === 'group'
            ? activeDm.name || 'Group Chat'
            : social.users[
                activeDm.participantIds.find((id) => id !== social.currentUserId) || ''
              ]?.displayName || 'Direct Message';
        return (
          <main className="flex-1 min-h-0 overflow-hidden flex flex-col">
            <Suspense fallback={<StageFallback />}>
              <ChatStage conversationId={activeDm.id} serverId={null} title={dmTitle} />
            </Suspense>
          </main>
        );
      }
    }

    // Official Learning & WikiGraph Space
    if (activeSpace === 'learning' && social) {
      return (
        <main className="flex-1 min-h-0 overflow-hidden flex flex-col">
          <Suspense fallback={<StageFallback />}>
            <OfficialLearningStage />
          </Suspense>
        </main>
      );
    }

    // Editorial Space Studio (Home / Discuss / Workspaces / Media / Rooms — No Permanent Right Member Column)
    if (activeSpace === 'server' && activeServer && social) {
      const activeSection = resolveActiveSpaceSection(
        social.activeServerView,
        social.activeSpaceSection,
        activeChannel
      );

      const renderSpaceBody = () => {
        if (activeSection === 'home') {
          return <ServerWebsiteStage server={activeServer} />;
        }

        if (activeSection === 'rooms') {
          if (activeChannel?.type === 'voice') {
            return (
              <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
                <div className="px-4 sm:px-6 py-2 border-b border-neutral-200/80 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#151518] flex items-center justify-between gap-2 shrink-0">
                  <button
                    type="button"
                    data-testid="back-to-all-rooms"
                    onClick={() =>
                      updateSocial(
                        (s) => ({
                          ...s,
                          activeSpaceSection: 'rooms',
                          activeChannelId: null,
                        }),
                        false
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-neutral-600 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF] hover:bg-neutral-200/70 dark:hover:bg-[#232329] transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>All Rooms</span>
                  </button>
                  <span className="text-xs font-medium text-neutral-500 dark:text-[#9A9AA6] truncate">
                    {activeChannel.name}
                  </span>
                </div>
                <div className="flex-1 min-h-0 overflow-hidden">
                  <VoiceHuddleStage channel={activeChannel} />
                </div>
              </div>
            );
          }

          return (
            <SpaceRoomsGrid
              server={activeServer}
              onJoinRoom={(ch) => enterServerChannel(activeServer.id, ch.id)}
            />
          );
        }

        if (!activeChannel) {
          const defaultType =
            activeSection === 'workspaces'
              ? 'workspace'
              : activeSection === 'media'
              ? 'media'
              : 'text';
          const defaultLabel =
            activeSection === 'workspaces'
              ? 'Workspace Page'
              : activeSection === 'media'
              ? 'Media Gallery'
              : 'Discussion Channel';
          return (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <p className="text-sm font-medium text-neutral-800 dark:text-[#ECECEF]">
                No {defaultLabel.toLowerCase()}s in {activeServer.name} yet
              </p>
              <p className="text-xs text-neutral-500 dark:text-[#9A9AA6] mt-1 max-w-xs">
                Create the first one to start collaborating in this section.
              </p>
              <button
                type="button"
                onClick={() =>
                  createChannel({
                    serverId: activeServer.id,
                    categoryId: activeServer.categories[0]?.id || 'cat_general',
                    name:
                      activeSection === 'workspaces'
                        ? 'Space Handbook'
                        : activeSection === 'media'
                        ? 'Showcase'
                        : 'general',
                    type: defaultType,
                  })
                }
                className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white shadow-xs hover:opacity-95"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New {defaultLabel}</span>
              </button>
            </div>
          );
        }

        if (activeChannel.type === 'text') {
          return (
            <ChatStage
              conversationId={activeChannel.id}
              serverId={activeServer.id}
              title={activeChannel.name}
              topic={activeChannel.topic}
            />
          );
        }
        if (activeChannel.type === 'democratic') {
          return <DemocraticChatStage server={activeServer} channel={activeChannel} />;
        }
        if (activeChannel.type === 'media') {
          return (
            <MediaGalleryStage
              channelId={activeChannel.id}
              channelName={activeChannel.name}
              topic={activeChannel.topic}
            />
          );
        }
        if (activeChannel.type === 'workspace') {
          const targetPage =
            activePage && activePage.spaceId === activeServer.id
              ? activePage
              : activeChannel.rootPageId
              ? state.pages[activeChannel.rootPageId]
              : null;
          if (!targetPage) {
            return (
              <div className="h-full flex items-center justify-center text-xs text-neutral-400">
                Workspace page not found.
              </div>
            );
          }
          return (
            <PageCanvas
              page={targetPage}
              onEditFormula={(prop, dbId) => setEditingFormula({ prop, dbId })}
            />
          );
        }
        return null;
      };

      return (
        <main className="flex-1 min-w-0 min-h-0 overflow-hidden flex flex-col">
          <Suspense fallback={<StageFallback />}>{renderSpaceBody()}</Suspense>
        </main>
      );
    }

    // Default: Private Folio OS Workspace (with optional Split-Screen View)
    if (!activePage) {
      return (
        <main className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <p className="text-sm text-neutral-500 dark:text-[#9A9AA6] mb-3">
            No active page selected.
          </p>
          <button
            type="button"
            onClick={() => createPage(null, { title: 'Untitled' })}
            className="px-4 py-2 rounded-lg text-sm font-medium text-white shadow-sm"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Create a page
          </button>
        </main>
      );
    }

    return (
      <main className="flex-1 flex min-h-0 overflow-hidden divide-x divide-neutral-200 dark:divide-[#27272E]">
        <PageCanvas
          page={activePage}
          onEditFormula={(prop, dbId) => setEditingFormula({ prop, dbId })}
        />
        {splitPage && (
          <PageCanvas
            page={splitPage}
            isSplitPane
            onCloseSplit={() => setSplitPageId(null)}
            onEditFormula={(prop, dbId) => setEditingFormula({ prop, dbId })}
          />
        )}
      </main>
    );
  };

  const showTopChrome = Boolean(social) && !social?.profileFullPage;
  const showChatsStories =
    showTopChrome &&
    activeSpace === 'dm' &&
    (social?.dmSubView === 'chat' || social?.dmSubView === 'friends');
  const showSectionTagBar =
    showTopChrome &&
    (activeSpace === 'learning' ||
      (activeSpace === 'dm' &&
        (social?.dmSubView === 'jobs' ||
          social?.dmSubView === 'network' ||
          social?.dmSubView === 'random')));

  return (
    <div className="flex h-[100dvh] w-screen overflow-hidden bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF]">
      {/* Full-Width Shell: Top BBM Profile Bar + Horizontal Navigation & Spaces Bar + Unified Section Tag/Filter Bar + Single Sidebar & Main Stage Beneath */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden pb-14 md:pb-0">
        {showTopChrome && (
          <>
            <ChatProfileStatusBar />
            <TopSpacesBar onOpenMobileAppModal={() => setMobileAppModalOpen(true)} />
            {showSectionTagBar && <SectionTagFilterBar />}
            {showChatsStories && <StoriesBar />}
          </>
        )}

        <div className="flex-1 flex min-w-0 min-h-0 overflow-hidden relative">
          {/* Context-Aware Resizable Sidebar (Slide-over drawer on mobile) */}
          <Sidebar />

          {/* Main Content Shell */}
          <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
            <TopBar />
            {renderMainStage()}
          </div>
        </div>
      </div>

      {/* Mobile Bottom Navigation Bar & All-Sections Sheet */}
      <MobileBottomNav onOpenMobileAppModal={() => setMobileAppModalOpen(true)} />

      {/* Mobile App Install & Android APK Center */}
      <MobileAppModal
        open={mobileAppModalOpen}
        onClose={() => setMobileAppModalOpen(false)}
        onNotify={showToast}
      />

      {/* Offline Connectivity Indicator */}
      <OfflineIndicator />

      {/* Formula editor for full-page DB item view */}
      {editingFormula && state.databases[editingFormula.dbId] && (
        <Suspense fallback={null}>
          <FormulaEditorModal
            db={state.databases[editingFormula.dbId]}
            prop={editingFormula.prop}
            onClose={() => setEditingFormula(null)}
          />
        </Suspense>
      )}

      {/* Dual-Mode Social Overlays (only loaded & mounted when open) */}
      <Suspense fallback={null}>
        {social?.activeProfileUserId && !social?.profileFullPage && <UserProfileModal />}
        {social?.activeServerProfileId && <ServerProfileModal />}
        {social?.serverSettingsServerId && <ServerSettingsModal />}
      </Suspense>

      {/* Core Folio OS Global Overlays (only loaded & mounted when open) */}
      <Suspense fallback={null}>
        {state.peekPageId && <ItemPeekModal />}
        {quickFindOpen && <QuickFindModal />}
        {settingsOpen && <SettingsConsole />}
        {helpOpen && <HelpDrawer />}
        {trashOpen && <TrashModal />}
        {exportOpen && <ExportImportModal />}
      </Suspense>

      {/* Button / Automation Confirmation Dialog */}
      {pendingConfirmation && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={dismissConfirmation}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label="Action confirmation"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl p-5"
          >
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
                  Confirm Action
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-[#9A9AA6]">
                  {pendingConfirmation.message}
                </p>
              </div>
            </div>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={dismissConfirmation}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#232329]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={pendingConfirmation.onConfirm}
                className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-white shadow-sm hover:opacity-95"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subtle Toast Banner */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-5 right-4 md:right-5 z-50 px-3.5 py-2 rounded-lg bg-neutral-900 dark:bg-[#1C1C20] text-white dark:text-[#ECECEF] text-xs font-medium shadow-xl border border-neutral-800 dark:border-[#27272E]"
        >
          {toast}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <WorkspaceProvider>
      <WorkspaceShell />
    </WorkspaceProvider>
  );
}
