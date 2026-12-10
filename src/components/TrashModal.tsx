import React, { useMemo, useState } from 'react';
import { RotateCcw, Search, Trash2, X } from 'lucide-react';
import { useWorkspace } from '../store/WorkspaceContext';

export const TrashModal: React.FC = () => {
  const {
    state,
    trashOpen,
    setTrashOpen,
    restorePage,
    permanentlyDeletePage,
  } = useWorkspace();
  const [query, setQuery] = useState('');

  const trashed = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(state.pages)
      .filter((p) => p.isTrashed && (!q || p.title.toLowerCase().includes(q)))
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  }, [state.pages, query]);

  if (!trashOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      onClick={() => setTrashOpen(false)}
    >
      <div
        role="dialog"
        aria-label="Trash"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-neutral-200 dark:border-[#27272E]">
          <div className="flex items-center gap-2">
            <Trash2 className="w-4 h-4 text-neutral-400" />
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
              Trash ({trashed.length})
            </h3>
          </div>
          <button
            type="button"
            aria-label="Close trash"
            onClick={() => setTrashOpen(false)}
            className="p-1 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 border-b border-neutral-200/80 dark:border-[#27272E]">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter deleted pages..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-neutral-200 dark:border-[#27272E] bg-transparent text-neutral-900 dark:text-[#ECECEF] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          {trashed.length === 0 ? (
            <div className="py-12 text-center text-xs text-neutral-400">
              Trash is empty.
            </div>
          ) : (
            trashed.map((page) => (
              <div
                key={page.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg hover:bg-neutral-50 dark:hover:bg-[#232329]/60"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm shrink-0">
                    {page.icon && !page.icon.startsWith('data:image') ? page.icon : '📄'}
                  </span>
                  <span className="text-sm text-neutral-800 dark:text-[#ECECEF] truncate">
                    {page.title || 'Untitled'}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={`Restore ${page.title}`}
                    title="Restore page"
                    onClick={() => restorePage(page.id)}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded-md text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-[#2C2C34]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Restore
                  </button>
                  <button
                    type="button"
                    aria-label={`Permanently delete ${page.title}`}
                    title="Delete forever"
                    onClick={() => permanentlyDeletePage(page.id)}
                    className="p-1.5 rounded-md text-neutral-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
