import React, { useState } from 'react';
import {
  AtSign,
  Bold,
  Code,
  Italic,
  Link2,
  Palette,
  Sigma,
  Strikethrough,
  Underline,
} from 'lucide-react';
import { BLOCK_COLORS, BlockColor } from '../../types/workspace';
import { useWorkspace } from '../../store/WorkspaceContext';

const TEXT_HEX: Record<BlockColor, string> = {
  default: 'inherit',
  gray: '#787774',
  brown: '#9f6b53',
  orange: '#d9730d',
  yellow: '#cb912f',
  green: '#448361',
  blue: '#337ea9',
  purple: '#9065b0',
  pink: '#c14c8a',
  red: '#d44c47',
};

const BG_HEX: Record<BlockColor, string> = {
  default: 'transparent',
  gray: '#f1f1ef',
  brown: '#f4eeee',
  orange: '#fbecdd',
  yellow: '#fbf3db',
  green: '#edf3ec',
  blue: '#e7f3f8',
  purple: '#f6f3f9',
  pink: '#faf1f5',
  red: '#fdebec',
};

interface InlineToolbarProps {
  position: { top: number; left: number };
  onApplyFormat: (cmd: string, value?: string) => void;
  onClose: () => void;
}

export const InlineToolbar: React.FC<InlineToolbarProps> = ({
  position,
  onApplyFormat,
  onClose,
}) => {
  const { state, updateSettings } = useWorkspace();
  const [subPanel, setSubPanel] = useState<'none' | 'link' | 'color' | 'mention'>('none');
  const [linkUrl, setLinkUrl] = useState('');

  const pages = Object.values(state.pages).filter((p) => !p.isTrashed).slice(0, 12);

  return (
    <div
      role="toolbar"
      aria-label="Inline text formatting"
      onMouseDown={(e) => {
        // Keep text selection alive when clicking buttons
        if ((e.target as HTMLElement).tagName !== 'INPUT') {
          e.preventDefault();
        }
      }}
      className="fixed z-50 rounded-lg bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-xl p-1 flex flex-col gap-1"
      style={{
        top: Math.max(54, position.top - 48),
        left: Math.max(12, Math.min(position.left, window.innerWidth - 360)),
      }}
    >
      <div className="flex items-center gap-0.5">
        <button
          type="button"
          title="Bold (Cmd/Ctrl + B)"
          aria-label="Bold"
          onClick={() => onApplyFormat('bold')}
          className="p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-[#232329] text-neutral-700 dark:text-[#ECECEF]"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="Italic (Cmd/Ctrl + I)"
          aria-label="Italic"
          onClick={() => onApplyFormat('italic')}
          className="p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-[#232329] text-neutral-700 dark:text-[#ECECEF]"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="Underline (Cmd/Ctrl + U)"
          aria-label="Underline"
          onClick={() => onApplyFormat('underline')}
          className="p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-[#232329] text-neutral-700 dark:text-[#ECECEF]"
        >
          <Underline className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="Strikethrough (Cmd/Ctrl + Shift + S)"
          aria-label="Strikethrough"
          onClick={() => onApplyFormat('strikeThrough')}
          className="p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-[#232329] text-neutral-700 dark:text-[#ECECEF]"
        >
          <Strikethrough className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="Inline Code (Cmd/Ctrl + E)"
          aria-label="Inline code"
          onClick={() => onApplyFormat('inlineCode')}
          className="p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-[#232329] text-neutral-700 dark:text-[#ECECEF]"
        >
          <Code className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="Inline Equation (Cmd/Ctrl + Shift + E)"
          aria-label="Inline equation"
          onClick={() => onApplyFormat('inlineEquation')}
          className="p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-[#232329] text-neutral-700 dark:text-[#ECECEF]"
        >
          <Sigma className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-neutral-200 dark:bg-neutral-700 mx-0.5" />

        <button
          type="button"
          title="Link (Cmd/Ctrl + K)"
          aria-label="Add link"
          onClick={() => setSubPanel((p) => (p === 'link' ? 'none' : 'link'))}
          className={`p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-[#232329] ${
            subPanel === 'link' ? 'bg-neutral-100 dark:bg-[#232329] text-[var(--accent)]' : 'text-neutral-700 dark:text-[#ECECEF]'
          }`}
        >
          <Link2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="Color & Highlight"
          aria-label="Text color and highlight"
          onClick={() => setSubPanel((p) => (p === 'color' ? 'none' : 'color'))}
          className={`p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-[#232329] ${
            subPanel === 'color' ? 'bg-neutral-100 dark:bg-[#232329] text-[var(--accent)]' : 'text-neutral-700 dark:text-[#ECECEF]'
          }`}
        >
          <Palette className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="Mention page or date (@)"
          aria-label="Insert mention"
          onClick={() => setSubPanel((p) => (p === 'mention' ? 'none' : 'mention'))}
          className={`p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-[#232329] ${
            subPanel === 'mention' ? 'bg-neutral-100 dark:bg-[#232329] text-[var(--accent)]' : 'text-neutral-700 dark:text-[#ECECEF]'
          }`}
        >
          <AtSign className="w-3.5 h-3.5" />
        </button>
      </div>

      {subPanel === 'link' && (
        <div className="flex items-center gap-1.5 p-1.5 border-t border-neutral-200 dark:border-[#27272E]">
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://example.com"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && linkUrl.trim()) {
                onApplyFormat('createLink', linkUrl.trim());
                setLinkUrl('');
                setSubPanel('none');
              }
            }}
            className="text-xs px-2 py-1 rounded border border-neutral-300 dark:border-neutral-600 bg-transparent text-neutral-900 dark:text-[#ECECEF] w-48 focus:outline-none focus:border-[var(--accent)]"
          />
          <button
            type="button"
            onClick={() => {
              if (linkUrl.trim()) {
                onApplyFormat('createLink', linkUrl.trim());
                setLinkUrl('');
                setSubPanel('none');
              }
            }}
            className="px-2 py-1 text-xs rounded bg-[var(--accent)] text-white"
          >
            Apply
          </button>
        </div>
      )}

      {subPanel === 'color' && (
        <div className="p-2 border-t border-neutral-200 dark:border-[#27272E] space-y-2 w-60">
          <div>
            <div className="text-[11px] font-medium text-neutral-400 mb-1">Text Color</div>
            <div className="grid grid-cols-5 gap-1">
              {BLOCK_COLORS.map((c) => (
                <button
                  key={`it_${c}`}
                  type="button"
                  title={`${c} text`}
                  onClick={() => {
                    onApplyFormat('foreColor', TEXT_HEX[c]);
                    updateSettings((s) => ({ ...s, lastUsedTextColor: c }));
                    onClose();
                  }}
                  className="h-6 rounded border border-neutral-200 dark:border-[#27272E] flex items-center justify-center text-xs font-semibold hover:ring-1 hover:ring-[var(--accent)]"
                >
                  <span className={`blk-text-${c}`}>A</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-neutral-400 mb-1">Background Highlight</div>
            <div className="grid grid-cols-5 gap-1">
              {BLOCK_COLORS.map((c) => (
                <button
                  key={`ib_${c}`}
                  type="button"
                  title={`${c} highlight`}
                  onClick={() => {
                    onApplyFormat('hiliteColor', BG_HEX[c]);
                    updateSettings((s) => ({ ...s, lastUsedBgColor: c }));
                    onClose();
                  }}
                  className={`h-6 rounded border border-neutral-200 dark:border-[#27272E] hover:ring-1 hover:ring-[var(--accent)] blk-bg-${c}`}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {subPanel === 'mention' && (
        <div className="p-1.5 border-t border-neutral-200 dark:border-[#27272E] max-h-48 overflow-y-auto w-56 space-y-0.5">
          <button
            type="button"
            onClick={() => {
              const today = new Date().toISOString().slice(0, 10);
              onApplyFormat('insertMention', `@${today}`);
              onClose();
            }}
            className="w-full text-left px-2 py-1 text-xs rounded hover:bg-neutral-100 dark:hover:bg-[#232329] text-neutral-700 dark:text-[#ECECEF]"
          >
            📅 Today ({new Date().toISOString().slice(0, 10)})
          </button>
          <div className="text-[10px] font-medium text-neutral-400 px-2 pt-1">Link to Page</div>
          {pages.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                onApplyFormat('insertPageMention', `${p.id}|${p.icon || '📄'} ${p.title}`);
                onClose();
              }}
              className="w-full text-left px-2 py-1 text-xs rounded hover:bg-neutral-100 dark:hover:bg-[#232329] text-neutral-700 dark:text-[#ECECEF] truncate"
            >
              {p.icon && !p.icon.startsWith('data:image') ? p.icon : '📄'} {p.title}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
