import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Maximize2,
  PanelRight,
  Square,
  X,
} from 'lucide-react';
import { DatabaseProperty } from '../../types/workspace';
import { useWorkspace } from '../../store/WorkspaceContext';
import { PageHeader } from '../PageHeader';
import { BlockEditor } from '../editor/BlockEditor';
import { PropertyCell } from './PropertyCell';
import { FormulaEditorModal } from './FormulaEditorModal';

export const ItemPeekModal: React.FC = () => {
  const {
    state,
    closePeekPage,
    openPeekPage,
    navigateToPage,
    setPeekMode,
  } = useWorkspace();

  const [formulaProp, setFormulaProp] = useState<DatabaseProperty | null>(null);

  const page = state.peekPageId ? state.pages[state.peekPageId] : null;
  const db = page?.databaseId ? state.databases[page.databaseId] : null;

  const siblingIds = useMemo(() => {
    if (!db) return [];
    return Object.values(state.pages)
      .filter((p) => p.databaseId === db.id && !p.isTrashed)
      .map((p) => p.id);
  }, [db, state.pages]);

  const currentIdx = page ? siblingIds.indexOf(page.id) : -1;

  // Cmd/Ctrl + J / K for Next / Previous database item in Peek View
  useEffect(() => {
    if (!page || siblingIds.length < 2) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      if (e.key.toLowerCase() === 'j') {
        e.preventDefault();
        const nextIdx = (currentIdx + 1) % siblingIds.length;
        openPeekPage(siblingIds[nextIdx], db?.id);
      } else if (e.key.toLowerCase() === 'k' && e.shiftKey) {
        e.preventDefault();
        const prevIdx = (currentIdx - 1 + siblingIds.length) % siblingIds.length;
        openPeekPage(siblingIds[prevIdx], db?.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [page, siblingIds, currentIdx, openPeekPage, db?.id]);

  if (!page) return null;

  const effectivePeekMode = db?.openPagesIn || state.settings.peekMode;
  const isCenter = effectivePeekMode === 'center';

  return (
    <div
      className={`fixed inset-0 z-40 flex ${
        isCenter ? 'items-center justify-center bg-black/45 p-6' : 'justify-end bg-black/20'
      }`}
      onClick={closePeekPage}
    >
      <div
        role="dialog"
        aria-label={`Peek view for ${page.title}`}
        onClick={(e) => e.stopPropagation()}
        className={`flex flex-col bg-white dark:bg-[#161619] border-neutral-200 dark:border-[#27272E] shadow-2xl overflow-hidden ${
          isCenter
            ? 'w-full max-w-3xl h-[86vh] rounded-2xl border'
            : 'w-full max-w-2xl h-full border-l'
        }`}
      >
        {/* Peek Top Bar */}
        <div className="h-11 shrink-0 flex items-center justify-between px-3 border-b border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#1C1C20]/50">
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Close peek"
              onClick={closePeekPage}
              className="p-1.5 rounded hover:bg-neutral-200 dark:hover:bg-[#232329] text-neutral-500"
            >
              <X className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Open as full page"
              title="Open as Full Page"
              onClick={() => navigateToPage(page.id)}
              className="p-1.5 rounded hover:bg-neutral-200 dark:hover:bg-[#232329] text-neutral-500"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <div className="flex items-center gap-0.5 ml-1 pl-2 border-l border-neutral-200 dark:border-[#27272E]">
              <button
                type="button"
                aria-label="Side peek mode"
                title="Side Peek"
                onClick={() => setPeekMode('side')}
                className={`p-1 rounded ${
                  !isCenter ? 'bg-neutral-200 dark:bg-neutral-700 text-neutral-900 dark:text-white' : 'text-neutral-400'
                }`}
              >
                <PanelRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Center peek mode"
                title="Center Peek"
                onClick={() => setPeekMode('center')}
                className={`p-1 rounded ${
                  isCenter ? 'bg-neutral-200 dark:bg-neutral-700 text-neutral-900 dark:text-white' : 'text-neutral-400'
                }`}
              >
                <Square className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {siblingIds.length > 1 && (
            <div className="flex items-center gap-1 text-xs text-neutral-500">
              <span className="font-mono tabular-nums mr-1">
                {currentIdx + 1} / {siblingIds.length}
              </span>
              <button
                type="button"
                aria-label="Previous item"
                title="Previous item"
                onClick={() => {
                  const prevIdx = (currentIdx - 1 + siblingIds.length) % siblingIds.length;
                  openPeekPage(siblingIds[prevIdx], db?.id);
                }}
                className="p-1 rounded hover:bg-neutral-200 dark:hover:bg-[#232329]"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next item"
                title="Next item (Cmd/Ctrl + J)"
                onClick={() => {
                  const nextIdx = (currentIdx + 1) % siblingIds.length;
                  openPeekPage(siblingIds[nextIdx], db?.id);
                }}
                className="p-1 rounded hover:bg-neutral-200 dark:hover:bg-[#232329]"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Peek Scrollable Body */}
        <div className="flex-1 overflow-y-auto">
          <PageHeader page={page} compact />

          {/* Database Item Properties Panel */}
          {db && (
            <div className="px-6 pb-4">
              <div className="rounded-xl border border-neutral-200/80 dark:border-[#27272E] divide-y divide-neutral-100 dark:divide-neutral-800/80 bg-neutral-50/40 dark:bg-[#1C1C20]/30">
                {db.properties
                  .filter((p) => p.type !== 'title')
                  .map((prop) => (
                    <div
                      key={prop.id}
                      className="grid grid-cols-12 items-center px-3.5 py-2 text-xs gap-2"
                    >
                      <span className="col-span-4 text-neutral-500 dark:text-[#9A9AA6] truncate">
                        {prop.name}
                      </span>
                      <div className="col-span-8 min-w-0">
                        <PropertyCell
                          page={page}
                          prop={prop}
                          db={db}
                          onOpenPage={(pid) => openPeekPage(pid)}
                          onOpenFormulaEditor={(fp) => setFormulaProp(fp)}
                        />
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* Full Block Editor Body */}
          <div className="px-6 pt-2 border-t border-neutral-200/60 dark:border-[#27272E]/60">
            <BlockEditor page={page} />
          </div>
        </div>
      </div>

      {formulaProp && db && (
        <FormulaEditorModal db={db} prop={formulaProp} onClose={() => setFormulaProp(null)} />
      )}
    </div>
  );
};
