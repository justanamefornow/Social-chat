import React, { useMemo, useRef, useState } from 'react';
import { Search, Upload, X } from 'lucide-react';
import {
  FLUENT_EMOJI_CATEGORIES,
  FluentEmojiCategory,
  searchFluentEmojis,
} from '../data/fluentEmojis';
import { CustomEmoji } from '../types/workspace';
import { FluentEmoji } from './FluentEmoji';
import { compressImageToBase64 } from '../utils/id';

interface FluentEmojiPickerProps {
  onSelect: (emoji: string) => void;
  onClose?: () => void;
  /** Optional: allow uploading a custom compressed image icon */
  allowImageUpload?: boolean;
  /** Optional: allow removing an existing icon */
  onRemove?: () => void;
  /** Optional: show server custom emojis at top */
  customEmojis?: CustomEmoji[];
  /** Compact mode for inline reactions */
  compact?: boolean;
}

export const FluentEmojiPicker: React.FC<FluentEmojiPickerProps> = ({
  onSelect,
  onClose,
  allowImageUpload = false,
  onRemove,
  customEmojis = [],
  compact = false,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<FluentEmojiCategory | 'All'>('All');
  const fileRef = useRef<HTMLInputElement>(null);

  const items = useMemo(() => searchFluentEmojis(query, category), [query, category]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressImageToBase64(file, 256, 0.85);
    onSelect(dataUrl);
    onClose?.();
  };

  return (
    <div
      className={`${
        compact ? 'w-72' : 'w-80'
      } rounded-xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl overflow-hidden text-neutral-900 dark:text-[#ECECEF]`}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Search Bar */}
      <div className="p-2.5 border-b border-neutral-200/80 dark:border-[#27272E] flex items-center gap-2">
        <div className="flex-1 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-neutral-100 dark:bg-[#111113] border border-transparent focus-within:border-[var(--accent)]">
          <Search className="w-3.5 h-3.5 text-neutral-400 dark:text-[#666672] shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 3D Fluent emojis..."
            autoFocus
            className="flex-1 min-w-0 bg-transparent text-xs outline-none text-neutral-900 dark:text-[#ECECEF] placeholder:text-neutral-400 dark:placeholder:text-[#666672]"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery('')}
              className="text-neutral-400 hover:text-neutral-600 dark:hover:text-[#ECECEF]"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
        {allowImageUpload && (
          <button
            type="button"
            title="Upload custom icon image"
            onClick={() => fileRef.current?.click()}
            className="p-1.5 rounded-lg border border-neutral-200 dark:border-[#27272E] text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329] hover:text-neutral-900 dark:hover:text-[#ECECEF]"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={handleUpload}
          className="hidden"
        />
      </div>

      {/* Category Tabs */}
      {!query && (
        <div className="px-2 py-1.5 border-b border-neutral-200/70 dark:border-[#27272E] flex items-center gap-1 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setCategory('All')}
            className={`px-2 py-1 rounded-md text-[11px] font-medium shrink-0 transition-colors ${
              category === 'All'
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'text-neutral-500 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]'
            }`}
          >
            All
          </button>
          {FLUENT_EMOJI_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              title={cat.label}
              onClick={() => setCategory(cat.id)}
              className={`px-1.5 py-1 rounded-md text-[11px] font-medium shrink-0 inline-flex items-center gap-1 transition-colors ${
                category === cat.id
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-neutral-500 dark:text-[#9A9AA6] hover:bg-neutral-100 dark:hover:bg-[#232329]'
              }`}
            >
              <FluentEmoji emoji={cat.icon} size={15} />
              <span className="hidden sm:inline">{cat.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Server Custom Emojis (optional) */}
      {customEmojis.length > 0 && !query && category === 'All' && (
        <div className="px-2.5 pt-2 pb-1.5 border-b border-neutral-200/60 dark:border-[#27272E]">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-[#666672] mb-1">
            Space Emojis
          </div>
          <div className="flex flex-wrap gap-1">
            {customEmojis.map((em) => (
              <button
                key={em.id}
                type="button"
                title={`:${em.name}:`}
                onClick={() => {
                  onSelect(em.imageUrl || em.symbol);
                  onClose?.();
                }}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-[#232329] transition-colors"
              >
                <FluentEmoji emoji={em.imageUrl || em.symbol} size={22} />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Emoji Grid */}
      <div className={`${compact ? 'max-h-52' : 'max-h-64'} overflow-y-auto p-2`}>
        {items.length === 0 ? (
          <div className="py-8 text-center text-xs text-neutral-400 dark:text-[#666672]">
            No matching emojis found.
          </div>
        ) : (
          <div className="grid grid-cols-7 gap-1">
            {items.map((item) => (
              <button
                key={item.char}
                type="button"
                title={item.name}
                onClick={() => {
                  onSelect(item.char);
                  onClose?.();
                }}
                className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-[#232329] transition-transform hover:scale-110"
              >
                <FluentEmoji emoji={item.char} size={24} />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      {(onRemove || allowImageUpload) && (
        <div className="px-2.5 py-2 border-t border-neutral-200/80 dark:border-[#27272E] flex items-center justify-between text-[11px] bg-neutral-50/70 dark:bg-[#151518]">
          <span className="text-neutral-400 dark:text-[#666672]">
            3D Animated Fluent
          </span>
          {onRemove && (
            <button
              type="button"
              onClick={() => {
                onRemove();
                onClose?.();
              }}
              className="text-red-500 hover:underline font-medium"
            >
              Remove icon
            </button>
          )}
        </div>
      )}
    </div>
  );
};
