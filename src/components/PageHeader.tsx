import React, { useRef, useState } from 'react';
import { Image as ImageIcon, Smile, Upload, X, MoveVertical } from 'lucide-react';
import { Page } from '../types/workspace';
import { useWorkspace } from '../store/WorkspaceContext';
import { compressImageToBase64 } from '../utils/id';
import { FluentEmoji } from './FluentEmoji';
import { FluentEmojiPicker } from './FluentEmojiPicker';

const COVER_PRESETS = [
  { name: 'Slate Depth', value: 'linear-gradient(135deg, #0f172a 0%, #334155 100%)' },
  { name: 'Cobalt Dusk', value: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)' },
  { name: 'Forest Mist', value: 'linear-gradient(135deg, #064e3b 0%, #059669 100%)' },
  { name: 'Indigo Night', value: 'linear-gradient(135deg, #312e81 0%, #6d28d9 100%)' },
  { name: 'Amber Dusk', value: 'linear-gradient(135deg, #78350f 0%, #d97706 100%)' },
  { name: 'Rose Stone', value: 'linear-gradient(135deg, #881337 0%, #e11d48 100%)' },
  { name: 'Warm Sand', value: '#e7e5e4' },
  { name: 'Graphite', value: '#27272a' },
];

interface PageHeaderProps {
  page: Page;
  compact?: boolean;
}

