import React, { useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Plus,
  Settings2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  Database,
  DatabaseProperty,
  DatabaseView,
  Page,
  TableCalcType,
} from '../../types/workspace';
import { useWorkspace } from '../../store/WorkspaceContext';
import { computeTableCalculation, groupDatabaseItems } from '../../engine/query';
import { PropertyCell } from './PropertyCell';

const CALC_OPTIONS: { id: TableCalcType; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'count_all', label: 'Count all' },
  { id: 'count_values', label: 'Count values' },
  { id: 'count_empty', label: 'Count empty' },
  { id: 'count_checked', label: 'Count checked' },
  { id: 'percent_checked', label: 'Percent checked' },
  { id: 'sum', label: 'Sum' },
  { id: 'average', label: 'Average' },
  { id: 'min', label: 'Min' },
  { id: 'max', label: 'Max' },
  { id: 'range', label: 'Range' },
];

interface TableViewProps {
  db: Database;
  view: DatabaseView;
  items: Page[];
  onOpenItem: (pageId: string) => void;
  onEditProperty: (prop: DatabaseProperty) => void;
  onAddProperty: () => void;
  onOpenFormula: (prop: DatabaseProperty) => void;
}

export const TableView: React.FC<TableViewProps> = ({
  db,
  view,
  items,
  onOpenItem,
  onEditProperty,
  onAddProperty,
  onOpenFormula,
}) => {
  const {
    state,
    addDatabaseItem,
    updateDatabaseProperty,
    updateDatabaseView,
    trashPage,
  } = useWorkspace();

  const [openCalcPropId, setOpenCalcPropId] = useState<string | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const visibleProps = db.properties.filter(
    (p) => p.type === 'title' || view.visiblePropertyIds.includes(p.id)
  );

  const groups = groupDatabaseItems(
    items,
    view.groupByPropertyId,
    db,
    state,
    Boolean(view.hideEmptyGroups)
  );

  const startResize = (prop: DatabaseProperty, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startWidth = prop.width || 150;

    const onMove = (ev: MouseEvent) => {
      const nextWidth = Math.max(84, Math.min(480, startWidth + (ev.clientX - startX)));
      updateDatabaseProperty(db.id, prop.id, (p) => ({ ...p, width: nextWidth }));
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <div className="w-full overflow-x-auto border border-neutral-200 dark:border-[#27272E] rounded-lg bg-white dark:bg-[#161619]">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-neutral-200 dark:border-[#27272E] bg-neutral-50/80 dark:bg-[#1C1C20]/50">
            {visibleProps.map((prop) => (
              <th
                key={prop.id}
                style={{ width: prop.width || 150, minWidth: prop.width || 120 }}
                className="relative px-3 py-2 text-xs font-medium text-neutral-500 dark:text-[#9A9AA6] border-r border-neutral-200/70 dark:border-[#27272E]/70 select-none group"
              >
                <div className="flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      prop.type === 'formula' ? onOpenFormula(prop) : onEditProperty(prop)
                    }
                    className="flex items-center gap-1.5 truncate hover:text-neutral-900 dark:hover:text-neutral-100"
                  >
                    {prop.type === 'formula' && <Sparkles className="w-3 h-3 text-[var(--accent)] shrink-0" />}
                    <span className="truncate">{prop.name}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Configure ${prop.name}`}
                    onClick={() => onEditProperty(prop)}
                    className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-neutral-200 dark:hover:bg-[#2C2C34]"
                  >
                    <Settings2 className="w-3 h-3" />
                  </button>
                </div>
                {/* Resizable column handle */}
                <div
                  role="separator"
                  aria-orientation="vertical"
                  aria-label={`Resize ${prop.name} column`}
                  onMouseDown={(e) => startResize(prop, e)}
                  className="absolute right-0 top-0 bottom-0 w-2 cursor-col-resize hover:bg-[var(--accent)]/60 active:bg-[var(--accent)] transition-colors"
                  title="Drag to resize column"
                />
              </th>
            ))}
            <th className="w-24 px-2 py-2 text-center">
              <button
                type="button"
                aria-label="Add property"
                title="Add property"
                onClick={onAddProperty}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-neutral-500 dark:text-[#9A9AA6] hover:bg-neutral-200/80 dark:hover:bg-[#232329] hover:text-neutral-900 dark:hover:text-[#ECECEF] transition-colors whitespace-nowrap"
              >
                <Plus className="w-3 h-3" />
                <span>Prop</span>
              </button>
            </th>
          </tr>
        </thead>

        <tbody className="divide-y divide-neutral-200/60 dark:divide-neutral-800/70">
          {items.length === 0 ? (
            <tr>
              <td
                colSpan={visibleProps.length + 1}
                className="px-4 py-8 text-center text-xs text-neutral-400"
              >
                No items match the current filters.
              </td>
            </tr>
          ) : (
            groups.map((grp) => {
              const isCollapsed = Boolean(collapsedGroups[grp.key]);
              return (
                <React.Fragment key={grp.key}>
                  {view.groupByPropertyId && (
                    <tr className="bg-neutral-50/80 dark:bg-[#1C1C20]/60">
                      <td
                        colSpan={visibleProps.length + 1}
                        className="px-3 py-1.5 text-xs font-semibold text-neutral-700 dark:text-[#ECECEF]"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setCollapsedGroups((prev) => ({
                              ...prev,
                              [grp.key]: !prev[grp.key],
                            }))
                          }
                          className="inline-flex items-center gap-1.5 hover:text-[var(--accent)] transition-colors"
                        >
                          {isCollapsed ? (
                            <ChevronRight className="w-3.5 h-3.5 text-neutral-400" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 text-neutral-400" />
                          )}
                          <span>{grp.label}</span>
                          <span className="font-mono font-normal text-neutral-400 ml-0.5">
                            {grp.items.length}
                          </span>
                        </button>
                      </td>
                    </tr>
                  )}
                  {!isCollapsed &&
                    grp.items.map((item) => (
                      <tr
                        key={item.id}
                        className="group/row hover:bg-neutral-50/80 dark:hover:bg-[#232329]/40 transition-colors"
                      >
                        {visibleProps.map((prop) => (
                          <td
                            key={prop.id}
                            className="px-3 py-2 border-r border-neutral-100 dark:border-[#27272E]/60 align-middle"
                          >
                            <PropertyCell
                              page={item}
                              prop={prop}
                              db={db}
                              onOpenPage={onOpenItem}
                              onOpenFormulaEditor={onOpenFormula}
                            />
                          </td>
                        ))}
                        <td className="px-2 py-2 text-center">
                          <div className="inline-flex items-center gap-0.5 opacity-0 group-hover/row:opacity-100 focus-within:opacity-100 transition-opacity">
                            <button
                              type="button"
                              aria-label={`Open ${item.title}`}
                              title="Open item"
                              onClick={() => onOpenItem(item.id)}
                              className="p-1 rounded text-neutral-400 hover:text-[var(--accent)] hover:bg-neutral-200/60 dark:hover:bg-[#232329]"
                            >
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${item.title}`}
                              title="Delete item"
                              onClick={() => trashPage(item.id)}
                              className="p-1 rounded text-neutral-400 hover:text-red-500 hover:bg-red-500/10"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </React.Fragment>
              );
            })
          )}

          {/* Add New Row */}
          <tr>
            <td colSpan={visibleProps.length + 1} className="px-3 py-1.5">
              <button
                type="button"
                onClick={() => {
                  const id = addDatabaseItem(db.id);
                  onOpenItem(id);
                }}
                className="flex items-center gap-1.5 text-xs text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200 py-1 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New row</span>
              </button>
            </td>
          </tr>
        </tbody>

        {/* Bottom Column Calculations Bar */}
        <tfoot>
          <tr className="border-t border-neutral-200 dark:border-[#27272E] bg-neutral-50/60 dark:bg-[#1C1C20]/40">
            {visibleProps.map((prop) => {
              const calcType = view.calculations?.[prop.id] || 'none';
              const calcVal = computeTableCalculation(items, prop, calcType, db, state);
              return (
                <td
                  key={prop.id}
                  className="relative px-3 py-1.5 text-right border-r border-neutral-200/50 dark:border-[#27272E]/50"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setOpenCalcPropId((cur) => (cur === prop.id ? null : prop.id))
                    }
                    className="text-[11px] font-mono tabular-nums text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-neutral-100 whitespace-nowrap"
                  >
                    {calcType !== 'none' ? (
                      <>
                        <span className="text-neutral-400 mr-1 uppercase text-[10px]">
                          {calcType.replace('_', ' ')}
                        </span>
                        <span className="font-semibold text-neutral-800 dark:text-[#ECECEF]">
                          {calcVal}
                        </span>
                      </>
                    ) : (
                      <span className="opacity-40 hover:opacity-100">Calculate</span>
                    )}
                  </button>

                  {openCalcPropId === prop.id && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setOpenCalcPropId(null)}
                      />
                      <div className="absolute right-1 bottom-full mb-1 z-50 w-40 rounded-lg bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-xl p-1 text-left">
                        {CALC_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              updateDatabaseView(db.id, view.id, (v) => ({
                                ...v,
                                calculations: { ...v.calculations, [prop.id]: opt.id },
                              }));
                              setOpenCalcPropId(null);
                            }}
                            className={`w-full text-left px-2 py-1 text-xs rounded hover:bg-neutral-100 dark:hover:bg-[#232329] ${
                              calcType === opt.id
                                ? 'font-semibold text-[var(--accent)]'
                                : 'text-neutral-700 dark:text-neutral-300'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </td>
              );
            })}
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  );
};
