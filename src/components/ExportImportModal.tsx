import React, { useRef, useState } from 'react';
import { Download, FileArchive, FileCode2, FileJson, Upload, X } from 'lucide-react';
import { useWorkspace } from '../store/WorkspaceContext';
import {
  filterWorkspaceForExport,
  generatePortableZipBundle,
  generateSingleFileHtmlSnapshot,
  triggerFileDownload,
} from '../utils/export';
import { markdownToBlocks } from '../engine/markdown';
import { WorkspaceState } from '../types/workspace';

export const ExportImportModal: React.FC = () => {
  const {
    state,
    exportOpen,
    setExportOpen,
    importWorkspaceState,
    createPage,
    updateSettings,
    showToast,
  } = useWorkspace();

  const [busy, setBusy] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const mdInputRef = useRef<HTMLInputElement>(null);

  if (!exportOpen) return null;

  const includeSocial = state.settings.exportIncludeSocial !== false;
  const privatePagesCount = Object.values(state.pages).filter(
    (p) => !p.isTrashed && !p.spaceId
  ).length;
  const serverPagesCount = Object.values(state.pages).filter(
    (p) => !p.isTrashed && Boolean(p.spaceId)
  ).length;
  const serverCount = state.social ? state.social.serverOrder.length : 0;
  const totalMessagesCount = state.social
    ? Object.values(state.social.messages).reduce((acc, list) => acc + list.length, 0)
    : 0;
  const activePagesCount = includeSocial
    ? privatePagesCount + serverPagesCount
    : privatePagesCount;
  const publicPagesCount = Object.values(state.pages).filter(
    (p) => !p.isTrashed && p.isPublic && (includeSocial || !p.spaceId)
  ).length;

  const handleHtmlExport = async () => {
    setBusy('html');
    try {
      const html = await generateSingleFileHtmlSnapshot(state);
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      triggerFileDownload(blob, '[Start Here].html');
      showToast(
        includeSocial
          ? 'Exported Full Platform [Start Here].html snapshot'
          : 'Exported Private OS Only [Start Here].html snapshot'
      );
    } finally {
      setBusy(null);
    }
  };

  const handleZipExport = async () => {
    setBusy('zip');
    try {
      const bytes = await generatePortableZipBundle(state);
      const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/zip' });
      triggerFileDownload(blob, 'folio-os-markdown-bundle.zip');
      showToast('Exported portable Markdown ZIP bundle');
    } finally {
      setBusy(null);
    }
  };

  const handleJsonExport = () => {
    const filtered = filterWorkspaceForExport(state);
    const blob = new Blob([JSON.stringify(filtered, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    triggerFileDownload(blob, 'folio-os-backup.json');
    showToast('Exported workspace JSON backup');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as WorkspaceState;
      if (!parsed || !parsed.pages || !parsed.settings) {
        throw new Error('Invalid Folio OS JSON workspace file.');
      }
      importWorkspaceState(parsed);
      setExportOpen(false);
    } catch (err: any) {
      setImportError(err?.message || 'Failed to parse JSON file.');
    }
    e.target.value = '';
  };

  const handleImportMarkdown = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = markdownToBlocks(text);
      const fallbackTitle = file.name.replace(/\.md$/i, '');
      createPage(null, {
        title: parsed.title || fallbackTitle,
        icon: parsed.frontmatter.icon || '📝',
        blocks: parsed.blocks,
      });
      showToast(`Imported "${parsed.title || fallbackTitle}"`);
      setExportOpen(false);
    } catch (err: any) {
      setImportError(err?.message || 'Failed to parse Markdown file.');
    }
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={() => setExportOpen(false)}
    >
      <div
        role="dialog"
        aria-label="Export and Import Workspace"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 dark:border-[#27272E]">
          <div className="flex items-center gap-2">
            <Download className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="text-base font-semibold text-neutral-900 dark:text-[#ECECEF]">
              Offline Export & Import
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close export modal"
            onClick={() => setExportOpen(false)}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#232329]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Export Scope Segmented Toggle: Full Platform vs Private OS Only */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-500 dark:text-[#9A9AA6]">
                Export Scope
              </span>
              <span className="text-[11px] font-mono tabular-nums text-neutral-400">
                {includeSocial
                  ? `${activePagesCount} pages · ${serverCount} servers · ${totalMessagesCount} messages`
                  : `${privatePagesCount} private pages only`}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-neutral-100 dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E]">
              <button
                type="button"
                onClick={() => updateSettings((s) => ({ ...s, exportIncludeSocial: true }))}
                className={`py-2 px-3 rounded-lg text-xs font-medium transition-colors ${
                  includeSocial
                    ? 'bg-white dark:bg-[#23232a] text-neutral-900 dark:text-white shadow-xs'
                    : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
                }`}
              >
                Full Platform (Private + Social)
              </button>
              <button
                type="button"
                onClick={() => updateSettings((s) => ({ ...s, exportIncludeSocial: false }))}
                className={`py-2 px-3 rounded-lg text-xs font-medium transition-colors ${
                  !includeSocial
                    ? 'bg-white dark:bg-[#23232a] text-neutral-900 dark:text-white shadow-xs'
                    : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
                }`}
              >
                Private OS Only
              </button>
            </div>
          </div>

          {state.settings.exportOnlyPublic && (
            <div className="px-3.5 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
              Privacy filter active: exporting {publicPagesCount} of {activePagesCount} pages (Public only).
            </div>
          )}

          {/* Export Options */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-neutral-500 dark:text-[#9A9AA6]">
              Export Modes
            </h3>

            <button
              type="button"
              disabled={busy !== null}
              onClick={handleHtmlExport}
              className="w-full flex items-start gap-3.5 p-3.5 rounded-xl border border-neutral-200 dark:border-[#27272E] hover:border-[var(--accent)] text-left transition-colors"
            >
              <FileCode2 className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
                  {busy === 'html'
                    ? 'Bundling snapshot...'
                    : 'Mode 1 — Single-File Offline Snapshot ([Start Here].html)'}
                </div>
                <p className="text-xs text-neutral-500 dark:text-[#9A9AA6] mt-0.5">
                  One self-contained HTML file embedding the workspace JSON inside{' '}
                  <code className="font-mono text-[11px]">#workspace-bootstrap</code>. Double-click offline on any device.
                </p>
              </div>
            </button>

            <button
              type="button"
              disabled={busy !== null}
              onClick={handleZipExport}
              className="w-full flex items-start gap-3.5 p-3.5 rounded-xl border border-neutral-200 dark:border-[#27272E] hover:border-[var(--accent)] text-left transition-colors"
            >
              <FileArchive className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
                  {busy === 'zip'
                    ? 'Generating ZIP...'
                    : 'Mode 2 — Portable Markdown ZIP Bundle (.zip)'}
                </div>
                <p className="text-xs text-neutral-500 dark:text-[#9A9AA6] mt-0.5">
                  Exports <code className="font-mono text-[11px]">[Start Here].html</code>, hierarchical{' '}
                  <code className="font-mono text-[11px]">/pages/*.md</code>
                  {includeSocial ? (
                    <>
                      , <code className="font-mono text-[11px]">/spaces/*.md</code>, and{' '}
                      <code className="font-mono text-[11px]">/social/social-archive.json</code>
                    </>
                  ) : (
                    <>
                      {' '}and <code className="font-mono text-[11px]">/system/schema.json</code>
                    </>
                  )}
                  .
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={handleJsonExport}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-[#27272E] hover:bg-neutral-50 dark:hover:bg-[#232329]/50 text-xs font-medium text-neutral-700 dark:text-[#ECECEF] transition-colors"
            >
              <span className="flex items-center gap-2">
                <FileJson className="w-4 h-4 text-neutral-400" />
                Download raw workspace backup (.json)
              </span>
              <span className="font-mono tabular-nums text-neutral-400">
                {activePagesCount} pages
              </span>
            </button>
          </div>

          {/* Import Options */}
          <div className="pt-4 border-t border-neutral-200 dark:border-[#27272E] space-y-2.5">
            <h3 className="text-xs font-semibold text-neutral-500 dark:text-[#9A9AA6]">
              Import Into Workspace
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => mdInputRef.current?.click()}
                className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-[#27272E] text-xs font-medium text-neutral-800 dark:text-[#ECECEF] hover:bg-neutral-50 dark:hover:bg-[#232329] transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                Import Markdown (.md)
              </button>
              <button
                type="button"
                onClick={() => jsonInputRef.current?.click()}
                className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-[#27272E] text-xs font-medium text-neutral-800 dark:text-[#ECECEF] hover:bg-neutral-50 dark:hover:bg-[#232329] transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                Restore JSON Backup (.json)
              </button>
            </div>
            {importError && (
              <p className="text-xs text-red-600 dark:text-red-400">{importError}</p>
            )}
            <input
              ref={mdInputRef}
              type="file"
              accept=".md,.markdown,.txt"
              className="hidden"
              onChange={handleImportMarkdown}
            />
            <input
              ref={jsonInputRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={handleImportJson}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
