import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { Database, DatabaseProperty, DatabaseView, Page } from '../../types/workspace';
import { useWorkspace } from '../../store/WorkspaceContext';
import { groupDatabaseItems } from '../../engine/query';
import { PropertyCell } from './PropertyCell';

interface BoardViewProps {
  db: Database;
  view: DatabaseView;
  items: Page[];
  onOpenItem: (pageId: string) => void;
  onOpenFormula: (prop: DatabaseProperty) => void;
}

export const BoardView: React.FC<BoardViewProps> = ({
  db,
  view,
  items,
  onOpenItem,
  onOpenFormula,
}) => {
  const { state, updateItemProperty, addDatabaseItem } = useWorkspace();
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [overGroupKey, setOverGroupKey] = useState<string | null>(null);

  const groupProp =
    db.properties.find((p) => p.id === view.groupByPropertyId) ||
    db.properties.find((p) => p.type === 'status' || p.type === 'select');

  const subGroupProp = view.subGroupByPropertyId
    ? db.properties.find((p) => p.id === view.subGroupByPropertyId)
    : undefined;

  const visibleProps = db.properties.filter(
    (p) =>
      p.type !== 'title' &&
      p.id !== groupProp?.id &&
      view.visiblePropertyIds.includes(p.id)
  );

  const renderColumns = (subset: Page[], laneKey = 'root') => {
    const columns = groupDatabaseItems(
      subset,
      groupProp?.id,
      db,
      state,
      Boolean(view.hideEmptyGroups)
    );

    return (
      <div className="flex gap-3 overflow-x-auto pb-2 items-start">
        {columns.map((col) => {
          const dropKey = `${laneKey}:${col.key}`;
          const isOver = overGroupKey === dropKey;

          return (
            <div
              key={col.key}
              onDragOver={(e) => {
                e.preventDefault();
                setOverGroupKey(dropKey);
              }}
              onDragLeave={() => {
                if (overGroupKey === dropKey) setOverGroupKey(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const itemId = e.dataTransfer.getData('text/item-id') || draggedId;
                if (itemId && groupProp) {
                  const nextVal =
                    groupProp.type === 'checkbox'
                      ? col.key === 'Checked'
                      : col.key === 'No Value'
                      ? ''
                      : col.key;
                  updateItemProperty(itemId, groupProp.id, nextVal);
                }
                setDraggedId(null);
                setOverGroupKey(null);
              }}
              className={`w-72 shrink-0 rounded-xl p-2.5 border transition-colors ${
                isOver
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'border-neutral-200/80 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#1C1C20]/40'
              }`}
            >
              <div className="flex items-center justify-between px-1 mb-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-semibold text-neutral-800 dark:text-[#ECECEF] truncate">
                    {col.label}
                  </span>
                  <span className="text-xs font-mono tabular-nums text-neutral-400">
                    {col.items.length}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label={`Add item to ${col.label}`}
                  onClick={() => {
                    const init: Record<string, any> = {};
                    if (groupProp && col.key !== 'No Value') {
                      init[groupProp.id] =
                        groupProp.type === 'checkbox' ? col.key === 'Checked' : col.key;
                    }
                    const id = addDatabaseItem(db.id, init);
                    onOpenItem(id);
                  }}
                  className="p-1 rounded hover:bg-neutral-200 dark:hover:bg-[#232329] text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-2">
                {col.items.map((item) => (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={(e) => {
                      setDraggedId(item.id);
                      e.dataTransfer.setData('text/item-id', item.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setOverGroupKey(null);
                    }}
                    onClick={() => onOpenItem(item.id)}
                    className="p-3 rounded-lg bg-white dark:bg-[#1B1B1F] border border-neutral-200/90 dark:border-[#27272E] hover:border-neutral-300 dark:hover:border-neutral-700 cursor-pointer space-y-2 transition-colors"
                  >
                    <div className="flex items-center gap-1.5 text-sm font-medium text-neutral-900 dark:text-[#ECECEF]">
                      {item.icon && !item.icon.startsWith('data:image') && (
                        <span className="text-sm shrink-0">{item.icon}</span>
                      )}
                      <span className="truncate">{item.title || 'Untitled'}</span>
                    </div>

                    {visibleProps.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        {visibleProps.slice(0, 4).map((prop) => (
                          <div key={prop.id} onClick={(e) => e.stopPropagation()}>
                            <PropertyCell
                              page={item}
                              prop={prop}
                              db={db}
                              compact
                              onOpenPage={onOpenItem}
                              onOpenFormulaEditor={onOpenFormula}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  if (subGroupProp) {
    const swimlanes = groupDatabaseItems(items, subGroupProp.id, db, state, Boolean(view.hideEmptyGroups));
    return (
      <div className="space-y-5">
        {swimlanes.map((lane) => (
          <div key={lane.key} className="space-y-2">
            <div className="text-xs font-semibold text-neutral-600 dark:text-neutral-300 pb-1 border-b border-neutral-200 dark:border-[#27272E]">
              {subGroupProp.name}: {lane.label}{' '}
              <span className="font-mono font-normal text-neutral-400">({lane.items.length})</span>
            </div>
            {renderColumns(lane.items, lane.key)}
          </div>
        ))}
      </div>
    );
  }

  return renderColumns(items);
};
