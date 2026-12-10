import React, { useRef, useState } from 'react';
import {
  Check,
  ExternalLink,
  Link2,
  Paperclip,
  Play,
  Plus,
  X,
} from 'lucide-react';
import {
  BlockColor,
  Database,
  DatabaseProperty,
  DateValue,
  FileAttachment,
  Page,
} from '../../types/workspace';
import { useWorkspace } from '../../store/WorkspaceContext';
import { evaluateRollup, getRawPropertyValue } from '../../engine/rollups';
import { evaluateFormula } from '../../engine/formulas';
import { readFileAsDataUrl, uid } from '../../utils/id';
import { FluentEmoji } from '../FluentEmoji';

const TAG_STYLE: Record<BlockColor, string> = {
  default: 'bg-neutral-100 text-neutral-700 dark:bg-[#232329] dark:text-[#ECECEF]',
  gray: 'bg-neutral-100 text-neutral-700 dark:bg-[#222228] dark:text-[#B4B4C0]',
  brown: 'bg-[#f4eeee] text-[#7c4f3b] dark:bg-[#271F1C] dark:text-[#C79A82]',
  orange: 'bg-[#fbecdd] text-[#b45b09] dark:bg-[#2B2017] dark:text-[#E29B65]',
  yellow: 'bg-[#fbf3db] text-[#9b6c1c] dark:bg-[#292517] dark:text-[#DEC16B]',
  green: 'bg-[#edf3ec] text-[#2e6b4a] dark:bg-[#17261E] dark:text-[#6FC293]',
  blue: 'bg-[#e7f3f8] text-[#1e5f87] dark:bg-[#172230] dark:text-[#7CB2ED]',
  purple: 'bg-[#f6f3f9] text-[#6d458a] dark:bg-[#231C30] dark:text-[#B494E8]',
  pink: 'bg-[#faf1f5] text-[#9c3269] dark:bg-[#2B1B24] dark:text-[#DF8CB4]',
  red: 'bg-[#fdebec] text-[#b03430] dark:bg-[#2C1A1C] dark:text-[#E58181]',
};

interface PropertyCellProps {
  page: Page;
  prop: DatabaseProperty;
  db: Database;
  compact?: boolean;
  onOpenPage?: (pageId: string) => void;
  onOpenFormulaEditor?: (prop: DatabaseProperty) => void;
}

