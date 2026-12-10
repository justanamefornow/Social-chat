import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { Database, DatabaseView, DateValue, Page } from '../../types/workspace';
import { useWorkspace } from '../../store/WorkspaceContext';

interface CalendarViewProps {
  db: Database;
  view: DatabaseView;
  items: Page[];
  onOpenItem: (pageId: string) => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  db,
  view,
  items,
  onOpenItem,
}) => {
  const { updateItemProperty, addDatabaseItem } = useWorkspace();
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [overIso, setOverIso] = useState<string | null>(null);

  const dateProp =
    db.properties.find((p) => p.id === view.datePropertyId && p.type === 'date') ||
    db.properties.find((p) => p.type === 'date');

  const days = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstDow = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: { iso: string; dayNum: number; inMonth: boolean }[] = [];

    const prevMonthLast = new Date(year, month, 0).getDate();
    for (let i = firstDow - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, prevMonthLast - i);
      cells.push({ iso: d.toISOString().slice(0, 10), dayNum: d.getDate(), inMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      cells.push({ iso: d.toISOString().slice(0, 10), dayNum: day, inMonth: true });
    }
    while (cells.length % 7 !== 0) {
      const idx = cells.length - (firstDow + daysInMonth) + 1;
      const d = new Date(year, month + 1, idx);
      cells.push({ iso: d.toISOString().slice(0, 10), dayNum: d.getDate(), inMonth: false });
    }
    return cells;
  }, [cursor]);

  const itemsByDate = useMemo(() => {
    const map: Record<string, Page[]> = {};
    if (!dateProp) return map;
    for (const item of items) {
      const raw = item.propertyValues[dateProp.id] as DateValue | string | undefined;
      const start =
        typeof raw === 'string' ? raw.slice(0, 10) : raw?.start ? raw.start.slice(0, 10) : '';
      if (!start) continue;
      if (!map[start]) map[start] = [];
      map[start].push(item);
    }
    return map;
  }, [items, dateProp]);

  const todayIso = new Date().toISOString().slice(0, 10);

  if (!dateProp) {
    return (
      <div className="p-8 text-center text-xs text-neutral-400 border border-dashed border-neutral-200 dark:border-[#27272E] rounded-lg">
        Add a Date property to use Calendar View.
      </div>
    );
  }

  return (
    <div className="border border-neutral-200 dark:border-[#27272E] rounded-lg bg-white dark:bg-[#161619] overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-neutral-200 dark:border-[#27272E]">
        <div className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
          {cursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
            className="p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-[#232329] text-neutral-600 dark:text-neutral-300"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
            }}
            className="px-2.5 py-1 text-xs font-medium rounded border border-neutral-200 dark:border-[#27272E] text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
          >
            Today
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
            className="p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-[#232329] text-neutral-600 dark:text-neutral-300"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 border-b border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#1C1C20]/40 text-xs font-medium text-neutral-500 dark:text-[#9A9AA6]">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <div key={d} className="px-2.5 py-1.5 text-center border-r last:border-r-0 border-neutral-200/70 dark:border-[#27272E]">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {days.map((cell) => {
          const dayItems = itemsByDate[cell.iso] || [];
          const isToday = cell.iso === todayIso;
          const isOver = overIso === cell.iso;

          return (
            <div
              key={cell.iso}
              onDragOver={(e) => {
                e.preventDefault();
                setOverIso(cell.iso);
              }}
              onDragLeave={() => {
                if (overIso === cell.iso) setOverIso(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData('text/cal-item') || draggedId;
                if (id) {
                  updateItemProperty(id, dateProp.id, { start: cell.iso });
                }
                setDraggedId(null);
                setOverIso(null);
              }}
              className={`group/day min-h-[104px] p-1.5 border-r border-b border-neutral-200/70 dark:border-[#27272E]/80 transition-colors ${
                isOver
                  ? 'bg-[var(--accent-soft)]'
                  : cell.inMonth
                  ? 'bg-white dark:bg-[#161619]'
                  : 'bg-neutral-50/60 dark:bg-neutral-950/40'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span
                  className={`text-xs font-mono tabular-nums px-1.5 py-0.5 rounded ${
                    isToday
                      ? 'bg-[var(--accent)] text-white font-semibold'
                      : cell.inMonth
                      ? 'text-neutral-700 dark:text-neutral-300'
                      : 'text-neutral-400 dark:text-neutral-600'
                  }`}
                >
                  {cell.dayNum}
                </span>
                <button
                  type="button"
                  aria-label={`Add item on ${cell.iso}`}
                  onClick={() => {
                    const id = addDatabaseItem(db.id, { [dateProp.id]: { start: cell.iso } });
                    onOpenItem(id);
                  }}
                  className="opacity-0 group-hover/day:opacity-100 p-0.5 rounded hover:bg-neutral-200 dark:hover:bg-[#2C2C34] text-neutral-400"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>

              <div className="space-y-1">
                {dayItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      setDraggedId(item.id);
                      e.dataTransfer.setData('text/cal-item', item.id);
                    }}
                    onClick={() => onOpenItem(item.id)}
                    className="w-full text-left px-1.5 py-1 rounded text-xs font-medium bg-neutral-100 dark:bg-[#232329] hover:bg-neutral-200 dark:hover:bg-[#2C2C34] text-neutral-800 dark:text-[#ECECEF] truncate block transition-colors"
                  >
                    {item.icon && !item.icon.startsWith('data:image') ? `${item.icon} ` : ''}
                    {item.title || 'Untitled'}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
