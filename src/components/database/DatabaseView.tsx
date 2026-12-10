import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  BarChart3,
  Calendar as CalendarIcon,
  ChevronDown,
  Eye,
  FilePlus2,
  Filter,
  GanttChart,
  Kanban,
  Layers,
  LayoutGrid,
  List as ListIcon,
  MapPin,
  Plus,
  Rss,
  Search,
  Settings,
  Table2,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  DatabaseProperty,
  FilterGroup,
  FilterOperator,
  FilterRule,
  ViewType,
} from '../../types/workspace';
import { useWorkspace } from '../../store/WorkspaceContext';
import { queryDatabaseItems } from '../../engine/query';
import { InfoTooltip } from '../Tooltip';
import { uid } from '../../utils/id';
import { TableView } from './TableView';
import { BoardView } from './BoardView';
import { CalendarView } from './CalendarView';
import {
  ChartView,
  FeedView,
  GalleryView,
  ListView,
  MapDashboardView,
  TimelineView,
} from './SecondaryViews';
import { PropertyConfigModal } from './PropertyConfigModal';
import { FormulaEditorModal } from './FormulaEditorModal';
import { AutomationModal } from './AutomationModal';
import { DatabaseSettingsModal } from './DatabaseSettingsModal';

const VIEW_TYPES: { type: ViewType; label: string; icon: React.ReactNode }[] = [
  { type: 'table', label: 'Table', icon: <Table2 className="w-3.5 h-3.5" /> },
  { type: 'board', label: 'Board', icon: <Kanban className="w-3.5 h-3.5" /> },
  { type: 'timeline', label: 'Timeline', icon: <GanttChart className="w-3.5 h-3.5" /> },
  { type: 'calendar', label: 'Calendar', icon: <CalendarIcon className="w-3.5 h-3.5" /> },
  { type: 'list', label: 'List', icon: <ListIcon className="w-3.5 h-3.5" /> },
  { type: 'gallery', label: 'Gallery', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
  { type: 'chart', label: 'Chart', icon: <BarChart3 className="w-3.5 h-3.5" /> },
  { type: 'feed', label: 'Feed', icon: <Rss className="w-3.5 h-3.5" /> },
  { type: 'map', label: 'Map / Dashboard', icon: <MapPin className="w-3.5 h-3.5" /> },
];

const OPERATORS: { id: FilterOperator; label: string }[] = [
  { id: 'contains', label: 'Contains' },
  { id: 'not_contains', label: 'Does not contain' },
  { id: 'equals', label: 'Is' },
  { id: 'not_equals', label: 'Is not' },
  { id: 'is_empty', label: 'Is empty' },
  { id: 'is_not_empty', label: 'Is not empty' },
  { id: 'gt', label: '>' },
  { id: 'gte', label: '>=' },
  { id: 'lt', label: '<' },
  { id: 'lte', label: '<=' },
  { id: 'is_checked', label: 'Is checked' },
  { id: 'is_unchecked', label: 'Is unchecked' },
  { id: 'before', label: 'Before date' },
  { id: 'after', label: 'After date' },
];

interface DatabaseViewProps {
  databaseId: string;
  initialViewId?: string;
  isLinked?: boolean;
  sourcePageId?: string;
  sourceBlockId?: string;
}

export const DatabaseView: React.FC<DatabaseViewProps> = ({
  databaseId,
  initialViewId,
  isLinked = false,
  sourcePageId,
  sourceBlockId,
}) => {
  const {
    state,
    openPeekPage,
    addDatabaseView,
    updateDatabaseView,
    deleteDatabaseView,
    addDatabaseItem,
    saveDatabaseTemplate,
    deleteDatabaseTemplate,
  } = useWorkspace();

  const db = state.databases[databaseId];
  const [activeViewId, setActiveViewId] = useState(
    initialViewId || db?.views[0]?.id || ''
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);

  const [openMenu, setOpenMenu] = useState<
    'none' | 'add_view' | 'filter' | 'sort' | 'group' | 'properties' | 'templates'
  >('none');
  const [propModal, setPropModal] = useState<{ open: boolean; prop?: DatabaseProperty }>({
    open: false,
  });
  const [formulaProp, setFormulaProp] = useState<DatabaseProperty | null>(null);
  const [automationOpen, setAutomationOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newTplName, setNewTplName] = useState('');

  if (!db) {
    return (
      <div className="p-4 rounded-lg border border-dashed border-neutral-300 dark:border-[#27272E] text-xs text-neutral-400">
        Database not found.
      </div>
    );
  }

  const activeView = db.views.find((v) => v.id === activeViewId) || db.views[0];
  const items = useMemo(
    () => (activeView ? queryDatabaseItems(db, activeView, state, searchQuery) : []),
    [db, activeView, state, searchQuery]
  );

  if (!activeView) return null;

  const filterCount =
    activeView.filters.rules.length +
    activeView.filters.groups.reduce((s, g) => s + g.rules.length, 0);

  const updateFilters = (next: FilterGroup) => {
    updateDatabaseView(db.id, activeView.id, (v) => ({ ...v, filters: next }));
  };

  const addFilterRule = (targetGroupIndex?: number) => {
    const firstProp = db.properties[0];
    const newRule: FilterRule = {
      id: uid('fr'),
      propertyId: firstProp.id,
      operator: firstProp.type === 'checkbox' ? 'is_checked' : 'contains',
      value: '',
    };
    if (targetGroupIndex === undefined) {
      updateFilters({
        ...activeView.filters,
        rules: [...activeView.filters.rules, newRule],
      });
    } else {
      updateFilters({
        ...activeView.filters,
        groups: activeView.filters.groups.map((g, i) =>
          i === targetGroupIndex ? { ...g, rules: [...g.rules, newRule] } : g
        ),
      });
    }
  };

  const addCompoundGroup = () => {
    const firstProp = db.properties[0];
    const newGroup: FilterGroup = {
      id: uid('fg'),
      combinator: activeView.filters.combinator === 'AND' ? 'OR' : 'AND',
      rules: [
        {
          id: uid('fr'),
          propertyId: firstProp.id,
          operator: 'contains',
          value: '',
        },
      ],
      groups: [],
    };
    updateFilters({
      ...activeView.filters,
      groups: [...activeView.filters.groups, newGroup],
    });
  };

  const handleOpenItem = (pageId: string) => {
    openPeekPage(pageId, db.id, activeView.id);
  };

  return (
    <div className="my-3 space-y-2.5 overflow-visible">
      {/* Database Title Row (toggleable via Database Settings) */}
      {db.showTitle !== false && (
        <div className="space-y-0.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-base leading-none">{db.icon}</span>
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                {db.name}
              </h3>
              {isLinked && (
                <span className="text-xs text-neutral-400 whitespace-nowrap">· Linked View</span>
              )}
              <span className="text-xs font-mono tabular-nums text-neutral-400">
                · {items.length} {items.length === 1 ? 'item' : 'items'}
              </span>
            </div>
          </div>
          {db.description && (
            <p className="text-xs text-neutral-500 dark:text-[#9A9AA6] pl-6 truncate">
              {db.description}
            </p>
          )}
        </div>
      )}

      {/* View Tabs & Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-neutral-200 dark:border-[#27272E]">
        {/* View Switcher Tabs */}
        <div className="flex items-center gap-1 flex-wrap">
          {db.views.map((v) => {
            const meta = VIEW_TYPES.find((vt) => vt.type === v.type);
            const active = v.id === activeView.id;
            return (
              <div key={v.id} className="relative group/vtab flex items-center">
                <button
                  type="button"
                  onClick={() => setActiveViewId(v.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-neutral-100 dark:bg-[#232329] text-neutral-900 dark:text-white font-medium'
                      : 'text-neutral-500 dark:text-[#9A9AA6] hover:bg-neutral-100/60 dark:hover:bg-[#232329]/50 hover:text-neutral-800 dark:hover:text-neutral-200'
                  }`}
                >
                  {meta?.icon}
                  <span>{v.name}</span>
                </button>
                {db.views.length > 1 && active && (
                  <button
                    type="button"
                    aria-label={`Delete view ${v.name}`}
                    onClick={() => {
                      const nextView = db.views.find((x) => x.id !== v.id);
                      if (nextView) setActiveViewId(nextView.id);
                      deleteDatabaseView(db.id, v.id);
                    }}
                    className="ml-0.5 p-0.5 rounded text-neutral-400 hover:text-red-500 opacity-0 group-hover/vtab:opacity-100"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}

          {/* Add View Picker */}
          <div className="relative">
            <button
              type="button"
              aria-label="Add database view"
              onClick={() => setOpenMenu((m) => (m === 'add_view' ? 'none' : 'add_view'))}
              className="flex items-center gap-1 px-2 py-1.5 rounded-md text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#232329] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>View</span>
            </button>
            {openMenu === 'add_view' && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setOpenMenu('none')} />
                <div className="absolute left-0 top-full mt-1 z-50 w-44 rounded-lg bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-xl p-1 space-y-0.5">
                  {VIEW_TYPES.map((vt) => (
                    <button
                      key={vt.type}
                      type="button"
                      onClick={() => {
                        const newId = addDatabaseView(db.id, vt.type);
                        setActiveViewId(newId);
                        setOpenMenu('none');
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs rounded hover:bg-neutral-100 dark:hover:bg-[#232329] text-neutral-700 dark:text-[#ECECEF]"
                    >
                      {vt.icon}
                      <span>{vt.label}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Right Controls: Filter, Sort, Group, Properties, Automations, Search, + New */}
        <div className="flex items-center gap-1 flex-wrap relative">
          {/* Filter */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'filter' ? 'none' : 'filter'))}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs transition-colors whitespace-nowrap ${
                filterCount > 0 || openMenu === 'filter'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                  : 'text-neutral-500 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Filter{filterCount > 0 ? ` (${filterCount})` : ''}</span>
            </button>

            {openMenu === 'filter' && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setOpenMenu('none')} />
                <div className="absolute right-0 top-full mt-1.5 z-50 w-[440px] max-w-[92vw] rounded-xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl p-3.5 space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-neutral-800 dark:text-[#ECECEF] flex items-center">
                      Filters
                      <InfoTooltip text="Combine simple rules or nested AND/OR compound filter groups to slice your database live." />
                    </span>
                    <div className="flex items-center gap-2">
                      <select
                        value={activeView.filters.combinator}
                        onChange={(e) =>
                          updateFilters({
                            ...activeView.filters,
                            combinator: e.target.value as 'AND' | 'OR',
                          })
                        }
                        className="px-2 py-0.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] font-medium"
                      >
                        <option value="AND">Match ALL (AND)</option>
                        <option value="OR">Match ANY (OR)</option>
                      </select>
                      {filterCount > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            updateFilters({
                              id: activeView.filters.id,
                              combinator: 'AND',
                              rules: [],
                              groups: [],
                            })
                          }
                          className="text-red-500 hover:underline"
                        >
                          Clear all
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Root rules */}
                  <div className="space-y-1.5">
                    {activeView.filters.rules.map((rule, rIdx) => (
                      <div key={rule.id} className="flex items-center gap-1.5">
                        <select
                          value={rule.propertyId}
                          onChange={(e) =>
                            updateFilters({
                              ...activeView.filters,
                              rules: activeView.filters.rules.map((r, i) =>
                                i === rIdx ? { ...r, propertyId: e.target.value } : r
                              ),
                            })
                          }
                          className="w-28 px-1.5 py-1 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20]"
                        >
                          {db.properties.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                        <select
                          value={rule.operator}
                          onChange={(e) =>
                            updateFilters({
                              ...activeView.filters,
                              rules: activeView.filters.rules.map((r, i) =>
                                i === rIdx
                                  ? { ...r, operator: e.target.value as FilterOperator }
                                  : r
                              ),
                            })
                          }
                          className="w-28 px-1.5 py-1 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20]"
                        >
                          {OPERATORS.map((op) => (
                            <option key={op.id} value={op.id}>
                              {op.label}
                            </option>
                          ))}
                        </select>
                        {!['is_empty', 'is_not_empty', 'is_checked', 'is_unchecked'].includes(
                          rule.operator
                        ) && (
                          <input
                            type="text"
                            value={String(rule.value ?? '')}
                            onChange={(e) =>
                              updateFilters({
                                ...activeView.filters,
                                rules: activeView.filters.rules.map((r, i) =>
                                  i === rIdx ? { ...r, value: e.target.value } : r
                                ),
                              })
                            }
                            placeholder="Value..."
                            className="flex-1 min-w-0 px-2 py-1 rounded border border-neutral-200 dark:border-[#27272E] bg-transparent"
                          />
                        )}
                        <button
                          type="button"
                          aria-label="Remove filter rule"
                          onClick={() =>
                            updateFilters({
                              ...activeView.filters,
                              rules: activeView.filters.rules.filter((_, i) => i !== rIdx),
                            })
                          }
                          className="p-1 text-neutral-400 hover:text-red-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Compound Nested Groups */}
                  {activeView.filters.groups.map((grp, gIdx) => (
                    <div
                      key={grp.id}
                      className="p-2.5 rounded-lg bg-neutral-50 dark:bg-[#1C1C20]/70 border border-neutral-200 dark:border-[#27272E] space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <select
                          value={grp.combinator}
                          onChange={(e) =>
                            updateFilters({
                              ...activeView.filters,
                              groups: activeView.filters.groups.map((g, i) =>
                                i === gIdx
                                  ? { ...g, combinator: e.target.value as 'AND' | 'OR' }
                                  : g
                              ),
                            })
                          }
                          className="px-1.5 py-0.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] font-medium"
                        >
                          <option value="AND">Nested Group: AND</option>
                          <option value="OR">Nested Group: OR</option>
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            updateFilters({
                              ...activeView.filters,
                              groups: activeView.filters.groups.filter((_, i) => i !== gIdx),
                            })
                          }
                          className="text-neutral-400 hover:text-red-500"
                        >
                          Remove group
                        </button>
                      </div>
                      {grp.rules.map((rule, rIdx) => (
                        <div key={rule.id} className="flex items-center gap-1.5">
                          <select
                            value={rule.propertyId}
                            onChange={(e) =>
                              updateFilters({
                                ...activeView.filters,
                                groups: activeView.filters.groups.map((g, gi) =>
                                  gi === gIdx
                                    ? {
                                        ...g,
                                        rules: g.rules.map((r, ri) =>
                                          ri === rIdx ? { ...r, propertyId: e.target.value } : r
                                        ),
                                      }
                                    : g
                                ),
                              })
                            }
                            className="w-24 px-1.5 py-1 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20]"
                          >
                            {db.properties.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                          <select
                            value={rule.operator}
                            onChange={(e) =>
                              updateFilters({
                                ...activeView.filters,
                                groups: activeView.filters.groups.map((g, gi) =>
                                  gi === gIdx
                                    ? {
                                        ...g,
                                        rules: g.rules.map((r, ri) =>
                                          ri === rIdx
                                            ? { ...r, operator: e.target.value as FilterOperator }
                                            : r
                                        ),
                                      }
                                    : g
                                ),
                              })
                            }
                            className="w-24 px-1.5 py-1 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20]"
                          >
                            {OPERATORS.map((op) => (
                              <option key={op.id} value={op.id}>
                                {op.label}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={String(rule.value ?? '')}
                            onChange={(e) =>
                              updateFilters({
                                ...activeView.filters,
                                groups: activeView.filters.groups.map((g, gi) =>
                                  gi === gIdx
                                    ? {
                                        ...g,
                                        rules: g.rules.map((r, ri) =>
                                          ri === rIdx ? { ...r, value: e.target.value } : r
                                        ),
                                      }
                                    : g
                                ),
                              })
                            }
                            placeholder="Value..."
                            className="flex-1 min-w-0 px-2 py-1 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20]"
                          />
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => addFilterRule(gIdx)}
                        className="text-[var(--accent)] hover:underline"
                      >
                        + Add rule to group
                      </button>
                    </div>
                  ))}

                  <div className="flex items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => addFilterRule()}
                      className="text-[var(--accent)] hover:underline font-medium"
                    >
                      + Add filter rule
                    </button>
                    <button
                      type="button"
                      onClick={addCompoundGroup}
                      className="text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100"
                    >
                      + Add AND/OR group
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Sort */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'sort' ? 'none' : 'sort'))}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs transition-colors whitespace-nowrap ${
                activeView.sorts.length > 0 || openMenu === 'sort'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                  : 'text-neutral-500 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]'
              }`}
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>Sort{activeView.sorts.length > 0 ? ` (${activeView.sorts.length})` : ''}</span>
            </button>

            {openMenu === 'sort' && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setOpenMenu('none')} />
                <div className="absolute right-0 top-full mt-1.5 z-50 w-72 rounded-xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl p-3 space-y-2.5 text-xs">
                  <div className="font-semibold text-neutral-800 dark:text-[#ECECEF]">
                    Multi-Level Sort
                  </div>
                  {activeView.sorts.map((s, idx) => (
                    <div key={s.id} className="flex items-center gap-1.5">
                      <select
                        value={s.propertyId}
                        onChange={(e) =>
                          updateDatabaseView(db.id, activeView.id, (v) => ({
                            ...v,
                            sorts: v.sorts.map((sr, i) =>
                              i === idx ? { ...sr, propertyId: e.target.value } : sr
                            ),
                          }))
                        }
                        className="flex-1 px-2 py-1 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20]"
                      >
                        {db.properties.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={s.direction}
                        onChange={(e) =>
                          updateDatabaseView(db.id, activeView.id, (v) => ({
                            ...v,
                            sorts: v.sorts.map((sr, i) =>
                              i === idx
                                ? { ...sr, direction: e.target.value as 'asc' | 'desc' }
                                : sr
                            ),
                          }))
                        }
                        className="px-2 py-1 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20]"
                      >
                        <option value="asc">Asc</option>
                        <option value="desc">Desc</option>
                      </select>
                      <button
                        type="button"
                        aria-label="Remove sort"
                        onClick={() =>
                          updateDatabaseView(db.id, activeView.id, (v) => ({
                            ...v,
                            sorts: v.sorts.filter((_, i) => i !== idx),
                          }))
                        }
                        className="p-1 text-neutral-400 hover:text-red-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      updateDatabaseView(db.id, activeView.id, (v) => ({
                        ...v,
                        sorts: [
                          ...v.sorts,
                          { id: uid('srt'), propertyId: db.properties[0].id, direction: 'asc' },
                        ],
                      }))
                    }
                    className="text-[var(--accent)] hover:underline font-medium"
                  >
                    + Add sort rule
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Group */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'group' ? 'none' : 'group'))}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs transition-colors whitespace-nowrap ${
                activeView.groupByPropertyId || openMenu === 'group'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                  : 'text-neutral-500 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Group</span>
            </button>
            {openMenu === 'group' && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setOpenMenu('none')} />
                <div className="absolute right-0 top-full mt-1.5 z-50 w-64 rounded-xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl p-3 space-y-2.5 text-xs">
                  <div>
                    <label className="block font-medium text-neutral-600 dark:text-neutral-300 mb-1">
                      Group By
                    </label>
                    <select
                      value={activeView.groupByPropertyId || ''}
                      onChange={(e) =>
                        updateDatabaseView(db.id, activeView.id, (v) => ({
                          ...v,
                          groupByPropertyId: e.target.value || undefined,
                        }))
                      }
                      className="w-full px-2 py-1.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20]"
                    >
                      <option value="">None</option>
                      {db.properties.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  {activeView.type === 'board' && (
                    <div>
                      <label className="block font-medium text-neutral-600 dark:text-neutral-300 mb-1">
                        Sub-Group (Swimlanes)
                      </label>
                      <select
                        value={activeView.subGroupByPropertyId || ''}
                        onChange={(e) =>
                          updateDatabaseView(db.id, activeView.id, (v) => ({
                            ...v,
                            subGroupByPropertyId: e.target.value || undefined,
                          }))
                        }
                        className="w-full px-2 py-1.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20]"
                      >
                        <option value="">None</option>
                        {db.properties.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <label className="flex items-center justify-between pt-1 cursor-pointer">
                    <span className="text-neutral-600 dark:text-neutral-300">Hide empty groups</span>
                    <input
                      type="checkbox"
                      checked={Boolean(activeView.hideEmptyGroups)}
                      onChange={(e) =>
                        updateDatabaseView(db.id, activeView.id, (v) => ({
                          ...v,
                          hideEmptyGroups: e.target.checked,
                        }))
                      }
                      className="accent-[var(--accent)]"
                    />
                  </label>
                </div>
              </>
            )}
          </div>

          {/* Properties Visibility & Schema */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'properties' ? 'none' : 'properties'))}
              className="flex items-center gap-1 px-2 py-1 rounded-md text-xs text-neutral-500 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329] whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Properties</span>
            </button>
            {openMenu === 'properties' && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setOpenMenu('none')} />
                <div className="absolute right-0 top-full mt-1.5 z-50 w-64 rounded-xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-neutral-800 dark:text-[#ECECEF]">
                      Visible Properties
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu('none');
                        setPropModal({ open: true });
                      }}
                      className="text-[var(--accent)] hover:underline font-medium"
                    >
                      + New
                    </button>
                  </div>
                  <div className="max-h-56 overflow-y-auto space-y-1">
                    {db.properties.map((prop) => {
                      const shown =
                        prop.type === 'title' || activeView.visiblePropertyIds.includes(prop.id);
                      return (
                        <div
                          key={prop.id}
                          className="flex items-center justify-between py-1 px-1.5 rounded hover:bg-neutral-50 dark:hover:bg-[#232329]"
                        >
                          <label className="flex items-center gap-2 cursor-pointer min-w-0 flex-1">
                            <input
                              type="checkbox"
                              disabled={prop.type === 'title'}
                              checked={shown}
                              onChange={(e) => {
                                updateDatabaseView(db.id, activeView.id, (v) => ({
                                  ...v,
                                  visiblePropertyIds: e.target.checked
                                    ? Array.from(new Set([...v.visiblePropertyIds, prop.id]))
                                    : v.visiblePropertyIds.filter((id) => id !== prop.id),
                                }));
                              }}
                              className="accent-[var(--accent)]"
                            />
                            <span className="truncate text-neutral-700 dark:text-[#ECECEF]">
                              {prop.name}
                            </span>
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenu('none');
                              if (prop.type === 'formula') setFormulaProp(prop);
                              else setPropModal({ open: true, prop });
                            }}
                            className="text-[11px] text-neutral-400 hover:text-[var(--accent)] ml-2"
                          >
                            Edit
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Automations ⚡ */}
          {state.settings.modules.automations && (
            <button
              type="button"
              aria-label={`Automations for ${db.name}`}
              title="Database Automations"
              onClick={() => setAutomationOpen(true)}
              className="flex items-center gap-1 px-2 py-1 rounded-md text-xs text-neutral-500 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329] whitespace-nowrap"
            >
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              {db.automations.length > 0 && (
                <span className="font-mono tabular-nums">{db.automations.length}</span>
              )}
            </button>
          )}

          {/* Database Settings ⚙️ */}
          <button
            type="button"
            data-testid="database-settings-btn"
            aria-label={`Database settings for ${db.name}`}
            title="Database Settings"
            onClick={() => {
              setOpenMenu('none');
              setSettingsOpen(true);
            }}
            className={`p-1.5 rounded-md transition-colors ${
              settingsOpen
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'text-neutral-500 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329] hover:text-neutral-900 dark:hover:text-[#ECECEF]'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
          </button>

          {/* Inline Search */}
          {showSearch ? (
            <input
              autoFocus
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onBlur={() => {
                if (!searchQuery) setShowSearch(false);
              }}
              placeholder="Search items..."
              className="w-32 px-2 py-1 text-xs rounded-md border border-neutral-300 dark:border-[#27272E] bg-transparent text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:border-[var(--accent)]"
            />
          ) : (
            <button
              type="button"
              aria-label="Search database"
              onClick={() => setShowSearch(true)}
              className="p-1.5 rounded-md text-neutral-500 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]"
            >
              <Search className="w-3.5 h-3.5" />
            </button>
          )}

          {/* + New Item + Templates Dropdown */}
          <div className="relative inline-flex items-center rounded-md overflow-hidden bg-[var(--accent)] text-white">
            <button
              type="button"
              onClick={() => {
                const id = addDatabaseItem(db.id);
                handleOpenItem(id);
              }}
              className="px-2.5 py-1 text-xs font-medium hover:opacity-90 whitespace-nowrap"
            >
              New
            </button>
            <button
              type="button"
              aria-label="Database templates"
              onClick={() => setOpenMenu((m) => (m === 'templates' ? 'none' : 'templates'))}
              className="px-1.5 py-1 border-l border-white/25 hover:opacity-90"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {openMenu === 'templates' && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setOpenMenu('none')} />
                <div className="absolute right-0 top-full mt-1.5 z-50 w-64 rounded-xl bg-white dark:bg-[#1C1C20] text-neutral-900 dark:text-[#ECECEF] border border-neutral-200 dark:border-[#27272E] shadow-2xl p-3 space-y-2 text-xs">
                  <div className="font-semibold">Database Templates</div>
                  {db.templates.length === 0 ? (
                    <div className="text-neutral-400 py-1">No templates yet</div>
                  ) : (
                    <div className="space-y-1">
                      {db.templates.map((tpl) => (
                        <div key={tpl.id} className="flex items-center justify-between gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              const id = addDatabaseItem(db.id, {}, tpl.id);
                              setOpenMenu('none');
                              handleOpenItem(id);
                            }}
                            className="flex-1 flex items-center gap-1.5 px-2 py-1.5 rounded hover:bg-neutral-100 dark:hover:bg-[#232329] text-left truncate"
                          >
                            <span>{tpl.icon}</span>
                            <span className="truncate">{tpl.name}</span>
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete template ${tpl.name}`}
                            onClick={() => deleteDatabaseTemplate(db.id, tpl.id)}
                            className="p-1 text-neutral-400 hover:text-red-500"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="pt-2 border-t border-neutral-200 dark:border-[#27272E] flex items-center gap-1.5">
                    <input
                      type="text"
                      value={newTplName}
                      onChange={(e) => setNewTplName(e.target.value)}
                      placeholder="New template name..."
                      className="flex-1 min-w-0 px-2 py-1 rounded border border-neutral-200 dark:border-[#27272E] bg-transparent"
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
                              content: 'Notes & Checklist',
                              properties: {},
                              children: [],
                            },
                            {
                              id: uid('blk'),
                              type: 'todo',
                              parentId: null,
                              content: 'First milestone',
                              properties: { checked: false },
                              children: [],
                            },
                          ],
                        });
                        setNewTplName('');
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[var(--accent)] text-white"
                    >
                      <FilePlus2 className="w-3 h-3" /> Add
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Active View Body */}
      {activeView.type === 'table' && (
        <TableView
          db={db}
          view={activeView}
          items={items}
          onOpenItem={handleOpenItem}
          onEditProperty={(p) => setPropModal({ open: true, prop: p })}
          onAddProperty={() => setPropModal({ open: true })}
          onOpenFormula={(p) => setFormulaProp(p)}
        />
      )}
      {activeView.type === 'board' && (
        <BoardView
          db={db}
          view={activeView}
          items={items}
          onOpenItem={handleOpenItem}
          onOpenFormula={(p) => setFormulaProp(p)}
        />
      )}
      {activeView.type === 'calendar' && (
        <CalendarView
          db={db}
          view={activeView}
          items={items}
          onOpenItem={handleOpenItem}
        />
      )}
      {activeView.type === 'gallery' && (
        <GalleryView
          db={db}
          view={activeView}
          items={items}
          onOpenItem={handleOpenItem}
          onOpenFormula={(p) => setFormulaProp(p)}
        />
      )}
      {activeView.type === 'list' && (
        <ListView
          db={db}
          view={activeView}
          items={items}
          onOpenItem={handleOpenItem}
          onOpenFormula={(p) => setFormulaProp(p)}
        />
      )}
      {activeView.type === 'timeline' && (
        <TimelineView
          db={db}
          view={activeView}
          items={items}
          onOpenItem={handleOpenItem}
          onOpenFormula={(p) => setFormulaProp(p)}
        />
      )}
      {activeView.type === 'chart' && (
        <ChartView
          db={db}
          view={activeView}
          items={items}
          onOpenItem={handleOpenItem}
          onOpenFormula={(p) => setFormulaProp(p)}
        />
      )}
      {activeView.type === 'feed' && (
        <FeedView
          db={db}
          view={activeView}
          items={items}
          onOpenItem={handleOpenItem}
          onOpenFormula={(p) => setFormulaProp(p)}
        />
      )}
      {activeView.type === 'map' && (
        <MapDashboardView
          db={db}
          view={activeView}
          items={items}
          onOpenItem={handleOpenItem}
          onOpenFormula={(p) => setFormulaProp(p)}
        />
      )}

      {/* Property Config Modal */}
      {propModal.open && (
        <PropertyConfigModal
          db={db}
          existingProp={propModal.prop}
          onClose={() => setPropModal({ open: false })}
          onOpenFormula={(p) => setFormulaProp(p)}
        />
      )}

      {/* Multi-Line Formulas 2.0 Editor */}
      {formulaProp && (
        <FormulaEditorModal
          db={db}
          prop={formulaProp}
          onClose={() => setFormulaProp(null)}
        />
      )}

      {/* Automations Modal */}
      {automationOpen && (
        <AutomationModal db={db} onClose={() => setAutomationOpen(false)} />
      )}

      {/* Database Settings Non-Blocking Side Drawer */}
      {settingsOpen && (
        <DatabaseSettingsModal
          db={db}
          activeViewId={activeView.id}
          sourcePageId={sourcePageId}
          sourceBlockId={sourceBlockId}
          onClose={() => setSettingsOpen(false)}
          onSelectView={(vid) => setActiveViewId(vid)}
          onOpenItem={handleOpenItem}
          onAddProperty={() => setPropModal({ open: true })}
          onEditProperty={(p) => setPropModal({ open: true, prop: p })}
          onOpenFormula={(p) => setFormulaProp(p)}
          onOpenAutomations={() => setAutomationOpen(true)}
        />
      )}
    </div>
  );
};