export const PropertyCell: React.FC<PropertyCellProps> = ({
  page,
  prop,
  db,
  compact = false,
  onOpenPage,
  onOpenFormulaEditor,
}) => {
  const { state, updateItemProperty, runActions } = useWorkspace();
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [editingText, setEditingText] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const rawVal = getRawPropertyValue(page, prop, db);

  if (prop.type === 'title') {
    return (
      <div className="flex items-center gap-1.5 min-w-0 group/title">
        {page.icon && <FluentEmoji emoji={page.icon} size={16} />}
        {editingText ? (
          <input
            autoFocus
            type="text"
            value={page.title}
            onChange={(e) => updateItemProperty(page.id, prop.id, e.target.value)}
            onBlur={() => setEditingText(false)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === 'Escape') setEditingText(false);
            }}
            className="w-full bg-transparent text-sm font-medium text-neutral-900 dark:text-[#ECECEF] focus:outline-none border-b border-[var(--accent)]"
          />
        ) : (
          <button
            type="button"
            onClick={() => (onOpenPage ? onOpenPage(page.id) : setEditingText(true))}
            onDoubleClick={(e) => {
              e.stopPropagation();
              setEditingText(true);
            }}
            className="text-left text-sm font-medium text-neutral-900 dark:text-[#ECECEF] hover:underline truncate flex-1"
          >
            {page.title || 'Untitled'}
          </button>
        )}
      </div>
    );
  }

  if (prop.type === 'checkbox') {
    return (
      <label className="inline-flex items-center cursor-pointer">
        <input
          type="checkbox"
          aria-label={`${prop.name} for ${page.title}`}
          checked={Boolean(rawVal)}
          onChange={(e) => updateItemProperty(page.id, prop.id, e.target.checked)}
          className="w-4 h-4 rounded accent-[var(--accent)] cursor-pointer"
        />
      </label>
    );
  }

  if (prop.type === 'unique_id') {
    return (
      <span className="font-mono text-xs tabular-nums text-neutral-500 dark:text-[#9A9AA6]">
        {String(rawVal)}
      </span>
    );
  }

  if (prop.type === 'created_time' || prop.type === 'last_edited_time') {
    const formatted = rawVal ? new Date(String(rawVal)).toLocaleDateString() : '—';
    return (
      <span className="text-xs font-mono tabular-nums text-neutral-500 dark:text-[#9A9AA6]">
        {formatted}
      </span>
    );
  }

  if (prop.type === 'created_by' || prop.type === 'last_edited_by') {
    const currentUser = state.social ? state.social.users[state.social.currentUserId] : null;
    const resolvedName =
      rawVal && rawVal !== 'You'
        ? String(rawVal)
        : currentUser?.displayName || 'You';
    const initial = resolvedName.slice(0, 1).toUpperCase();
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-neutral-700 dark:text-[#ECECEF] truncate">
        <span className="w-4 h-4 rounded-full bg-neutral-200 dark:bg-[#232329] text-[10px] font-semibold flex items-center justify-center shrink-0 text-neutral-700 dark:text-[#ECECEF]">
          {initial}
        </span>
        <span className="truncate">{resolvedName}</span>
      </span>
    );
  }

  if (prop.type === 'person') {
    const selectedPeople: string[] = Array.isArray(rawVal)
      ? rawVal.map(String)
      : rawVal
      ? [String(rawVal)]
      : [];
    const availableUsers = state.social
      ? Object.values(state.social.users).filter((u) => !u.isBot)
      : [];
    const togglePerson = (personName: string) => {
      const exists = selectedPeople.includes(personName);
      const next = exists
        ? selectedPeople.filter((n) => n !== personName)
        : [...selectedPeople, personName];
      updateItemProperty(page.id, prop.id, next);
    };

    return (
      <div className="relative">
        <button
          type="button"
          onClick={() => setPopoverOpen((v) => !v)}
          className="flex flex-wrap items-center gap-1 min-h-[24px] w-full text-left rounded px-1 -mx-1 hover:bg-neutral-100/70 dark:hover:bg-[#232329]/70"
        >
          {selectedPeople.length === 0 ? (
            <span className="text-xs text-neutral-300 dark:text-neutral-600">Empty</span>
          ) : (
            selectedPeople.map((name) => (
              <span
                key={name}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-neutral-100 dark:bg-[#232329] text-neutral-800 dark:text-[#ECECEF] text-[11px] font-medium"
              >
                <span className="w-3.5 h-3.5 rounded-full bg-[var(--accent)] text-white text-[9px] font-bold flex items-center justify-center">
                  {name.slice(0, 1).toUpperCase()}
                </span>
                <span className="truncate max-w-[110px]">{name}</span>
              </span>
            ))
          )}
        </button>

        {popoverOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setPopoverOpen(false)} />
            <div className="absolute left-0 top-full mt-1 z-50 w-56 rounded-xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl p-2 space-y-1 text-xs">
              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                Assign People
              </div>
              {availableUsers.map((u) => {
                const picked = selectedPeople.includes(u.displayName);
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => togglePerson(u.displayName)}
                    className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-left transition-colors ${
                      picked
                        ? 'bg-[var(--accent-soft)] text-neutral-900 dark:text-[#ECECEF]'
                        : 'text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 rounded-full bg-neutral-200 dark:bg-[#27272E] text-[10px] font-semibold flex items-center justify-center shrink-0">
                        {u.displayName.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="truncate">{u.displayName}</span>
                    </span>
                    {picked && <Check className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />}
                  </button>
                );
              })}
              {selectedPeople.length > 0 && (
                <button
                  type="button"
                  onClick={() => updateItemProperty(page.id, prop.id, [])}
                  className="w-full mt-1 pt-1 border-t border-neutral-200 dark:border-[#27272E] text-[11px] text-neutral-400 hover:text-rose-500 text-center py-1"
                >
                  Clear people
                </button>
              )}
            </div>
          </>
        )}
      </div>
    );
  }

  if (prop.type === 'number') {
    const num = rawVal === undefined || rawVal === null || rawVal === '' ? null : Number(rawVal);
    const fmt = prop.numberFormat || 'plain';
    const max = prop.progressMax || 100;
    const pct = num !== null ? Math.max(0, Math.min(100, Math.round((num / max) * 100))) : 0;

    if (editingText) {
      return (
        <input
          autoFocus
          type="number"
          step="any"
          value={num ?? ''}
          onChange={(e) =>
            updateItemProperty(page.id, prop.id, e.target.value === '' ? '' : Number(e.target.value))
          }
          onBlur={() => setEditingText(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === 'Escape') setEditingText(false);
          }}
          className="w-full text-xs font-mono tabular-nums bg-transparent border-b border-[var(--accent)] text-neutral-900 dark:text-[#ECECEF] focus:outline-none"
        />
      );
    }

    return (
      <button
        type="button"
        onClick={() => setEditingText(true)}
        className="w-full text-left flex items-center gap-2 min-h-[22px] text-xs font-mono tabular-nums text-neutral-800 dark:text-[#ECECEF] hover:bg-neutral-100/70 dark:hover:bg-[#232329]/70 rounded px-1 -mx-1"
      >
        {num === null ? (
          <span className="text-neutral-300 dark:text-neutral-600">—</span>
        ) : fmt === 'currency' ? (
          <span>
            {prop.currencySymbol || '$'}
            {num.toLocaleString(undefined, { maximumFractionDigits: 2 })}
          </span>
        ) : fmt === 'percent' ? (
          <span>{num}%</span>
        ) : fmt === 'bar' ? (
          <span className="flex items-center gap-2 w-full">
            <span className="w-6 shrink-0">{num}</span>
            <span className="flex-1 h-1.5 rounded-full bg-neutral-200 dark:bg-neutral-700 overflow-hidden">
              <span
                className="block h-full rounded-full bg-[var(--accent)]"
                style={{ width: `${pct}%` }}
              />
            </span>
          </span>
        ) : fmt === 'ring' ? (
          <span className="flex items-center gap-1.5">
            <svg width="16" height="16" viewBox="0 0 20 20" className="shrink-0">
              <circle
                cx="10"
                cy="10"
                r="7.5"
                fill="none"
                stroke="currentColor"
                className="text-neutral-200 dark:text-neutral-700"
                strokeWidth="2.5"
              />
              <circle
                cx="10"
                cy="10"
                r="7.5"
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2.5"
                strokeDasharray={`${(pct / 100) * 47.1} 47.1`}
                transform="rotate(-90 10 10)"
              />
            </svg>
            <span>{num}</span>
          </span>
        ) : (
          <span>{num}</span>
        )}
      </button>
    );
  }

  if (prop.type === 'select' || prop.type === 'status') {
    const valStr = String(rawVal || '');
    const opt = prop.options?.find((o) => o.name === valStr);

    return (
      <div className="relative">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setPopoverOpen((v) => !v);
          }}
          className="text-left min-h-[22px] w-full flex items-center"
        >
          {valStr ? (
            <span
              className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium whitespace-nowrap ${
                TAG_STYLE[opt?.color || 'gray']
              }`}
            >
              {valStr}
            </span>
          ) : (
            <span className="text-xs text-neutral-300 dark:text-neutral-600">—</span>
          )}
        </button>

        {popoverOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setPopoverOpen(false)} />
            <div className="absolute left-0 top-full mt-1 z-50 w-44 rounded-lg bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-xl p-1 space-y-0.5">
              {(prop.options || []).map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => {
                    updateItemProperty(page.id, prop.id, o.name);
                    setPopoverOpen(false);
                  }}
                  className="w-full flex items-center justify-between px-2 py-1 rounded text-xs hover:bg-neutral-100 dark:hover:bg-[#232329]"
                >
                  <span className={`px-1.5 py-0.5 rounded font-medium ${TAG_STYLE[o.color]}`}>
                    {o.name}
                  </span>
                  {o.name === valStr && <Check className="w-3.5 h-3.5 text-[var(--accent)]" />}
                </button>
              ))}
              {valStr && (
                <button
                  type="button"
                  onClick={() => {
                    updateItemProperty(page.id, prop.id, '');
                    setPopoverOpen(false);
                  }}
                  className="w-full text-left px-2 py-1 text-xs text-neutral-400 hover:bg-neutral-100 dark:hover:bg-[#232329] rounded"
                >
                  Clear
                </button>
              )}
            </div>
          </>
        )}
      </div>
    );
  }

  if (prop.type === 'multi_select') {
    const selected: string[] = Array.isArray(rawVal) ? rawVal : [];

    return (
      <div className="relative">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setPopoverOpen((v) => !v);
          }}
          className="flex flex-wrap gap-1 items-center min-h-[22px] w-full text-left"
        >
          {selected.length > 0 ? (
            selected.map((name) => {
              const opt = prop.options?.find((o) => o.name === name);
              return (
                <span
                  key={name}
                  className={`px-1.5 py-0.5 rounded text-xs font-medium whitespace-nowrap ${
                    TAG_STYLE[opt?.color || 'gray']
                  }`}
                >
                  {name}
                </span>
              );
            })
          ) : (
            <span className="text-xs text-neutral-300 dark:text-neutral-600">—</span>
          )}
        </button>

        {popoverOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setPopoverOpen(false)} />
            <div className="absolute left-0 top-full mt-1 z-50 w-48 rounded-lg bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-xl p-1 space-y-0.5">
              {(prop.options || []).map((o) => {
                const active = selected.includes(o.name);
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => {
                      const next = active
                        ? selected.filter((x) => x !== o.name)
                        : [...selected, o.name];
                      updateItemProperty(page.id, prop.id, next);
                    }}
                    className="w-full flex items-center justify-between px-2 py-1 rounded text-xs hover:bg-neutral-100 dark:hover:bg-[#232329]"
                  >
                    <span className={`px-1.5 py-0.5 rounded font-medium ${TAG_STYLE[o.color]}`}>
                      {o.name}
                    </span>
                    {active && <Check className="w-3.5 h-3.5 text-[var(--accent)]" />}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    );
  }

  if (prop.type === 'date') {
    const dv: DateValue =
      rawVal && typeof rawVal === 'object'
        ? rawVal
        : rawVal
        ? { start: String(rawVal) }
        : { start: '' };

    return (
      <div className="relative">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setPopoverOpen((v) => !v);
          }}
          className="text-left text-xs font-mono tabular-nums text-neutral-700 dark:text-neutral-300 min-h-[22px] w-full hover:bg-neutral-100/70 dark:hover:bg-[#232329]/70 rounded px-1 -mx-1 whitespace-nowrap"
        >
          {dv.start ? (dv.end ? `${dv.start} → ${dv.end}` : dv.start) : <span className="text-neutral-300 dark:text-neutral-600">—</span>}
        </button>

        {popoverOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setPopoverOpen(false)} />
            <div className="absolute left-0 top-full mt-1 z-50 w-64 rounded-xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-xl p-3 space-y-2.5 text-xs">
              <div>
                <label className="block text-neutral-500 mb-1">Start Date</label>
                <input
                  type={dv.includeTime ? 'datetime-local' : 'date'}
                  value={dv.start || ''}
                  onChange={(e) =>
                    updateItemProperty(page.id, prop.id, { ...dv, start: e.target.value })
                  }
                  className="w-full px-2 py-1 rounded border border-neutral-200 dark:border-[#27272E] bg-transparent text-neutral-900 dark:text-[#ECECEF]"
                />
              </div>
              <div>
                <label className="block text-neutral-500 mb-1">End Date (optional range)</label>
                <input
                  type={dv.includeTime ? 'datetime-local' : 'date'}
                  value={dv.end || ''}
                  onChange={(e) =>
                    updateItemProperty(page.id, prop.id, { ...dv, end: e.target.value || undefined })
                  }
                  className="w-full px-2 py-1 rounded border border-neutral-200 dark:border-[#27272E] bg-transparent text-neutral-900 dark:text-[#ECECEF]"
                />
              </div>
              <label className="flex items-center justify-between pt-1">
                <span className="text-neutral-600 dark:text-neutral-300">Include time</span>
                <input
                  type="checkbox"
                  checked={Boolean(dv.includeTime)}
                  onChange={(e) =>
                    updateItemProperty(page.id, prop.id, {
                      ...dv,
                      includeTime: e.target.checked,
                      start: dv.start ? dv.start.slice(0, 10) : '',
                      end: dv.end ? dv.end.slice(0, 10) : undefined,
                    })
                  }
                  className="accent-[var(--accent)]"
                />
              </label>
              <div className="flex justify-between pt-1 border-t border-neutral-200 dark:border-[#27272E]">
                <button
                  type="button"
                  onClick={() => {
                    updateItemProperty(page.id, prop.id, { start: '' });
                    setPopoverOpen(false);
                  }}
                  className="text-red-500 hover:underline"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setPopoverOpen(false)}
                  className="font-medium text-[var(--accent)]"
                >
                  Done
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  if (prop.type === 'relation') {
    const linkedIds: string[] = Array.isArray(rawVal) ? rawVal : [];
    const targetDb = prop.relation ? state.databases[prop.relation.targetDatabaseId] : undefined;
    const candidateItems = targetDb
      ? Object.values(state.pages).filter(
          (p) => p.databaseId === targetDb.id && !p.isTrashed && p.id !== page.id
        )
      : [];

    return (
      <div className="relative">
        <div className="flex flex-wrap items-center gap-1 min-h-[22px]">
          {linkedIds.map((id) => {
            const linked = state.pages[id];
            if (!linked || linked.isTrashed) return null;
            return (
              <button
                key={id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenPage?.(linked.id);
                }}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs bg-neutral-100 dark:bg-[#232329] text-neutral-800 dark:text-[#ECECEF] hover:bg-neutral-200 dark:hover:bg-[#2C2C34] max-w-[160px] truncate"
              >
                <Link2 className="w-3 h-3 text-neutral-400 shrink-0" />
                <span className="truncate">{linked.title || 'Untitled'}</span>
              </button>
            );
          })}
          {!compact && (
            <button
              type="button"
              aria-label={`Link ${prop.name}`}
              onClick={(e) => {
                e.stopPropagation();
                setPopoverOpen((v) => !v);
              }}
              className="p-0.5 rounded text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#232329]"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {popoverOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setPopoverOpen(false)} />
            <div className="absolute left-0 top-full mt-1 z-50 w-60 max-h-56 overflow-y-auto rounded-lg bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-xl p-1.5 space-y-0.5">
              <div className="px-2 py-1 text-[11px] font-medium text-neutral-400">
                Link from {targetDb?.name || 'Database'}
                {prop.relation?.limit === 'single' ? ' (Max 1)' : ''}
              </div>
              {candidateItems.length === 0 ? (
                <div className="px-2 py-2 text-xs text-neutral-400">No items available</div>
              ) : (
                candidateItems.map((cand) => {
                  const isLinked = linkedIds.includes(cand.id);
                  return (
                    <button
                      key={cand.id}
                      type="button"
                      onClick={() => {
                        const next = isLinked
                          ? linkedIds.filter((x) => x !== cand.id)
                          : prop.relation?.limit === 'single'
                          ? [cand.id]
                          : [...linkedIds, cand.id];
                        updateItemProperty(page.id, prop.id, next);
                      }}
                      className="w-full flex items-center justify-between px-2 py-1.5 rounded text-xs text-left hover:bg-neutral-100 dark:hover:bg-[#232329] text-neutral-800 dark:text-[#ECECEF]"
                    >
                      <span className="truncate">
                        {cand.icon && !cand.icon.startsWith('data:image') ? `${cand.icon} ` : ''}
                        {cand.title || 'Untitled'}
                      </span>
                      {isLinked && <Check className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>
    );
  }

  if (prop.type === 'rollup') {
    const res = evaluateRollup(page, prop, db, state);
    if (res.isPercent && typeof res.numericValue === 'number') {
      return (
        <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-neutral-700 dark:text-[#ECECEF]">
          <span className="w-9 shrink-0">{res.display}</span>
          <span className="flex-1 h-1.5 rounded-full bg-neutral-200 dark:bg-neutral-700 overflow-hidden max-w-[70px]">
            <span
              className="block h-full rounded-full bg-emerald-600 dark:bg-emerald-500"
              style={{ width: `${Math.min(100, Math.max(0, res.numericValue))}%` }}
            />
          </span>
        </div>
      );
    }
    if (res.pageRefs && res.pageRefs.length > 0) {
      return (
        <div className="flex flex-wrap gap-1">
          {res.pageRefs.map((ref) => (
            <button
              key={ref.id}
              type="button"
              onClick={() => onOpenPage?.(ref.id)}
              className="text-xs underline text-neutral-700 dark:text-neutral-300 hover:text-[var(--accent)]"
            >
              {ref.title}
            </button>
          ))}
        </div>
      );
    }
    return (
      <span className="text-xs font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
        {res.display}
      </span>
    );
  }

  if (prop.type === 'formula') {
    const res = evaluateFormula(prop.formula?.expression || '', page, db, state);
    return (
      <div
        onClick={() => onOpenFormulaEditor?.(prop)}
        title={res.error ? res.error : 'Click to edit formula'}
        className={`min-h-[22px] flex items-center text-xs ${onOpenFormulaEditor ? 'cursor-pointer' : ''}`}
      >
        {res.type === 'error' ? (
          <span className="text-red-600 dark:text-red-400 font-mono truncate" title={res.error}>
            ⚠ {res.error}
          </span>
        ) : res.type === 'styled' && res.styled ? (
          <span
            className={`inline-flex items-center px-1.5 py-0.5 rounded whitespace-nowrap ${
              res.styled.bold ? 'font-semibold' : ''
            } ${res.styled.italic ? 'italic' : ''} ${
              res.styled.underline ? 'underline' : ''
            } ${res.styled.strikethrough ? 'line-through' : ''} ${
              res.styled.code ? 'font-mono' : ''
            } ${res.styled.color ? `blk-text-${res.styled.color}` : ''} ${
              res.styled.bgColor ? `blk-bg-${res.styled.bgColor}` : ''
            }`}
          >
            {res.styled.text}
          </span>
        ) : res.type === 'page_ref' && res.pageRefs ? (
          <div className="flex flex-wrap gap-1">
            {res.pageRefs.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenPage?.(r.id);
                }}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-[#232329] hover:underline text-neutral-800 dark:text-[#ECECEF]"
              >
                {r.title}
              </button>
            ))}
          </div>
        ) : res.type === 'boolean' ? (
          <span className="font-mono text-neutral-700 dark:text-neutral-300">
            {res.value ? '☑ True' : '☐ False'}
          </span>
        ) : (
          <span className="font-mono tabular-nums text-neutral-800 dark:text-[#ECECEF] truncate">
            {res.display || '—'}
          </span>
        )}
      </div>
    );
  }

  if (prop.type === 'button') {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          runActions(prop.button?.actions || [], { pageId: page.id, databaseId: db.id });
        }}
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#232329] text-neutral-800 dark:text-[#ECECEF] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors whitespace-nowrap"
      >
        <Play className="w-3 h-3" />
        <span>{prop.button?.label || prop.name}</span>
      </button>
    );
  }

  if (prop.type === 'files') {
    const files: FileAttachment[] = Array.isArray(rawVal) ? rawVal : [];
    return (
      <div className="flex flex-wrap items-center gap-1">
        {files.map((f) => (
          <span
            key={f.id}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-[#232329] text-xs text-neutral-700 dark:text-[#ECECEF]"
          >
            <a href={f.dataUrl} download={f.name} className="hover:underline truncate max-w-[100px]">
              {f.name}
            </a>
            <button
              type="button"
              aria-label={`Remove ${f.name}`}
              onClick={() =>
                updateItemProperty(
                  page.id,
                  prop.id,
                  files.filter((x) => x.id !== f.id)
                )
              }
              className="text-neutral-400 hover:text-red-500"
            >
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
        <button
          type="button"
          aria-label={`Attach file to ${prop.name}`}
          onClick={() => fileRef.current?.click()}
          className="p-1 rounded text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#232329]"
        >
          <Paperclip className="w-3.5 h-3.5" />
        </button>
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const dataUrl = await readFileAsDataUrl(file);
            updateItemProperty(page.id, prop.id, [
              ...files,
              { id: uid('file'), name: file.name, dataUrl, mimeType: file.type, size: file.size },
            ]);
            e.target.value = '';
          }}
        />
      </div>
    );
  }

  if (prop.type === 'url' || prop.type === 'email' || prop.type === 'phone') {
    const valStr = String(rawVal || '');
    if (editingText) {
      return (
        <input
          autoFocus
          type={prop.type === 'email' ? 'email' : prop.type === 'url' ? 'url' : 'tel'}
          value={valStr}
          onChange={(e) => updateItemProperty(page.id, prop.id, e.target.value)}
          onBlur={() => setEditingText(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === 'Escape') setEditingText(false);
          }}
          className="w-full text-xs bg-transparent border-b border-[var(--accent)] text-neutral-900 dark:text-[#ECECEF] focus:outline-none"
        />
      );
    }
    const href =
      prop.type === 'email'
        ? `mailto:${valStr}`
        : prop.type === 'phone'
        ? `tel:${valStr}`
        : valStr.startsWith('http')
        ? valStr
        : `https://${valStr}`;
    return (
      <div className="flex items-center gap-1 min-w-0 group/link">
        <button
          type="button"
          onClick={() => setEditingText(true)}
          className="text-left text-xs text-neutral-700 dark:text-neutral-300 truncate flex-1 hover:underline"
        >
          {valStr || <span className="text-neutral-300 dark:text-neutral-600">—</span>}
        </button>
        {valStr && (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${valStr}`}
            className="text-neutral-400 hover:text-[var(--accent)] shrink-0"
          >
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>
    );
  }

  // Default: Text
  const textStr = String(rawVal || '');
  if (editingText) {
    return (
      <input
        autoFocus
        type="text"
        value={textStr}
        onChange={(e) => updateItemProperty(page.id, prop.id, e.target.value)}
        onBlur={() => setEditingText(false)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === 'Escape') setEditingText(false);
        }}
        className="w-full text-xs bg-transparent border-b border-[var(--accent)] text-neutral-900 dark:text-[#ECECEF] focus:outline-none"
      />
    );
  }
  return (
    <button
      type="button"
      onClick={() => setEditingText(true)}
      className="w-full text-left text-xs text-neutral-700 dark:text-neutral-300 truncate min-h-[22px] hover:bg-neutral-100/70 dark:hover:bg-[#232329]/70 rounded px-1 -mx-1"
    >
      {textStr || <span className="text-neutral-300 dark:text-neutral-600">—</span>}
    </button>
  );
};
