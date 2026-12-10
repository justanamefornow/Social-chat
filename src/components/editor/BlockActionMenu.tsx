import React, { useState } from 'react';
import {
  ArrowRightCircle,
  Copy,
  Link,
  Palette,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { BLOCK_COLORS, Block, BlockColor, BlockType } from '../../types/workspace';
import { useWorkspace } from '../../store/WorkspaceContext';

const TURN_INTO_OPTIONS: {
  type: BlockType | 'child_page_convert' | 'inline_db_convert';
  label: string;
}[] = [
  { type: 'paragraph', label: 'Paragraph' },
  { type: 'heading_1', label: 'Heading 1' },
  { type: 'heading_2', label: 'Heading 2' },
  { type: 'heading_3', label: 'Heading 3' },
  { type: 'heading_4', label: 'Heading 4' },
  { type: 'bulleted_list', label: 'Bulleted List' },
  { type: 'numbered_list', label: 'Numbered List' },
  { type: 'todo', label: 'To-Do Checkbox' },
  { type: 'toggle', label: 'Toggle List' },
  { type: 'quote', label: 'Quote' },
  { type: 'callout', label: 'Callout' },
  { type: 'code', label: 'Code Block' },
  { type: 'button', label: 'Action Button' },
  { type: 'whiteboard', label: 'Whiteboard Canvas' },
  { type: 'inline_db_convert', label: 'Inline Database' },
  { type: 'child_page_convert', label: 'Child Page' },
];

interface BlockActionMenuProps {
  block: Block;
  pageId: string;
  position: { top: number; left: number };
  onClose: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onTurnInto: (type: BlockType | 'child_page_convert' | 'inline_db_convert') => void;
  onSetColor: (textColor?: BlockColor, bgColor?: BlockColor) => void;
  onMoveToPage: (targetPageId: string) => void;
}

export const BlockActionMenu: React.FC<BlockActionMenuProps> = ({
  block,
  pageId,
  position,
  onClose,
  onDelete,
  onDuplicate,
  onTurnInto,
  onSetColor,
  onMoveToPage,
}) => {
  const { state, showToast } = useWorkspace();
  const [sub, setSub] = useState<'none' | 'turn' | 'color' | 'move'>('none');

  const otherPages = Object.values(state.pages).filter(
    (p) => !p.isTrashed && !p.isDatabasePage && p.id !== pageId
  );

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div
        role="menu"
        aria-label="Block actions"
        className="fixed z-50 w-56 rounded-xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl p-1.5 text-sm"
        style={{
          top: Math.min(position.top, window.innerHeight - 310),
          left: Math.min(position.left, window.innerWidth - 260),
        }}
      >
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onDelete();
            onClose();
          }}
          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
        >
          <span className="flex items-center gap-2">
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </span>
          <span className="text-[11px] font-mono opacity-60">Del</span>
        </button>

        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onDuplicate();
            onClose();
          }}
          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
        >
          <span className="flex items-center gap-2">
            <Copy className="w-3.5 h-3.5" />
            Duplicate
          </span>
          <span className="text-[11px] font-mono text-neutral-400">⌘D</span>
        </button>

        <button
          type="button"
          role="menuitem"
          onClick={() => setSub((s) => (s === 'turn' ? 'none' : 'turn'))}
          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
        >
          <span className="flex items-center gap-2">
            <RefreshCw className="w-3.5 h-3.5" />
            Turn into
          </span>
          <span className="text-xs text-neutral-400">▸</span>
        </button>

        {sub === 'turn' && (
          <div className="my-1 ml-2 pl-2 border-l border-neutral-200 dark:border-[#27272E] max-h-44 overflow-y-auto space-y-0.5">
            {TURN_INTO_OPTIONS.map((opt) => (
              <button
                key={opt.type}
                type="button"
                onClick={() => {
                  onTurnInto(opt.type);
                  onClose();
                }}
                className={`w-full text-left px-2 py-1 text-xs rounded hover:bg-neutral-100 dark:hover:bg-[#232329] ${
                  block.type === opt.type
                    ? 'font-semibold text-[var(--accent)]'
                    : 'text-neutral-700 dark:text-neutral-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          role="menuitem"
          onClick={() => setSub((s) => (s === 'color' ? 'none' : 'color'))}
          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
        >
          <span className="flex items-center gap-2">
            <Palette className="w-3.5 h-3.5" />
            Color
          </span>
          <span className="text-xs text-neutral-400">▸</span>
        </button>

        {sub === 'color' && (
          <div className="my-1 p-2 rounded-lg bg-neutral-50 dark:bg-[#1C1C20] space-y-2">
            <div>
              <div className="text-[10px] font-medium text-neutral-400 mb-1">Text</div>
              <div className="grid grid-cols-5 gap-1">
                {BLOCK_COLORS.map((c) => (
                  <button
                    key={`t_${c}`}
                    type="button"
                    title={`${c} text`}
                    onClick={() => {
                      onSetColor(c, undefined);
                      onClose();
                    }}
                    className={`h-6 rounded border text-xs font-semibold flex items-center justify-center ${
                      block.properties.textColor === c
                        ? 'border-[var(--accent)]'
                        : 'border-neutral-200 dark:border-[#27272E]'
                    }`}
                  >
                    <span className={`blk-text-${c}`}>A</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-medium text-neutral-400 mb-1">Background</div>
              <div className="grid grid-cols-5 gap-1">
                {BLOCK_COLORS.map((c) => (
                  <button
                    key={`b_${c}`}
                    type="button"
                    title={`${c} background`}
                    onClick={() => {
                      onSetColor(undefined, c);
                      onClose();
                    }}
                    className={`h-6 rounded border blk-bg-${c} ${
                      block.properties.bgColor === c
                        ? 'border-[var(--accent)]'
                        : 'border-neutral-200 dark:border-[#27272E]'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        <button
          type="button"
          role="menuitem"
          onClick={() => {
            const link = `#page/${pageId}/block/${block.id}`;
            navigator.clipboard?.writeText(link).catch(() => {});
            showToast('Block link copied');
            onClose();
          }}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
        >
          <Link className="w-3.5 h-3.5" />
          Copy block link
        </button>

        <button
          type="button"
          role="menuitem"
          onClick={() => setSub((s) => (s === 'move' ? 'none' : 'move'))}
          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-neutral-700 dark:text-[#ECECEF] hover:bg-neutral-100 dark:hover:bg-[#232329]"
        >
          <span className="flex items-center gap-2">
            <ArrowRightCircle className="w-3.5 h-3.5" />
            Move to
          </span>
          <span className="text-xs text-neutral-400">▸</span>
        </button>

        {sub === 'move' && (
          <div className="my-1 ml-2 pl-2 border-l border-neutral-200 dark:border-[#27272E] max-h-36 overflow-y-auto space-y-0.5">
            {otherPages.length === 0 ? (
              <div className="px-2 py-1 text-xs text-neutral-400">No other pages</div>
            ) : (
              otherPages.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onMoveToPage(p.id);
                    onClose();
                  }}
                  className="w-full text-left px-2 py-1 text-xs rounded hover:bg-neutral-100 dark:hover:bg-[#232329] text-neutral-700 dark:text-neutral-300 truncate"
                >
                  {p.icon && !p.icon.startsWith('data:image') ? p.icon : '📄'} {p.title}
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </>
  );
};
