import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  BarChart3,
  Calendar as CalendarIcon,
  Copy,
  FilePlus2,
  GanttChart,
  GitBranch,
  Kanban,
  LayoutGrid,
  List as ListIcon,
  MapPin,
  Plus,
  Rss,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Table2,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  Database,
  DatabaseProperty,
  PeekMode,
  ViewType,
} from '../../types/workspace';
import { useWorkspace } from '../../store/WorkspaceContext';
import { uid } from '../../utils/id';

type SettingsTab = 'properties' | 'automations' | 'views' | 'layout' | 'general';

const VIEW_TYPE_OPTIONS: { type: ViewType; label: string; icon: React.ReactNode }[] = [
  { type: 'table', label: 'Table', icon: <Table2 className="w-3.5 h-3.5" /> },
  { type: 'board', label: 'Board', icon: <Kanban className="w-3.5 h-3.5" /> },
  { type: 'timeline', label: 'Timeline', icon: <GanttChart className="w-3.5 h-3.5" /> },
  { type: 'calendar', label: 'Calendar', icon: <CalendarIcon className="w-3.5 h-3.5" /> },
  { type: 'list', label: 'List', icon: <ListIcon className="w-3.5 h-3.5" /> },
  { type: 'gallery', label: 'Gallery', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
  { type: 'chart', label: 'Chart', icon: <BarChart3 className="w-3.5 h-3.5" /> },
  { type: 'feed', label: 'Feed', icon: <Rss className="w-3.5 h-3.5" /> },
  { type: 'map', label: 'Map', icon: <MapPin className="w-3.5 h-3.5" /> },
];

const QUICK_ICONS = ['📊', '📋', '🗂️', '⚡', '🎯', '🚀', '📚', '🧠', '🧪', '🎨', '🏛️', '🗓️'];

const PEEK_OPTIONS: { id: PeekMode; label: string; desc: string }[] = [
  { id: 'side', label: 'Side Peek', desc: 'Slide items open on right edge' },
  { id: 'center', label: 'Center Peek', desc: 'Open in a focused center dialog' },
  { id: 'full', label: 'Full Page', desc: 'Navigate directly to item page' },
];

interface DatabaseSettingsModalProps {
  db: Database;
  activeViewId: string;
  sourcePageId?: string;
  sourceBlockId?: string;
  onClose: () => void;
  onSelectView: (viewId: string) => void;
  onOpenItem: (pageId: string) => void;
  onAddProperty: () => void;
  onEditProperty: (prop: DatabaseProperty) => void;
  onOpenFormula: (prop: DatabaseProperty) => void;
  onOpenAutomations?: () => void;
}

export const DatabaseSettingsModal: React.FC<DatabaseSettingsModalProps> = ({
  db,
  activeViewId,
  sourcePageId,
  sourceBlockId,
  onClose,
  onSelectView,
  onOpenItem,
  onAddProperty,
  onEditProperty,
  onOpenFormula,
  onOpenAutomations,
}) => {
  const {
    state,
    updateDatabase,
    duplicateDatabase,
    convertDatabaseToFullPage,
    deleteDatabase,
    addDatabaseProperty,
    deleteDatabaseProperty,
    reorderDatabaseProperties,
    addDatabaseView,
    updateDatabaseView,
    duplicateDatabaseView,
    deleteDatabaseView,
    reorderDatabaseViews,
    addDatabaseItem,
    saveDatabaseTemplate,
    deleteDatabaseTemplate,
    saveDatabaseAutomation,
    deleteDatabaseAutomation,
  } = useWorkspace();

  const [tab, setTab] = useState<SettingsTab>('properties');
  const [newTplName, setNewTplName] = useState('');

  const isInlineContext = Boolean(sourcePageId && sourceBlockId);
  const currentOpenMode: PeekMode = db.openPagesIn || state.settings.peekMode;
  const isShowingTitle = db.showTitle !== false;
  const subItemsEnabled = Boolean(db.enableSubItems);

  const handleToggleSubItems = () => {
    const nextEnabled = !subItemsEnabled;
    updateDatabase(db.id, (cur) => ({ ...cur, enableSubItems: nextEnabled }));
    if (nextEnabled) {
      const hasSelfRelation = db.properties.some(
        (p) => p.type === 'relation' && p.relation?.targetDatabaseId === db.id
      );
      if (!hasSelfRelation) {
        addDatabaseProperty(db.id, {
          name: 'Sub-items',
          type: 'relation',
          width: 170,
          relation: {
            targetDatabaseId: db.id,
            twoWay: true,
            limit: 'unlimited',
          },
        });
      }
    }
  };

  const tabs: { id: SettingsTab; label: string }[] = [
    { id: 'properties', label: `Properties (${db.properties.length})` },
    { id: 'automations', label: `Automations (${db.automations.length})` },
    { id: 'views', label: `Views (${db.views.length})` },
    { id: 'layout', label: 'Sub-items & Layout' },
    { id: 'general', label: 'General' },
  ];

  // Non-blocking Notion-style right-side slide-out drawer (360px wide, no backdrop overlay!)
  return (
    <aside
      role="complementary"
      aria-label="Database Settings Drawer"
      data-testid="database-settings-modal"
      className="fixed top-12 right-0 bottom-0 w-[360px] max-w-[92vw] z-40 flex flex-col bg-white dark:bg-[#151518] border-l border-neutral-200 dark:border-[#27272E] shadow-2xl overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2.5 px-4 py-3 border-b border-neutral-200 dark:border-[#27272E] bg-[#F7F7F5] dark:bg-[#18181C] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-neutral-200/70 dark:bg-[#232329] flex items-center justify-center text-sm shrink-0">
            {db.icon || '📊'}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Settings className="w-3.5 h-3.5 text-neutral-500 dark:text-[#9A9AA6] shrink-0" />
              <h2 className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                View &amp; Database Settings
              </h2>
            </div>
            <p className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] truncate">
              {db.name} · Live non-blocking panel
            </p>
          </div>
        </div>
        <button
          type="button"
          aria-label="Close database settings"
          onClick={onClose}
          className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-800 dark:hover:text-[#ECECEF] hover:bg-neutral-200/70 dark:hover:bg-[#232329] transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Compact Section Tabs */}
      <div className="flex items-center gap-1 px-3 py-2 border-b border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] overflow-x-auto shrink-0">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
              tab === t.id
                ? 'bg-neutral-900 dark:bg-[#ECECEF] text-white dark:text-[#111113]'
                : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        {/* PROPERTIES TAB */}
        {tab === 'properties' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF]">
                  Properties ({db.properties.length})
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-[#9A9AA6]">
                  All 22 Notion property types supported.
                </p>
              </div>
              <button
                type="button"
                data-testid="drawer-add-property-btn"
                onClick={onAddProperty}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--accent)] text-white font-medium hover:opacity-90 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Property</span>
              </button>
            </div>

            <div className="divide-y divide-neutral-200/70 dark:divide-[#27272E] rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/50 dark:bg-[#1C1C20] overflow-hidden">
              {db.properties.map((prop, idx) => (
                <div
                  key={prop.id}
                  className="flex items-center justify-between gap-1.5 px-2.5 py-2 hover:bg-neutral-100/70 dark:hover:bg-[#232329]/70 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-medium text-neutral-900 dark:text-[#ECECEF] truncate">
                        {prop.name}
                      </span>
                      {prop.type === 'formula' && (
                        <Sparkles className="w-3 h-3 text-[var(--accent)] shrink-0" />
                      )}
                    </div>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-neutral-400 dark:text-[#666672]">
                      {prop.type.replace(/_/g, ' ')}
                    </span>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      aria-label={`Move ${prop.name} up`}
                      disabled={idx === 0}
                      onClick={() => reorderDatabaseProperties(db.id, idx, idx - 1)}
                      className="p-1 rounded text-neutral-400 hover:text-neutral-800 dark:hover:text-[#ECECEF] disabled:opacity-30"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${prop.name} down`}
                      disabled={idx === db.properties.length - 1}
                      onClick={() => reorderDatabaseProperties(db.id, idx, idx + 1)}
                      className="p-1 rounded text-neutral-400 hover:text-neutral-800 dark:hover:text-[#ECECEF] disabled:opacity-30"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (prop.type === 'formula') onOpenFormula(prop);
                        else onEditProperty(prop);
                      }}
                      className="p-1 rounded text-neutral-500 hover:text-[var(--accent)] hover:bg-neutral-200/60 dark:hover:bg-[#232329]"
                      title={prop.type === 'formula' ? 'Edit Formula' : 'Configure Property'}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    </button>
                    {prop.type !== 'title' && (
                      <button
                        type="button"
                        aria-label={`Delete property ${prop.name}`}
                        onClick={() => deleteDatabaseProperty(db.id, prop.id)}
                        className="p-1 rounded text-neutral-400 hover:text-red-500 hover:bg-red-500/10"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* AUTOMATIONS TAB */}
        {tab === 'automations' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-neutral-900 dark:text-[#ECECEF] flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-amber-500" />
                  <span>Database Automations</span>
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-[#9A9AA6]">
                  Trigger actions when pages are added or properties change.
                </p>
              </div>
              {onOpenAutomations && (
                <button
                  type="button"
                  onClick={onOpenAutomations}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--accent)] text-white font-medium hover:opacity-90 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Rule</span>
                </button>
              )}
            </div>

            {db.automations.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-neutral-200 dark:border-[#27272E] text-center space-y-2">
                <p className="text-[11px] text-neutral-500 dark:text-[#9A9AA6]">
                  No automations configured on this database yet.
                </p>
                {onOpenAutomations && (
                  <button
                    type="button"
                    onClick={onOpenAutomations}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-800 dark:text-[#ECECEF] hover:border-[var(--accent)] font-medium"
                  >
                    <Zap className="w-3.5 h-3.5 text-amber-500" />
                    <span>Open Automation Builder</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {db.automations.map((auto) => (
                  <div
                    key={auto.id}
                    className="p-3 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/50 dark:bg-[#1C1C20] space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                        {auto.name}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <label className="inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            aria-label={`Toggle automation ${auto.name}`}
                            checked={auto.enabled}
                            onChange={(e) =>
                              saveDatabaseAutomation(db.id, {
                                ...auto,
                                enabled: e.target.checked,
                              })
                            }
                            className="accent-[var(--accent)]"
                          />
                        </label>
                        <button
                          type="button"
                          aria-label={`Delete automation ${auto.name}`}
                          onClick={() => deleteDatabaseAutomation(db.id, auto.id)}
                          className="p-1 rounded text-neutral-400 hover:text-red-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="text-[11px] text-neutral-500 dark:text-[#9A9AA6]">
                      Trigger: <span className="font-mono">{auto.trigger.type}</span> ·{' '}
                      {auto.actions.length} {auto.actions.length === 1 ? 'action' : 'actions'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* VIEWS TAB */}
        {tab === 'views' && (
          <div className="space-y-4">
            <div className="divide-y divide-neutral-200/70 dark:divide-[#27272E] rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/50 dark:bg-[#1C1C20] overflow-hidden">
              {db.views.map((view, idx) => {
                const isCurrent = view.id === activeViewId;
                return (
                  <div key={view.id} className="p-2.5 space-y-2">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        aria-label={`View name for ${view.name}`}
                        value={view.name}
                        onChange={(e) =>
                          updateDatabaseView(db.id, view.id, (v) => ({
                            ...v,
                            name: e.target.value,
                          }))
                        }
                        className="flex-1 min-w-0 px-2 py-1 rounded-md border border-transparent hover:border-neutral-200 dark:hover:border-[#27272E] focus:border-[var(--accent)] bg-transparent focus:bg-white dark:focus:bg-[#111113] font-medium text-neutral-900 dark:text-[#ECECEF] focus:outline-none"
                      />
                      <select
                        aria-label={`View layout for ${view.name}`}
                        value={view.type}
                        onChange={(e) =>
                          updateDatabaseView(db.id, view.id, (v) => ({
                            ...v,
                            type: e.target.value as ViewType,
                          }))
                        }
                        className="px-2 py-1 rounded-md border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] text-neutral-700 dark:text-[#ECECEF]"
                      >
                        {VIEW_TYPE_OPTIONS.map((vt) => (
                          <option key={vt.type} value={vt.type}>
                            {vt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => onSelectView(view.id)}
                        className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                          isCurrent
                            ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                            : 'text-neutral-500 hover:bg-neutral-200/70 dark:hover:bg-[#232329]'
                        }`}
                      >
                        {isCurrent ? 'Active View' : 'Switch to View'}
                      </button>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          aria-label={`Duplicate view ${view.name}`}
                          onClick={() => {
                            const newId = duplicateDatabaseView(db.id, view.id);
                            if (newId) onSelectView(newId);
                          }}
                          className="p-1 rounded text-neutral-400 hover:text-neutral-800 dark:hover:text-[#ECECEF]"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move view ${view.name} up`}
                          disabled={idx === 0}
                          onClick={() => reorderDatabaseViews(db.id, idx, idx - 1)}
                          className="p-1 rounded text-neutral-400 hover:text-neutral-800 dark:hover:text-[#ECECEF] disabled:opacity-30"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move view ${view.name} down`}
                          disabled={idx === db.views.length - 1}
                          onClick={() => reorderDatabaseViews(db.id, idx, idx + 1)}
                          className="p-1 rounded text-neutral-400 hover:text-neutral-800 dark:hover:text-[#ECECEF] disabled:opacity-30"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        {db.views.length > 1 && (
                          <button
                            type="button"
                            aria-label={`Delete view ${view.name}`}
                            onClick={() => {
                              const fallback = db.views.find((v) => v.id !== view.id);
                              if (fallback && isCurrent) onSelectView(fallback.id);
                              deleteDatabaseView(db.id, view.id);
                            }}
                            className="p-1 rounded text-neutral-400 hover:text-red-500"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400 mb-2">
                Add New View
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {VIEW_TYPE_OPTIONS.map((vt) => (
                  <button
                    key={vt.type}
                    type="button"
                    onClick={() => {
                      const newId = addDatabaseView(db.id, vt.type);
                      onSelectView(newId);
                    }}
                    className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] hover:border-[var(--accent)] text-neutral-700 dark:text-[#ECECEF] transition-colors"
                  >
                    {vt.icon}
                    <span className="truncate">{vt.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* SUB-ITEMS, LAYOUT & TEMPLATES TAB */}
        {tab === 'layout' && (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                Sub-items &amp; Display
              </div>

              <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/50 dark:bg-[#1C1C20] cursor-pointer">
                <div>
                  <div className="font-medium text-neutral-900 dark:text-[#ECECEF] flex items-center gap-1.5">
                    <GitBranch className="w-3.5 h-3.5 text-[var(--accent)]" />
                    <span>Enable Sub-items / Subpages</span>
                  </div>
                  <div className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] mt-0.5">
                    Nest parent &amp; child rows via self-relation.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={subItemsEnabled}
                  onChange={handleToggleSubItems}
                  className="w-4 h-4 accent-[var(--accent)]"
                />
              </label>

              <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/50 dark:bg-[#1C1C20] cursor-pointer">
                <div>
                  <div className="font-medium text-neutral-900 dark:text-[#ECECEF]">
                    Show database title
                  </div>
                  <div className="text-[11px] text-neutral-500 dark:text-[#9A9AA6]">
                    Display icon and title above toolbar.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={isShowingTitle}
                  onChange={(e) =>
                    updateDatabase(db.id, (cur) => ({
                      ...cur,
                      showTitle: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 accent-[var(--accent)]"
                />
              </label>
            </div>

            <div className="space-y-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                Open Pages In
              </div>
              <div className="space-y-1.5">
                {PEEK_OPTIONS.map((opt) => {
                  const active = currentOpenMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        updateDatabase(db.id, (cur) => ({ ...cur, openPagesIn: opt.id }))
                      }
                      className={`w-full p-2.5 rounded-xl border text-left transition-colors ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-neutral-200 dark:border-[#27272E] bg-neutral-50/50 dark:bg-[#1C1C20] hover:border-neutral-300 dark:hover:border-[#3A3A44]'
                      }`}
                    >
                      <div className="font-semibold text-neutral-900 dark:text-[#ECECEF]">
                        {opt.label}
                      </div>
                      <div className="text-[11px] text-neutral-500 dark:text-[#9A9AA6]">
                        {opt.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Templates */}
            <div className="space-y-2 pt-2 border-t border-neutral-200 dark:border-[#27272E]">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                Templates ({db.templates.length})
              </div>
              {db.templates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50/50 dark:bg-[#1C1C20]"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span>{tpl.icon}</span>
                    <span className="font-medium text-neutral-900 dark:text-[#ECECEF] truncate">
                      {tpl.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const itemId = addDatabaseItem(db.id, {}, tpl.id);
                        onOpenItem(itemId);
                      }}
                      className="px-2 py-0.5 rounded bg-neutral-900 dark:bg-[#232329] text-white dark:text-[#ECECEF]"
                    >
                      Use
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete template ${tpl.name}`}
                      onClick={() => deleteDatabaseTemplate(db.id, tpl.id)}
                      className="p-1 rounded text-neutral-400 hover:text-red-500"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newTplName}
                  onChange={(e) => setNewTplName(e.target.value)}
                  placeholder="New template title..."
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#111113] text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:border-[var(--accent)]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newTplName.trim()) return;
                    saveDatabaseTemplate(db.id, {
                      name: newTplName.trim(),
                      icon: db.icon || '📄',
                      propertyValues: {},
                      blocks: [
                        {
                          id: uid('blk'),
                          type: 'heading_3',
                          parentId: null,
                          content: 'Overview & Checklist',
                          properties: {},
                          children: [],
                        },
                      ],
                    });
                    setNewTplName('');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--accent)] text-white font-medium hover:opacity-90 shrink-0"
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* GENERAL & ACTIONS TAB */}
        {tab === 'general' && (
          <div className="space-y-4">
            <div>
              <label
                htmlFor="db-settings-name"
                className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-400 mb-1"
              >
                Database Name
              </label>
              <input
                id="db-settings-name"
                type="text"
                value={db.name}
                onChange={(e) =>
                  updateDatabase(db.id, (cur) => ({ ...cur, name: e.target.value }))
                }
                className="w-full px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#111113] text-sm font-medium text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div>
              <label
                htmlFor="db-settings-icon"
                className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-400 mb-1"
              >
                Icon
              </label>
              <div className="flex items-center gap-1.5 flex-wrap">
                <input
                  id="db-settings-icon"
                  type="text"
                  value={db.icon}
                  onChange={(e) =>
                    updateDatabase(db.id, (cur) => ({ ...cur, icon: e.target.value }))
                  }
                  className="w-11 text-center px-1.5 py-1 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#111113] text-sm"
                />
                {QUICK_ICONS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => updateDatabase(db.id, (cur) => ({ ...cur, icon: em }))}
                    className={`w-6 h-6 rounded flex items-center justify-center text-xs ${
                      db.icon === em
                        ? 'bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]'
                        : 'hover:bg-neutral-100 dark:hover:bg-[#232329]'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="db-settings-desc"
                className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-400 mb-1"
              >
                Description
              </label>
              <textarea
                id="db-settings-desc"
                rows={3}
                value={db.description || ''}
                onChange={(e) =>
                  updateDatabase(db.id, (cur) => ({ ...cur, description: e.target.value }))
                }
                placeholder="Describe this database..."
                className="w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#111113] text-xs text-neutral-800 dark:text-[#ECECEF] focus:outline-none focus:border-[var(--accent)] resize-none"
              />
            </div>

            <div className="pt-3 border-t border-neutral-200 dark:border-[#27272E] space-y-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                Database Actions
              </div>
              <button
                type="button"
                onClick={() => {
                  duplicateDatabase(db.id, { sourcePageId, sourceBlockId });
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50/50 dark:bg-[#1C1C20] hover:border-[var(--accent)] text-neutral-800 dark:text-[#ECECEF] font-medium"
              >
                <span>Duplicate Database</span>
                <Copy className="w-3.5 h-3.5 text-neutral-400" />
              </button>

              {(isInlineContext ||
                !Object.values(state.pages).some(
                  (p) => !p.isTrashed && p.fullPageDatabaseId === db.id
                )) && (
                <button
                  type="button"
                  onClick={() => {
                    convertDatabaseToFullPage(db.id, { sourcePageId, sourceBlockId });
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-neutral-50/50 dark:bg-[#1C1C20] hover:border-[var(--accent)] text-neutral-800 dark:text-[#ECECEF] font-medium"
                >
                  <span>Convert to Full Page</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-neutral-400" />
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  deleteDatabase(db.id, { sourcePageId, sourceBlockId });
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50/40 dark:bg-red-950/20 text-red-600 dark:text-red-400 hover:bg-red-100/60 dark:hover:bg-red-950/40 font-medium"
              >
                <span>{isInlineContext ? 'Delete Inline Database' : 'Move Database to Trash'}</span>
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