export const PageHeader: React.FC<PageHeaderProps> = ({ page, compact = false }) => {
  const { updatePage } = useWorkspace();
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [coverPickerOpen, setCoverPickerOpen] = useState(false);
  const [repositioning, setRepositioning] = useState(false);

  const iconFileRef = useRef<HTMLInputElement>(null);
  const coverFileRef = useRef<HTMLInputElement>(null);

  const locked = page.style.locked;

  const handleIconUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressImageToBase64(file, 256, 0.85);
    updatePage(page.id, (p) => ({ ...p, icon: dataUrl }));
    setIconPickerOpen(false);
    e.target.value = '';
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressImageToBase64(file, 1600, 0.82);
    updatePage(page.id, (p) => ({ ...p, cover: dataUrl, coverPosition: 50 }));
    setCoverPickerOpen(false);
    e.target.value = '';
  };

  const isImageCover = page.cover.startsWith('data:image') || page.cover.startsWith('http');

  return (
    <div className="relative">
      {/* Cover / Banner */}
      {page.cover && (
        <div
          className={`group relative w-full ${compact ? 'h-32' : 'h-48'} overflow-hidden select-none border-b border-neutral-200/70 dark:border-[#27272E]/70`}
          style={!isImageCover ? { background: page.cover } : undefined}
        >
          {isImageCover && (
            <img
              src={page.cover}
              alt="Page cover"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
              style={{ objectPosition: `50% ${page.coverPosition ?? 50}%` }}
            />
          )}

          {!locked && (
            <div className="absolute right-4 bottom-3 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
              <button
                type="button"
                onClick={() => setCoverPickerOpen((v) => !v)}
                className="px-2.5 py-1 text-xs font-medium rounded-md bg-white/90 dark:bg-[#1C1C20]/90 text-neutral-800 dark:text-[#ECECEF] border border-neutral-200 dark:border-[#27272E] hover:bg-white dark:hover:bg-[#232329] shadow-sm"
              >
                Change cover
              </button>
              {isImageCover && (
                <button
                  type="button"
                  onClick={() => setRepositioning((v) => !v)}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md bg-white/90 dark:bg-[#1C1C20]/90 text-neutral-800 dark:text-[#ECECEF] border border-neutral-200 dark:border-[#27272E] hover:bg-white dark:hover:bg-[#232329] shadow-sm"
                >
                  <MoveVertical className="w-3 h-3" />
                  Reposition
                </button>
              )}
              <button
                type="button"
                aria-label="Remove cover"
                onClick={() => {
                  updatePage(page.id, (p) => ({ ...p, cover: '' }));
                  setRepositioning(false);
                }}
                className="p-1 rounded-md bg-white/90 dark:bg-[#1C1C20]/90 text-neutral-700 dark:text-[#ECECEF] border border-neutral-200 dark:border-[#27272E] hover:bg-white dark:hover:bg-[#232329] shadow-sm"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {repositioning && isImageCover && (
            <div className="absolute inset-x-0 bottom-12 flex justify-center z-20">
              <div className="flex items-center gap-3 px-4 py-2 rounded-lg bg-neutral-900/90 text-white text-xs shadow-lg border border-neutral-700">
                <span>Vertical Position</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={page.coverPosition ?? 50}
                  onChange={(e) =>
                    updatePage(page.id, (p) => ({ ...p, coverPosition: Number(e.target.value) }), false)
                  }
                  className="w-36 accent-[var(--accent)]"
                  aria-label="Cover vertical position"
                />
                <span className="font-mono tabular-nums w-8 text-right">{page.coverPosition ?? 50}%</span>
                <button
                  type="button"
                  onClick={() => setRepositioning(false)}
                  className="px-2 py-0.5 rounded bg-white text-neutral-900 font-medium"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Cover Picker Popover */}
      {coverPickerOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setCoverPickerOpen(false)} />
          <div className="absolute right-6 top-14 z-50 w-80 rounded-xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-xl p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-700 dark:text-[#ECECEF]">
                Cover Banner
              </span>
              <button
                type="button"
                onClick={() => coverFileRef.current?.click()}
                className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md bg-[var(--accent)] text-white hover:opacity-90"
              >
                <Upload className="w-3 h-3" />
                Upload Image
              </button>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {COVER_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  title={preset.name}
                  onClick={() => {
                    updatePage(page.id, (p) => ({ ...p, cover: preset.value }));
                    setCoverPickerOpen(false);
                  }}
                  className="h-11 rounded-md border border-neutral-200 dark:border-[#27272E] hover:ring-2 hover:ring-[var(--accent)] transition-all"
                  style={{ background: preset.value }}
                />
              ))}
            </div>
            {page.cover && (
              <button
                type="button"
                onClick={() => {
                  updatePage(page.id, (p) => ({ ...p, cover: '' }));
                  setCoverPickerOpen(false);
                }}
                className="w-full py-1.5 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-md"
              >
                Remove cover
              </button>
            )}
          </div>
        </>
      )}

      <input
        ref={iconFileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleIconUpload}
      />
      <input
        ref={coverFileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleCoverUpload}
      />

      {/* Page Icon + Quick Controls + Title */}
      <div
        className={
          compact
            ? 'px-6 pt-5 pb-3'
            : page.isDatabasePage || page.style.fullWidth
            ? 'w-full px-8 sm:px-12 pt-8 pb-4'
            : 'w-full max-w-[860px] mx-auto px-10 sm:px-14 pt-8 pb-4'
        }
      >
        {/* Subtle hover actions for adding icon/cover */}
        {!locked && (
          <div className="flex items-center gap-2 mb-2 text-xs text-neutral-400 dark:text-[#666672]">
            {!page.icon && (
              <button
                type="button"
                onClick={() => setIconPickerOpen(true)}
                className="flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-neutral-100 dark:hover:bg-[#232329] hover:text-neutral-700 dark:hover:text-neutral-200 transition-colors"
              >
                <Smile className="w-3.5 h-3.5" />
                Add icon
              </button>
            )}
            {!page.cover && (
              <button
                type="button"
                onClick={() => setCoverPickerOpen(true)}
                className="flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-neutral-100 dark:hover:bg-[#232329] hover:text-neutral-700 dark:hover:text-neutral-200 transition-colors"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                Add cover
              </button>
            )}
          </div>
        )}

        <div className="flex items-start gap-3 relative">
          {page.icon && (
            <button
              type="button"
              disabled={locked}
              aria-label="Change page icon"
              data-testid="floating-page-icon"
              onClick={() => setIconPickerOpen((v) => !v)}
              className={`shrink-0 rounded-2xl bg-transparent border-0 shadow-none hover:bg-black/5 dark:hover:bg-white/5 transition-colors flex items-center justify-center ${
                page.cover && !compact
                  ? '-mt-12 w-[76px] h-[76px]'
                  : compact
                  ? 'w-12 h-12'
                  : 'w-[68px] h-[68px]'
              }`}
            >
              <FluentEmoji
                emoji={page.icon}
                size={page.cover && !compact ? 68 : compact ? 38 : 60}
                className="drop-shadow-[0_4px_12px_rgba(0,0,0,0.22)]"
              />
            </button>
          )}

          {/* 3D Animated Fluent Icon Picker Popover */}
          {iconPickerOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setIconPickerOpen(false)} />
              <div className="absolute left-0 top-12 z-50">
                <FluentEmojiPicker
                  allowImageUpload
                  onSelect={(val) => updatePage(page.id, (p) => ({ ...p, icon: val }))}
                  onRemove={page.icon ? () => updatePage(page.id, (p) => ({ ...p, icon: '' })) : undefined}
                  onClose={() => setIconPickerOpen(false)}
                />
              </div>
            </>
          )}
        </div>

        {/* Editable Page Title */}
        <input
          type="text"
          readOnly={locked}
          aria-label="Page title"
          value={page.title}
          placeholder="Untitled"
          onChange={(e) => updatePage(page.id, (p) => ({ ...p, title: e.target.value }), false)}
          onBlur={(e) => updatePage(page.id, (p) => ({ ...p, title: e.target.value }), true)}
          className={`w-full mt-2 bg-transparent font-bold tracking-tight text-neutral-900 dark:text-neutral-50 placeholder:text-neutral-300 dark:placeholder:text-neutral-600 focus:outline-none ${
            compact ? 'text-2xl' : 'text-[2.15rem] leading-tight'
          }`}
        />
      </div>
    </div>
  );
};
