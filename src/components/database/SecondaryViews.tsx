import React, { useMemo, useState } from 'react';
import { CheckCircle2, Layers, MapPin, Plus, TrendingUp } from 'lucide-react';
import {
  ChartConfig,
  Database,
  DatabaseProperty,
  DatabaseView,
  DateValue,
  Page,
} from '../../types/workspace';
import { useWorkspace } from '../../store/WorkspaceContext';
import { resolveComputedValue } from '../../engine/query';
import { stripHtml } from '../../utils/id';
import { PropertyCell } from './PropertyCell';

interface SharedViewProps {
  db: Database;
  view: DatabaseView;
  items: Page[];
  onOpenItem: (pageId: string) => void;
  onOpenFormula: (prop: DatabaseProperty) => void;
}

/* ======================== GALLERY VIEW ======================== */
export const GalleryView: React.FC<SharedViewProps> = ({
  db,
  view,
  items,
  onOpenItem,
  onOpenFormula,
}) => {
  const { addDatabaseItem } = useWorkspace();
  const visibleProps = db.properties.filter(
    (p) => p.type !== 'title' && view.visiblePropertyIds.includes(p.id)
  );
  const previewMode = view.cardPreview || 'cover';

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {items.map((item) => {
        const snippet = item.blocks
          .map((b) => stripHtml(b.content))
          .filter(Boolean)
          .join(' ')
          .slice(0, 140);
        const isImg = item.cover.startsWith('data:image') || item.cover.startsWith('http');

        return (
          <div
            key={item.id}
            onClick={() => onOpenItem(item.id)}
            className="group rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#18181B] overflow-hidden cursor-pointer hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors flex flex-col"
          >
            {previewMode !== 'none' && (
              <div
                className="h-32 w-full border-b border-neutral-200/70 dark:border-[#27272E]/80 overflow-hidden bg-neutral-100 dark:bg-[#1C1C20] flex items-center justify-center p-4"
                style={
                  previewMode === 'cover' && item.cover && !isImg
                    ? { background: item.cover }
                    : undefined
                }
              >
                {previewMode === 'cover' && item.cover && isImg ? (
                  <img
                    src={item.cover}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : previewMode === 'content' || !item.cover ? (
                  <p className="text-xs text-neutral-500 dark:text-[#9A9AA6] line-clamp-4 leading-relaxed">
                    {snippet || 'Empty page — click to add notes'}
                  </p>
                ) : null}
              </div>
            )}

            <div className="p-3.5 space-y-2.5 flex-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
                {item.icon && !item.icon.startsWith('data:image') && (
                  <span className="text-base shrink-0">{item.icon}</span>
                )}
                <span className="truncate">{item.title || 'Untitled'}</span>
              </div>
              <div className="space-y-1.5" onClick={(e) => e.stopPropagation()}>
                {visibleProps.slice(0, 4).map((prop) => (
                  <div key={prop.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-neutral-400 shrink-0">{prop.name}</span>
                    <div className="min-w-0">
                      <PropertyCell
                        page={item}
                        prop={prop}
                        db={db}
                        compact
                        onOpenPage={onOpenItem}
                        onOpenFormulaEditor={onOpenFormula}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
      })}

      <button
        type="button"
        onClick={() => {
          const id = addDatabaseItem(db.id);
          onOpenItem(id);
        }}
        className="min-h-[160px] rounded-xl border border-dashed border-neutral-300 dark:border-[#27272E] flex flex-col items-center justify-center gap-1.5 text-xs text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:border-neutral-400 transition-colors"
      >
        <Plus className="w-5 h-5" />
        <span>New item</span>
      </button>
    </div>
  );
};

/* ======================== LIST VIEW ======================== */
export const ListView: React.FC<SharedViewProps> = ({
  db,
  view,
  items,
  onOpenItem,
  onOpenFormula,
}) => {
  const { addDatabaseItem } = useWorkspace();
  const visibleProps = db.properties.filter(
    (p) => p.type !== 'title' && view.visiblePropertyIds.includes(p.id)
  );

  return (
    <div className="border border-neutral-200 dark:border-[#27272E] rounded-lg divide-y divide-neutral-200/70 dark:divide-[#27272E] bg-white dark:bg-[#161619]">
      {items.length === 0 && (
        <div className="px-4 py-8 text-center text-xs text-neutral-400">
          No items match the active filters.
        </div>
      )}
      {items.map((item) => (
        <div
          key={item.id}
          onClick={() => onOpenItem(item.id)}
          className="flex items-center justify-between gap-4 px-3.5 py-2.5 hover:bg-neutral-50 dark:hover:bg-[#232329]/40 cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {item.icon && !item.icon.startsWith('data:image') && (
              <span className="text-sm shrink-0">{item.icon}</span>
            )}
            <span className="text-sm font-medium text-neutral-900 dark:text-[#ECECEF] truncate">
              {item.title || 'Untitled'}
            </span>
          </div>
          <div
            className="flex items-center gap-3 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            {visibleProps.slice(0, 4).map((prop) => (
              <div key={prop.id} className="max-w-[160px]">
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
        </div>
      ))}
      <div className="px-3.5 py-2">
        <button
          type="button"
          onClick={() => {
            const id = addDatabaseItem(db.id);
            onOpenItem(id);
          }}
          className="flex items-center gap-1.5 text-xs text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200"
        >
          <Plus className="w-3.5 h-3.5" /> New item
        </button>
      </div>
    </div>
  );
};

/* ======================== TIMELINE (GANTT) VIEW ======================== */
export const TimelineView: React.FC<SharedViewProps> = ({
  db,
  view,
  items,
  onOpenItem,
}) => {
  const { updateDatabaseView } = useWorkspace();
  const dateProp =
    db.properties.find((p) => p.id === view.datePropertyId && p.type === 'date') ||
    db.properties.find((p) => p.type === 'date');

  const scale = view.timelineScale || 'month';
  const totalDays = scale === 'week' ? 14 : scale === 'quarter' ? 90 : 35;

  const { startMs, bars } = useMemo(() => {
    const today = new Date();
    const baseStart = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 7).getTime();

    if (!dateProp) return { startMs: baseStart, bars: [] };

    const computed = items.map((item) => {
      const raw = item.propertyValues[dateProp.id] as DateValue | string | undefined;
      const sStr = typeof raw === 'string' ? raw : raw?.start;
      const eStr = typeof raw === 'object' ? raw?.end : undefined;
      const sMs = sStr ? Date.parse(sStr) : NaN;
      const eMs = eStr ? Date.parse(eStr) : Number.isFinite(sMs) ? sMs + 3 * 86400000 : NaN;
      return { item, sMs, eMs, label: sStr ? (eStr ? `${sStr} → ${eStr}` : sStr) : 'No date' };
    });

    const validStarts = computed.map((c) => c.sMs).filter((n) => Number.isFinite(n));
    const minMs = validStarts.length > 0 ? Math.min(...validStarts, baseStart) - 2 * 86400000 : baseStart;
    return { startMs: minMs, bars: computed };
  }, [items, dateProp]);

  const spanMs = totalDays * 86400000;
  const ticks = Array.from({ length: 6 }, (_, i) => {
    const ms = startMs + (spanMs / 5) * i;
    return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  });

  if (!dateProp) {
    return (
      <div className="p-8 text-center text-xs text-neutral-400 border border-dashed border-neutral-200 dark:border-[#27272E] rounded-lg">
        Add a Date property to render Timeline (Gantt) bars.
      </div>
    );
  }

  return (
    <div className="border border-neutral-200 dark:border-[#27272E] rounded-lg bg-white dark:bg-[#161619] overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 border-b border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#1C1C20]/40">
        <span className="text-xs font-medium text-neutral-500">Timeline Scale</span>
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-neutral-200/70 dark:bg-[#232329]">
          {(['week', 'month', 'quarter'] as const).map((sc) => (
            <button
              key={sc}
              type="button"
              onClick={() =>
                updateDatabaseView(db.id, view.id, (v) => ({ ...v, timelineScale: sc }))
              }
              className={`px-2.5 py-1 text-xs rounded-md capitalize transition-colors ${
                scale === sc
                  ? 'bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white font-medium shadow-sm'
                  : 'text-neutral-500 dark:text-[#9A9AA6]'
              }`}
            >
              {sc}
            </button>
          ))}
        </div>
      </div>

      {/* Axis Ticks */}
      <div className="grid grid-cols-12 border-b border-neutral-200 dark:border-[#27272E] text-[11px] font-mono text-neutral-400">
        <div className="col-span-3 px-3 py-1.5 border-r border-neutral-200 dark:border-[#27272E]">
          Item
        </div>
        <div className="col-span-9 flex justify-between px-3 py-1.5">
          {ticks.map((t, i) => (
            <span key={i}>{t}</span>
          ))}
        </div>
      </div>

      <div className="divide-y divide-neutral-200/60 dark:divide-neutral-800/70">
        {bars.map(({ item, sMs, eMs, label }) => {
          const hasDates = Number.isFinite(sMs) && Number.isFinite(eMs);
          const leftPct = hasDates ? Math.max(0, Math.min(92, ((sMs - startMs) / spanMs) * 100)) : 0;
          const widthPct = hasDates
            ? Math.max(6, Math.min(100 - leftPct, ((Math.max(eMs, sMs + 86400000) - sMs) / spanMs) * 100))
            : 0;

          return (
            <div key={item.id} className="grid grid-cols-12 items-center min-h-[42px]">
              <button
                type="button"
                onClick={() => onOpenItem(item.id)}
                className="col-span-3 px-3 py-2 text-left text-xs font-medium text-neutral-800 dark:text-[#ECECEF] truncate border-r border-neutral-200/60 dark:border-[#27272E]/70 hover:underline"
              >
                {item.icon && !item.icon.startsWith('data:image') ? `${item.icon} ` : ''}
                {item.title || 'Untitled'}
              </button>
              <div className="col-span-9 relative h-10 px-2 flex items-center">
                {hasDates ? (
                  <button
                    type="button"
                    onClick={() => onOpenItem(item.id)}
                    title={label}
                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    className="absolute h-7 rounded-md bg-[var(--accent)]/90 hover:bg-[var(--accent)] text-white px-2 text-xs font-medium flex items-center truncate shadow-sm transition-colors"
                  >
                    <span className="truncate">{item.title}</span>
                  </button>
                ) : (
                  <span className="text-[11px] text-neutral-400 italic">Unscheduled</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ======================== CHART VIEW (BAR / LINE / DONUT) ======================== */
const CHART_COLORS = ['#2563eb', '#059669', '#d9730d', '#7c3aed', '#e11d48', '#0891b2', '#64748b'];

export const ChartView: React.FC<SharedViewProps> = ({ db, view, items }) => {
  const { state, updateDatabaseView } = useWorkspace();
  const cfg: ChartConfig = view.chartConfig || {
    chartType: 'bar',
    xAxisPropertyId:
      db.properties.find((p) => p.type === 'status' || p.type === 'select')?.id ||
      db.properties[0]?.id,
    yAxisMode: 'count',
  };

  const xProp = db.properties.find((p) => p.id === cfg.xAxisPropertyId) || db.properties[0];
  const numProps = db.properties.filter((p) => p.type === 'number' || p.type === 'rollup');
  const yProp = cfg.yAxisPropertyId
    ? db.properties.find((p) => p.id === cfg.yAxisPropertyId)
    : numProps[0];

  const data = useMemo(() => {
    const buckets = new Map<string, number[]>();
    for (const item of items) {
      const xRaw = xProp ? resolveComputedValue(item, xProp, db, state) : 'All';
      const label = Array.isArray(xRaw)
        ? xRaw[0] || 'Empty'
        : xRaw === null || xRaw === undefined || xRaw === ''
        ? 'Empty'
        : String(xRaw);

      if (!buckets.has(label)) buckets.set(label, []);
      if (cfg.yAxisMode === 'count' || !yProp) {
        buckets.get(label)!.push(1);
      } else {
        const yRaw = Number(resolveComputedValue(item, yProp, db, state));
        buckets.get(label)!.push(Number.isFinite(yRaw) ? yRaw : 0);
      }
    }

    return Array.from(buckets.entries()).map(([label, vals]) => {
      const value =
        cfg.yAxisMode === 'average'
          ? vals.reduce((a, b) => a + b, 0) / Math.max(1, vals.length)
          : vals.reduce((a, b) => a + b, 0);
      return { label, value: Number(value.toFixed(2)) };
    });
  }, [items, xProp, yProp, cfg.yAxisMode, db, state]);

  const maxVal = Math.max(1, ...data.map((d) => d.value));
  const totalVal = Math.max(1, data.reduce((acc, d) => acc + d.value, 0));

  const updateCfg = (patch: Partial<ChartConfig>) => {
    updateDatabaseView(db.id, view.id, (v) => ({
      ...v,
      chartConfig: { ...cfg, ...patch },
    }));
  };

  return (
    <div className="border border-neutral-200 dark:border-[#27272E] rounded-lg bg-white dark:bg-[#161619] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-neutral-200/70 dark:border-[#27272E] text-xs">
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-neutral-100 dark:bg-[#232329]">
          {(['bar', 'line', 'donut'] as const).map((ct) => (
            <button
              key={ct}
              type="button"
              onClick={() => updateCfg({ chartType: ct })}
              className={`px-2.5 py-1 rounded-md capitalize transition-colors ${
                cfg.chartType === ct
                  ? 'bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white font-medium shadow-sm'
                  : 'text-neutral-500 dark:text-[#9A9AA6]'
              }`}
            >
              {ct}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-neutral-500">
            Group by
            <select
              value={cfg.xAxisPropertyId}
              onChange={(e) => updateCfg({ xAxisPropertyId: e.target.value })}
              className="px-2 py-1 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-800 dark:text-[#ECECEF]"
            >
              {db.properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-1.5 text-neutral-500">
            Metric
            <select
              value={cfg.yAxisMode}
              onChange={(e) => updateCfg({ yAxisMode: e.target.value as ChartConfig['yAxisMode'] })}
              className="px-2 py-1 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-800 dark:text-[#ECECEF]"
            >
              <option value="count">Count</option>
              {numProps.length > 0 && <option value="sum">Sum</option>}
              {numProps.length > 0 && <option value="average">Average</option>}
            </select>
          </label>

          {cfg.yAxisMode !== 'count' && numProps.length > 0 && (
            <select
              value={cfg.yAxisPropertyId || numProps[0].id}
              onChange={(e) => updateCfg({ yAxisPropertyId: e.target.value })}
              className="px-2 py-1 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] text-neutral-800 dark:text-[#ECECEF]"
            >
              {numProps.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {data.length === 0 ? (
        <div className="py-10 text-center text-xs text-neutral-400">No data to chart.</div>
      ) : cfg.chartType === 'bar' ? (
        <div className="pt-4">
          <div className="flex items-end gap-4 h-56 px-4">
            {data.map((d, i) => {
              const hPct = Math.max(4, (d.value / maxVal) * 100);
              return (
                <div key={d.label} className="flex-1 flex flex-col items-center h-full justify-end gap-1.5 min-w-[48px]">
                  <span className="text-xs font-mono tabular-nums font-medium text-neutral-700 dark:text-[#ECECEF]">
                    {d.value.toLocaleString()}
                  </span>
                  <div
                    className="w-full max-w-[64px] rounded-t-md transition-all"
                    style={{ height: `${hPct}%`, backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}
                  />
                  <span className="text-xs text-neutral-500 dark:text-[#9A9AA6] truncate max-w-full">
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ) : cfg.chartType === 'line' ? (
        <div className="w-full overflow-x-auto">
          <svg viewBox="0 0 600 220" className="w-full h-56">
            {[0.25, 0.5, 0.75, 1].map((f) => (
              <line
                key={f}
                x1="40"
                x2="570"
                y1={190 - f * 155}
                y2={190 - f * 155}
                stroke="currentColor"
                className="text-neutral-200 dark:text-neutral-800"
                strokeDasharray="3 3"
              />
            ))}
            <polyline
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2.5"
              points={data
                .map((d, i) => {
                  const x = data.length === 1 ? 300 : 50 + (i / (data.length - 1)) * 510;
                  const y = 190 - (d.value / maxVal) * 155;
                  return `${x},${y}`;
                })
                .join(' ')}
            />
            {data.map((d, i) => {
              const x = data.length === 1 ? 300 : 50 + (i / (data.length - 1)) * 510;
              const y = 190 - (d.value / maxVal) * 155;
              return (
                <g key={d.label}>
                  <circle cx={x} cy={y} r="4.5" fill="var(--accent)" />
                  <text x={x} y={y - 10} textAnchor="middle" className="fill-neutral-700 dark:fill-neutral-200 text-[11px] font-mono">
                    {d.value}
                  </text>
                  <text x={x} y="210" textAnchor="middle" className="fill-neutral-500 text-[11px]">
                    {d.label.slice(0, 12)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row items-center justify-center gap-8 py-4">
          <svg width="180" height="180" viewBox="0 0 180 180">
            {(() => {
              const r = 64;
              const c = 2 * Math.PI * r;
              let offset = 0;
              return data.map((d, i) => {
                const frac = d.value / totalVal;
                const dash = frac * c;
                const el = (
                  <circle
                    key={d.label}
                    cx="90"
                    cy="90"
                    r={r}
                    fill="none"
                    stroke={CHART_COLORS[i % CHART_COLORS.length]}
                    strokeWidth="26"
                    strokeDasharray={`${dash} ${c - dash}`}
                    strokeDashoffset={-offset}
                    transform="rotate(-90 90 90)"
                  />
                );
                offset += dash;
                return el;
              });
            })()}
            <text x="90" y="94" textAnchor="middle" className="fill-neutral-900 dark:fill-neutral-100 text-lg font-bold font-mono">
              {totalVal}
            </text>
          </svg>

          <div className="space-y-2 text-xs">
            {data.map((d, i) => (
              <div key={d.label} className="flex items-center gap-2.5">
                <span
                  className="w-3 h-3 rounded-sm shrink-0"
                  style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}
                />
                <span className="text-neutral-700 dark:text-[#ECECEF] min-w-[100px]">{d.label}</span>
                <span className="font-mono tabular-nums font-semibold text-neutral-900 dark:text-[#ECECEF]">
                  {d.value.toLocaleString()}
                </span>
                <span className="font-mono tabular-nums text-neutral-400">
                  ({Math.round((d.value / totalVal) * 100)}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/* ======================== FEED VIEW ======================== */
export const FeedView: React.FC<SharedViewProps> = ({
  db,
  view,
  items,
  onOpenItem,
  onOpenFormula,
}) => {
  const visibleProps = db.properties.filter(
    (p) => p.type !== 'title' && view.visiblePropertyIds.includes(p.id)
  );

  return (
    <div className="space-y-3 max-w-3xl">
      {items.length === 0 && (
        <div className="p-8 text-center text-xs text-neutral-400 border border-neutral-200 dark:border-[#27272E] rounded-lg">
          No feed entries yet.
        </div>
      )}
      {items.map((item) => {
        const bodyPreview = item.blocks
          .map((b) => stripHtml(b.content))
          .filter(Boolean)
          .join(' ')
          .slice(0, 260);
        return (
          <article
            key={item.id}
            onClick={() => onOpenItem(item.id)}
            className="p-4 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#18181B] hover:border-neutral-300 dark:hover:border-neutral-700 cursor-pointer space-y-2.5 transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {item.icon && !item.icon.startsWith('data:image') && (
                  <span className="text-base shrink-0">{item.icon}</span>
                )}
                <h4 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF] truncate">
                  {item.title || 'Untitled'}
                </h4>
              </div>
              <span className="text-xs font-mono tabular-nums text-neutral-400 shrink-0">
                {new Date(item.updatedAt).toLocaleDateString()}
              </span>
            </div>

            {bodyPreview && (
              <p className="text-xs text-neutral-600 dark:text-[#9A9AA6] leading-relaxed">
                {bodyPreview}
              </p>
            )}

            <div
              className="flex flex-wrap items-center gap-3 pt-1"
              onClick={(e) => e.stopPropagation()}
            >
              {visibleProps.slice(0, 5).map((prop) => (
                <div key={prop.id} className="flex items-center gap-1.5 text-xs">
                  <span className="text-neutral-400">{prop.name}:</span>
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
          </article>
        );
      })}
    </div>
  );
};

/* ======================== MAP / DASHBOARD VIEW ======================== */
const CITY_ANCHORS: Record<string, { x: number; y: number; region: string }> = {
  'san francisco': { x: 162, y: 152, region: 'North America' },
  'new york': { x: 256, y: 146, region: 'North America' },
  seattle: { x: 156, y: 126, region: 'North America' },
  toronto: { x: 242, y: 132, region: 'North America' },
  london: { x: 422, y: 118, region: 'Europe' },
  zurich: { x: 458, y: 134, region: 'Europe' },
  berlin: { x: 468, y: 118, region: 'Europe' },
  paris: { x: 438, y: 132, region: 'Europe' },
  tokyo: { x: 752, y: 156, region: 'Asia Pacific' },
  singapore: { x: 690, y: 238, region: 'Asia Pacific' },
  sydney: { x: 766, y: 312, region: 'Oceania' },
  'sao paulo': { x: 306, y: 288, region: 'South America' },
  nairobi: { x: 518, y: 246, region: 'Africa' },
  remote: { x: 382, y: 170, region: 'Global' },
};

const LAND_FALLBACK_SLOTS = [
  { x: 192, y: 154, region: 'North America' },
  { x: 446, y: 128, region: 'Europe' },
  { x: 734, y: 162, region: 'Asia Pacific' },
  { x: 294, y: 266, region: 'South America' },
  { x: 504, y: 214, region: 'EMEA' },
  { x: 748, y: 298, region: 'Oceania' },
];

function resolvePinCoords(label: string, index: number): { x: number; y: number; region: string } {
  const lower = label.toLowerCase();
  for (const [city, coords] of Object.entries(CITY_ANCHORS)) {
    if (lower.includes(city)) return coords;
  }
  let hash = index * 17;
  for (let i = 0; i < lower.length; i++) {
    hash = (hash * 31 + lower.charCodeAt(i)) % 997;
  }
  const slot = LAND_FALLBACK_SLOTS[(hash + index) % LAND_FALLBACK_SLOTS.length];
  const jitterX = ((hash % 19) - 9) * 2.2;
  const jitterY = (((hash >> 3) % 15) - 7) * 1.8;
  return { x: slot.x + jitterX, y: slot.y + jitterY, region: slot.region };
}

export const MapDashboardView: React.FC<SharedViewProps> = ({
  db,
  items,
  onOpenItem,
}) => {
  const { state, addDatabaseItem } = useWorkspace();
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const statusProp = db.properties.find((p) => p.type === 'status' || p.type === 'select');
  const numProp = db.properties.find((p) => p.type === 'number');
  const locationProp = db.properties.find(
    (p) =>
      p.type === 'text' &&
      /loc|city|place|region|country|site|hub|office/i.test(p.name)
  ) || db.properties.find((p) => p.type === 'text');

  const kpis = useMemo(() => {
    const total = items.length;
    let doneCount = 0;
    let activeCount = 0;
    let numSum = 0;
    let numCount = 0;

    for (const item of items) {
      if (statusProp) {
        const raw = item.propertyValues[statusProp.id];
        const opt = statusProp.options?.find((o) => o.id === raw || o.name === raw);
        const name = (opt?.name || String(raw || '')).toLowerCase();
        if (name.includes('done') || name.includes('complete') || name.includes('shipped')) {
          doneCount += 1;
        } else if (name.includes('progress') || name.includes('active') || name.includes('review')) {
          activeCount += 1;
        }
      }
      if (numProp) {
        const val = Number(resolveComputedValue(item, numProp, db, state));
        if (Number.isFinite(val)) {
          numSum += val;
          numCount += 1;
        }
      }
    }

    return {
      total,
      doneCount,
      donePct: total > 0 ? Math.round((doneCount / total) * 100) : 0,
      activeCount,
      avgNum: numCount > 0 ? Math.round(numSum / numCount) : null,
      numPropName: numProp?.name || 'Metric',
    };
  }, [items, statusProp, numProp, db, state]);

  const pins = useMemo(() => {
    return items.map((item, idx) => {
      const locRaw = locationProp ? String(item.propertyValues[locationProp.id] || '').trim() : '';
      const statusRaw = statusProp ? item.propertyValues[statusProp.id] : '';
      const statusOpt = statusProp?.options?.find((o) => o.id === statusRaw || o.name === statusRaw);
      const statusName = statusOpt?.name || (statusRaw ? String(statusRaw) : 'Active');
      const coords = resolvePinCoords(locRaw || item.title || `pin-${idx}`, idx);
      const isDone = /done|complete|shipped/i.test(statusName);
      const isActive = /progress|active|review/i.test(statusName);
      const color = isDone ? '#10B981' : isActive ? '#3B82F6' : '#8B5CF6';
      return {
        item,
        location: locRaw || coords.region,
        statusName,
        color,
        x: coords.x,
        y: coords.y,
      };
    });
  }, [items, locationProp, statusProp]);

  const hoveredPin = pins.find((p) => p.item.id === hoveredId) || null;

  return (
    <div className="space-y-3">
      {/* KPI Dashboard Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        <div className="rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#1C1C20] px-3.5 py-2.5">
          <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-[#9A9AA6]">
            <span>Total Records</span>
            <Layers className="w-3.5 h-3.5 text-neutral-400" />
          </div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-neutral-900 dark:text-[#ECECEF]">
            {kpis.total}
          </div>
        </div>
        <div className="rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#1C1C20] px-3.5 py-2.5">
          <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-[#9A9AA6]">
            <span>Completion</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
          </div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
            {kpis.donePct}%
          </div>
        </div>
        <div className="rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#1C1C20] px-3.5 py-2.5">
          <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-[#9A9AA6]">
            <span>In Progress</span>
            <TrendingUp className="w-3.5 h-3.5 text-blue-500" />
          </div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">
            {kpis.activeCount}
          </div>
        </div>
        <div className="rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#1C1C20] px-3.5 py-2.5">
          <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-[#9A9AA6]">
            <span className="truncate">Avg {kpis.numPropName}</span>
            <MapPin className="w-3.5 h-3.5 text-violet-500" />
          </div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-neutral-900 dark:text-[#ECECEF]">
            {kpis.avgNum !== null ? `${kpis.avgNum}` : `${pins.length} pins`}
          </div>
        </div>
      </div>

      {/* Interactive Map + Location Pin Directory */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-8 relative rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#121216] overflow-hidden min-h-[270px]">
          <svg
            viewBox="0 0 880 380"
            className="w-full h-full min-h-[270px] block"
            role="img"
            aria-label="Interactive Location Map"
          >
            {/* Graticule Grid */}
            {[76, 152, 228, 304].map((y) => (
              <line
                key={`lat-${y}`}
                x1="0"
                x2="880"
                y1={y}
                y2={y}
                stroke="currentColor"
                className="text-neutral-200/80 dark:text-[#232329]"
                strokeDasharray="3 4"
              />
            ))}
            {[110, 220, 330, 440, 550, 660, 770].map((x) => (
              <line
                key={`lon-${x}`}
                x1={x}
                x2={x}
                y1="0"
                y2="380"
                stroke="currentColor"
                className="text-neutral-200/80 dark:text-[#232329]"
                strokeDasharray="3 4"
              />
            ))}

            {/* Stylized Continents */}
            <g className="fill-neutral-200/80 dark:fill-[#1F1F26] stroke-neutral-300 dark:stroke-[#2D2D37]" strokeWidth="1.2">
              {/* North America */}
              <path d="M90,74 L218,62 L286,98 L272,164 L224,198 L178,204 L132,162 L94,122 Z" />
              {/* South America */}
              <path d="M236,216 L296,218 L342,262 L314,344 L268,354 L244,294 Z" />
              {/* Europe */}
              <path d="M398,74 L488,68 L526,112 L488,154 L416,154 L394,116 Z" />
              {/* Africa */}
              <path d="M408,166 L508,162 L564,218 L534,316 L474,332 L428,256 Z" />
              {/* Asia */}
              <path d="M518,70 L728,68 L792,138 L758,208 L684,234 L594,202 L530,152 Z" />
              {/* Oceania */}
              <path d="M694,268 L792,266 L812,324 L750,342 L696,314 Z" />
            </g>

            {/* Connecting Arcs between active pins */}
            {pins.length > 1 &&
              pins.slice(0, -1).map((p, i) => {
                const next = pins[i + 1];
                const mx = (p.x + next.x) / 2;
                const my = Math.min(p.y, next.y) - 26;
                return (
                  <path
                    key={`arc-${p.item.id}`}
                    d={`M ${p.x} ${p.y} Q ${mx} ${my} ${next.x} ${next.y}`}
                    fill="none"
                    stroke="var(--accent)"
                    strokeOpacity="0.28"
                    strokeWidth="1.4"
                    strokeDasharray="4 4"
                  />
                );
              })}

            {/* Interactive Pins */}
            {pins.map((pin) => {
              const isHot = hoveredId === pin.item.id;
              return (
                <g
                  key={pin.item.id}
                  transform={`translate(${pin.x}, ${pin.y})`}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredId(pin.item.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => onOpenItem(pin.item.id)}
                >
                  <circle
                    r={isHot ? 15 : 10}
                    fill={pin.color}
                    fillOpacity={isHot ? 0.25 : 0.14}
                  />
                  <circle
                    r={isHot ? 6.5 : 5}
                    fill={pin.color}
                    stroke="#FFFFFF"
                    strokeWidth="1.8"
                  />
                  <text
                    y={-11}
                    textAnchor="middle"
                    className="fill-neutral-700 dark:fill-[#ECECEF] text-[10px] font-medium select-none"
                  >
                    {(pin.item.title || 'Untitled').slice(0, 18)}
                  </text>
                </g>
              );
            })}
          </svg>

          {hoveredPin && (
            <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white/95 dark:bg-[#1C1C20]/95 backdrop-blur-sm px-3 py-2 shadow-lg text-xs">
              <div className="font-semibold text-neutral-900 dark:text-[#ECECEF]">
                {hoveredPin.item.icon && !hoveredPin.item.icon.startsWith('data:image')
                  ? `${hoveredPin.item.icon} `
                  : ''}
                {hoveredPin.item.title || 'Untitled'}
              </div>
              <div className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] flex items-center gap-2 mt-0.5">
                <span>{hoveredPin.location}</span>
                <span>·</span>
                <span>{hoveredPin.statusName}</span>
              </div>
            </div>
          )}
        </div>

        {/* Right Pin Directory */}
        <div className="lg:col-span-4 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#161619] flex flex-col max-h-[290px]">
          <div className="px-3 py-2 border-b border-neutral-200 dark:border-[#27272E] flex items-center justify-between text-xs">
            <span className="font-semibold text-neutral-800 dark:text-[#ECECEF]">
              Pinned Locations ({pins.length})
            </span>
            <button
              type="button"
              onClick={() => {
                const id = addDatabaseItem(db.id);
                onOpenItem(id);
              }}
              className="inline-flex items-center gap-1 text-[11px] text-[var(--accent)] hover:underline font-medium"
            >
              <Plus className="w-3 h-3" /> Add
            </button>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-neutral-200/60 dark:divide-[#27272E]/60">
            {pins.length === 0 ? (
              <div className="p-6 text-center text-xs text-neutral-400">
                No items plotted yet.
              </div>
            ) : (
              pins.map((pin) => (
                <button
                  key={pin.item.id}
                  type="button"
                  onMouseEnter={() => setHoveredId(pin.item.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => onOpenItem(pin.item.id)}
                  className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 transition-colors ${
                    hoveredId === pin.item.id
                      ? 'bg-neutral-100 dark:bg-[#232329]'
                      : 'hover:bg-neutral-50 dark:hover:bg-[#1C1C20]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-neutral-900 dark:text-[#ECECEF] truncate flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: pin.color }}
                      />
                      <span className="truncate">{pin.item.title || 'Untitled'}</span>
                    </div>
                    <div className="text-[11px] text-neutral-500 dark:text-[#9A9AA6] truncate pl-3.5">
                      {pin.location}
                    </div>
                  </div>
                  <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-[#232329] text-neutral-600 dark:text-[#9A9AA6] shrink-0">
                    {pin.statusName}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

