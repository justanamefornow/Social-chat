import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Database as DatabaseIcon,
  FileText,
  GripVertical,
  Image as ImageIcon,
  Play,
  Plus,
  RefreshCw,
  Settings,
  Upload,
} from 'lucide-react';
import { Block, BlockColor, BlockType, Page } from '../../types/workspace';
import { useWorkspace } from '../../store/WorkspaceContext';
import {
  createBlock,
  deleteBlockFromTree,
  dropBlock,
  DropPosition,
  duplicateBlockInTree,
  extractHeadings,
  findBlockById,
  hasAnyClosedToggle,
  indentBlock,
  insertBlockAfter,
  moveBlockVertically,
  outdentBlock,
  setAllTogglesOpen,
  updateBlockInTree,
} from '../../engine/blocks';
import { compressImageToBase64, readFileAsDataUrl, stripHtml, uid } from '../../utils/id';
import { RichEditable } from './RichEditable';
import { SlashCommandItem, SlashMenu } from './SlashMenu';
import { InlineToolbar } from './InlineToolbar';
import { BlockActionMenu } from './BlockActionMenu';
import { MathDisplay } from './MathRenderer';
import { ButtonBlockEditor } from './ButtonBlockEditor';
import { FluentEmoji } from '../FluentEmoji';
import { FluentEmojiPicker } from '../FluentEmojiPicker';

const WhiteboardBlock = React.lazy(() =>
  import('./WhiteboardBlock').then((m) => ({ default: m.WhiteboardBlock }))
);
const DatabaseView = React.lazy(() =>
  import('../database/DatabaseView').then((m) => ({ default: m.DatabaseView }))
);

const CODE_LANGUAGES = [
  'typescript',
  'javascript',
  'python',
  'sql',
  'json',
  'html',
  'css',
  'bash',
  'markdown',
  'rust',
];

interface BlockEditorProps {
  page: Page;
}

export const BlockEditor: React.FC<BlockEditorProps> = ({ page }) => {
  const {
    state,
    updatePageBlocks,
    updatePage,
    createPage,
    navigateToPage,
    createDatabase,
    createSyncedBlockGroup,
    updateSyncedBlock,
    runActions,
    showToast,
  } = useWorkspace();

  const locked = page.style.locked;
  const [focusedBlockId, setFocusedBlockId] = useState<string | null>(null);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [selectedBlockIds, setSelectedBlockIds] = useState<string[]>([]);

  const [slashState, setSlashState] = useState<{
    blockId: string;
    query: string;
    position: { top: number; left: number };
  } | null>(null);

  const [actionMenuState, setActionMenuState] = useState<{
    blockId: string;
    position: { top: number; left: number };
  } | null>(null);

  const [inlineBar, setInlineBar] = useState<{ top: number; left: number } | null>(null);
  const [dragState, setDragState] = useState<{
    sourceId: string;
    targetId: string | null;
    position: DropPosition | null;
  }>({ sourceId: '', targetId: null, position: null });

  const [editingButtonBlockId, setEditingButtonBlockId] = useState<string | null>(null);
  const [editingEquationId, setEditingEquationId] = useState<string | null>(null);
  const [linkDbPickerBlockId, setLinkDbPickerBlockId] = useState<string | null>(null);
  const [calloutIconPickerId, setCalloutIconPickerId] = useState<string | null>(null);
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);

  const editorRootRef = useRef<HTMLDivElement>(null);

  const headings = useMemo(() => extractHeadings(page.blocks), [page.blocks]);

  const setBlocks = useCallback(
    (next: Block[], recordHistory = true) => {
      const safeNext =
        next.length > 0 ? next : [createBlock('paragraph', page.id, '')];
      updatePageBlocks(page.id, safeNext, recordHistory);
    },
    [page.id, updatePageBlocks]
  );

  // Floating Inline Formatting Toolbar on text selection inside editor
  useEffect(() => {
    const handleSelectionChange = () => {
      if (locked) {
        setInlineBar(null);
        return;
      }
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.toString().trim()) {
        setInlineBar(null);
        return;
      }
      const anchor = sel.anchorNode;
      if (!anchor || !editorRootRef.current?.contains(anchor)) {
        setInlineBar(null);
        return;
      }
      const range = sel.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      if (rect.width > 0) {
        setInlineBar({ top: rect.top, left: rect.left });
      }
    };

    document.addEventListener('selectionchange', handleSelectionChange);
    return () => document.removeEventListener('selectionchange', handleSelectionChange);
  }, [locked]);

  // Global block-level keyboard shortcuts (Expand/collapse all toggles, move selected block, duplicate)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (locked) return;
      const mod = e.metaKey || e.ctrlKey;

      // Cmd/Ctrl + Option + T -> expand/collapse all toggles
      if (mod && e.altKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        const shouldOpen = hasAnyClosedToggle(page.blocks);
        setBlocks(setAllTogglesOpen(page.blocks, shouldOpen));
        return;
      }

      if (selectedBlockIds.length > 0 && (e.key === 'Backspace' || e.key === 'Delete')) {
        const active = document.activeElement as HTMLElement | null;
        if (!active?.isContentEditable && active?.tagName !== 'INPUT' && active?.tagName !== 'TEXTAREA') {
          e.preventDefault();
          let next = page.blocks;
          for (const id of selectedBlockIds) {
            next = deleteBlockFromTree(next, id);
          }
          setBlocks(next);
          setSelectedBlockIds([]);
          setSelectedBlockId(null);
          return;
        }
      }

      if (e.key === 'Escape' && selectedBlockIds.length > 0) {
        setSelectedBlockIds([]);
        return;
      }

      if (selectedBlockId) {
        if (mod && e.shiftKey && e.key === 'ArrowUp') {
          e.preventDefault();
          setBlocks(moveBlockVertically(page.blocks, selectedBlockId, 'up'));
          return;
        }
        if (mod && e.shiftKey && e.key === 'ArrowDown') {
          e.preventDefault();
          setBlocks(moveBlockVertically(page.blocks, selectedBlockId, 'down'));
          return;
        }
        if (e.key === 'Backspace' || e.key === 'Delete') {
          const active = document.activeElement as HTMLElement | null;
          if (!active?.isContentEditable && active?.tagName !== 'INPUT' && active?.tagName !== 'TEXTAREA') {
            e.preventDefault();
            setBlocks(deleteBlockFromTree(page.blocks, selectedBlockId));
            setSelectedBlockId(null);
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [locked, page.blocks, selectedBlockId, selectedBlockIds, setBlocks]);

  const applyInlineFormat = (cmd: string, value?: string) => {
    if (cmd === 'inlineCode') {
      const sel = window.getSelection()?.toString() || '';
      if (sel) {
        document.execCommand(
          'insertHTML',
          false,
          `<code class="px-1 py-0.5 rounded bg-neutral-100 dark:bg-[#232329] font-mono text-[0.88em]">${sel.replace(/</g, '&lt;')}</code>`
        );
      }
    } else if (cmd === 'inlineEquation') {
      const sel = window.getSelection()?.toString() || 'x^2';
      document.execCommand(
        'insertHTML',
        false,
        `<span class="font-serif italic px-1 py-0.5 rounded bg-neutral-100 dark:bg-[#232329]">${sel.replace(/</g, '&lt;')}</span>`
      );
    } else if (cmd === 'insertMention' && value) {
      document.execCommand(
        'insertHTML',
        false,
        `<span class="px-1 py-0.5 rounded bg-neutral-100 dark:bg-[#232329] font-mono text-xs text-neutral-600 dark:text-neutral-300">${value}</span>&nbsp;`
      );
    } else if (cmd === 'insertPageMention' && value) {
      const [pid, label] = value.split('|');
      document.execCommand(
        'insertHTML',
        false,
        `<span data-page-mention="${pid}" class="px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-[#232329] text-neutral-900 dark:text-[#ECECEF] underline cursor-pointer">${label}</span>&nbsp;`
      );
    } else {
      document.execCommand(cmd, false, value);
    }

    // Sync active contentEditable back to store
    const active = document.activeElement as HTMLElement | null;
    const bid = active?.getAttribute('data-block-editable');
    if (bid && active) {
      setBlocks(
        updateBlockInTree(page.blocks, bid, (b) => ({ ...b, content: active.innerHTML }))
      );
    }
  };

  const handleTurnInto = (
    blockId: string,
    targetType: BlockType | 'child_page_convert' | 'inline_db_convert'
  ) => {
    const blk = findBlockById(page.blocks, blockId);
    if (!blk) return;

    if (targetType === 'child_page_convert') {
      const title = stripHtml(blk.content).trim() || 'Untitled Subpage';
      const newPageId = createPage(page.id, { title });
      setBlocks(
        updateBlockInTree(page.blocks, blockId, (b) => ({
          ...b,
          type: 'child_page',
          content: title,
          properties: { ...b.properties, childPageId: newPageId },
        }))
      );
      return;
    }

    if (targetType === 'inline_db_convert') {
      const title = stripHtml(blk.content).trim() || 'Inline Database';
      const { dbId } = createDatabase({ name: title, asFullPage: false, initialViewType: 'table' });
      setBlocks(
        updateBlockInTree(page.blocks, blockId, (b) => ({
          ...b,
          type: 'database_view',
          content: '',
          properties: { databaseId: dbId },
        }))
      );
      return;
    }

    const defaults = createBlock(targetType, blk.parentId, blk.content);
    setBlocks(
      updateBlockInTree(page.blocks, blockId, (b) => ({
        ...b,
        type: targetType,
        properties: { ...defaults.properties, ...b.properties },
      }))
    );
  };

  const handleSlashSelect = (item: SlashCommandItem) => {
    if (!slashState) return;
    const { blockId } = slashState;
    const blk = findBlockById(page.blocks, blockId);
    if (!blk) {
      setSlashState(null);
      return;
    }

    // Strip the trailing "/query" from block content
    const cleanedHtml = blk.content.replace(/(?:^|\s)\/[^\s<]*$/, '').trim();

    if (item.action.kind === 'set_type') {
      const bt = item.action.blockType;
      const defaults = createBlock(bt, blk.parentId, cleanedHtml);
      setBlocks(
        updateBlockInTree(page.blocks, blockId, (b) => ({
          ...b,
          type: bt,
          content: bt === 'divider' ? '' : cleanedHtml,
          properties: { ...defaults.properties, ...b.properties },
        }))
      );
      if (bt === 'divider') {
        const after = createBlock('paragraph', blk.parentId, '');
        setBlocks(insertBlockAfter(updateBlockInTree(page.blocks, blockId, (b) => ({ ...b, type: 'divider', content: '' })), blockId, after));
        setFocusedBlockId(after.id);
      }
    } else if (item.action.kind === 'color') {
      const { textColor, bgColor } = item.action;
      setBlocks(
        updateBlockInTree(page.blocks, blockId, (b) => ({
          ...b,
          content: cleanedHtml,
          properties: {
            ...b.properties,
            ...(textColor !== undefined ? { textColor } : {}),
            ...(bgColor !== undefined ? { bgColor } : {}),
          },
        }))
      );
    } else if (item.action.kind === 'insert_columns') {
      const colListId = uid('collist');
      const col1Id = uid('col');
      const col2Id = uid('col');
      const colBlock: Block = {
        id: colListId,
        type: 'column_list',
        parentId: blk.parentId,
        content: '',
        properties: {},
        children: [
          {
            id: col1Id,
            type: 'column',
            parentId: colListId,
            content: '',
            properties: { widthPercent: 50 },
            children: [createBlock('paragraph', col1Id, cleanedHtml || 'Column 1')],
          },
          {
            id: col2Id,
            type: 'column',
            parentId: colListId,
            content: '',
            properties: { widthPercent: 50 },
            children: [createBlock('paragraph', col2Id, 'Column 2')],
          },
        ],
      };
      setBlocks(updateBlockInTree(page.blocks, blockId, () => colBlock));
    } else if (item.action.kind === 'create_child_page') {
      const title = stripHtml(cleanedHtml) || 'Untitled Subpage';
      const newPageId = createPage(page.id, { title });
      setBlocks(
        updateBlockInTree(page.blocks, blockId, (b) => ({
          ...b,
          type: 'child_page',
          content: title,
          properties: { ...b.properties, childPageId: newPageId },
        }))
      );
    } else if (item.action.kind === 'create_inline_db') {
      const initialViewType = item.action.initialViewType || 'table';
      const viewLabel =
        initialViewType === 'map'
          ? 'Map & Dashboard'
          : `${initialViewType.charAt(0).toUpperCase() + initialViewType.slice(1)} Database`;
      const { dbId } = createDatabase({
        name: stripHtml(cleanedHtml) || viewLabel,
        asFullPage: false,
        initialViewType,
      });
      setBlocks(
        updateBlockInTree(page.blocks, blockId, (b) => ({
          ...b,
          type: 'database_view',
          content: '',
          properties: { databaseId: dbId },
        }))
      );
    } else if (item.action.kind === 'link_db') {
      setBlocks(
        updateBlockInTree(page.blocks, blockId, (b) => ({
          ...b,
          content: cleanedHtml,
        }))
      );
      setLinkDbPickerBlockId(blockId);
    } else if (item.action.kind === 'create_synced') {
      const content = cleanedHtml || 'Synced content — edit once, updates everywhere.';
      const groupId = createSyncedBlockGroup(content, 'callout', { icon: '🔄', bgColor: 'blue' });
      setBlocks(
        updateBlockInTree(page.blocks, blockId, (b) => ({
          ...b,
          type: 'synced_block',
          content,
          properties: { syncedGroupId: groupId, bgColor: 'blue' },
        }))
      );
    }

    setSlashState(null);
  };

  const handleBlockKeyCommand = (block: Block, e: React.KeyboardEvent<HTMLDivElement>) => {
    const mod = e.metaKey || e.ctrlKey;

    // Tab / Shift+Tab for indent/outdent
    if (e.key === 'Tab') {
      e.preventDefault();
      setBlocks(e.shiftKey ? outdentBlock(page.blocks, block.id) : indentBlock(page.blocks, block.id));
      return;
    }

    // Escape selects current block
    if (e.key === 'Escape') {
      e.preventDefault();
      (e.currentTarget as HTMLElement).blur();
      setSelectedBlockId(block.id);
      return;
    }

    if (!mod) return;

    // Cmd/Ctrl + / opens Block Action Menu
    if (e.key === '/') {
      e.preventDefault();
      const rect = e.currentTarget.getBoundingClientRect();
      setActionMenuState({ blockId: block.id, position: { top: rect.bottom + 4, left: rect.left } });
      return;
    }

    // Cmd/Ctrl + D duplicates block
    if (e.key.toLowerCase() === 'd') {
      e.preventDefault();
      const dup = duplicateBlockInTree(page.blocks, block.id);
      setBlocks(dup.blocks);
      if (dup.newId) setFocusedBlockId(dup.newId);
      return;
    }

    // Cmd/Ctrl + Shift + Up / Down moves block
    if (e.shiftKey && e.key === 'ArrowUp') {
      e.preventDefault();
      setBlocks(moveBlockVertically(page.blocks, block.id, 'up'));
      return;
    }
    if (e.shiftKey && e.key === 'ArrowDown') {
      e.preventDefault();
      setBlocks(moveBlockVertically(page.blocks, block.id, 'down'));
      return;
    }

    // Inline formatting shortcuts
    if (!e.shiftKey && !e.altKey && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      applyInlineFormat('bold');
      return;
    }
    if (!e.shiftKey && !e.altKey && e.key.toLowerCase() === 'i') {
      e.preventDefault();
      applyInlineFormat('italic');
      return;
    }
    if (!e.shiftKey && !e.altKey && e.key.toLowerCase() === 'u') {
      e.preventDefault();
      applyInlineFormat('underline');
      return;
    }
    if (e.shiftKey && e.key.toLowerCase() === 's') {
      e.preventDefault();
      applyInlineFormat('strikeThrough');
      return;
    }
    if (!e.shiftKey && e.key.toLowerCase() === 'e') {
      e.preventDefault();
      applyInlineFormat('inlineCode');
      return;
    }
    if (e.shiftKey && e.key.toLowerCase() === 'e') {
      e.preventDefault();
      applyInlineFormat('inlineEquation');
      return;
    }
    if (e.shiftKey && e.key.toLowerCase() === 'h') {
      e.preventDefault();
      setBlocks(
        updateBlockInTree(page.blocks, block.id, (b) => ({
          ...b,
          properties: {
            ...b.properties,
            bgColor: state.settings.lastUsedBgColor || 'yellow',
          },
        }))
      );
      return;
    }

    // Cmd/Ctrl + Option/Shift + 1-9 block type conversions
    if (e.altKey || e.shiftKey) {
      const map: Record<string, BlockType | 'child_page_convert'> = {
        '1': 'heading_1',
        '2': 'heading_2',
        '3': 'heading_3',
        '4': 'todo',
        '5': 'bulleted_list',
        '6': 'numbered_list',
        '7': 'toggle',
        '8': 'code',
        '9': 'child_page_convert',
      };
      const digit = e.code?.replace('Digit', '') || e.key;
      if (map[digit]) {
        e.preventDefault();
        handleTurnInto(block.id, map[digit]);
      }
    }
  };

  const startColumnResize = (colList: Block, leftIdx: number, e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const container = (e.currentTarget as HTMLElement).parentElement;
    const totalW = container ? container.getBoundingClientRect().width : 700;
    const leftInit = colList.children[leftIdx]?.properties.widthPercent ?? 50;
    const rightInit = colList.children[leftIdx + 1]?.properties.widthPercent ?? 50;

    const onMove = (ev: MouseEvent) => {
      const deltaPct = ((ev.clientX - startX) / Math.max(200, totalW)) * 100;
      const nextLeft = Math.max(20, Math.min(leftInit + rightInit - 20, leftInit + deltaPct));
      const nextRight = leftInit + rightInit - nextLeft;

      setBlocks(
        updateBlockInTree(page.blocks, colList.id, (b) => ({
          ...b,
          children: b.children.map((col, idx) =>
            idx === leftIdx
              ? { ...col, properties: { ...col.properties, widthPercent: Number(nextLeft.toFixed(1)) } }
              : idx === leftIdx + 1
              ? { ...col, properties: { ...col.properties, widthPercent: Number(nextRight.toFixed(1)) } }
              : col
          ),
        })),
        false
      );
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const renderBlockList = (blocks: Block[], depth = 0): React.ReactNode => {
    let numberedIndex = 0;

    return blocks.map((block) => {
      if (block.type === 'numbered_list') numberedIndex += 1;
      else numberedIndex = 0;

      // Multi-column layout container
      if (block.type === 'column_list') {
        return (
          <div key={block.id} className="flex flex-col md:flex-row items-stretch gap-1 my-2">
            {block.children.map((col, idx) => (
              <React.Fragment key={col.id}>
                <div
                  style={{ flexBasis: `${col.properties.widthPercent ?? 100 / block.children.length}%` }}
                  className="flex-1 min-w-0 px-1.5"
                >
                  {renderBlockList(col.children, depth)}
                </div>
                {idx < block.children.length - 1 && !locked && (
                  <div
                    role="separator"
                    aria-orientation="vertical"
                    title="Drag to resize columns"
                    onMouseDown={(e) => startColumnResize(block, idx, e)}
                    className="hidden md:block w-1.5 shrink-0 cursor-col-resize rounded hover:bg-[var(--accent)]/40 transition-colors"
                  />
                )}
              </React.Fragment>
            ))}
          </div>
        );
      }

      const textColorCls = block.properties.textColor ? `blk-text-${block.properties.textColor}` : '';
      const bgColorCls =
        block.properties.bgColor && block.properties.bgColor !== 'default'
          ? `blk-bg-${block.properties.bgColor} rounded-lg px-2 py-1`
          : '';
      const isSelected = selectedBlockId === block.id || selectedBlockIds.includes(block.id);
      const isDropTarget = dragState.targetId === block.id;

      const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
        if (!dragState.sourceId || dragState.sourceId === block.id || locked) return;
        e.preventDefault();
        e.stopPropagation();
        const rect = e.currentTarget.getBoundingClientRect();
        const relX = (e.clientX - rect.left) / rect.width;
        const relY = (e.clientY - rect.top) / rect.height;

        let pos: DropPosition = relY < 0.5 ? 'above' : 'below';
        if (relX < 0.16 && depth === 0) pos = 'left';
        else if (relX > 0.84 && depth === 0) pos = 'right';

        if (dragState.targetId !== block.id || dragState.position !== pos) {
          setDragState((prev) => ({ ...prev, targetId: block.id, position: pos }));
        }
      };

      const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
        if (!dragState.sourceId || dragState.sourceId === block.id || !dragState.position) return;
        e.preventDefault();
        e.stopPropagation();
        const duplicate = e.altKey;
        const next = dropBlock(
          page.blocks,
          dragState.sourceId,
          block.id,
          dragState.position,
          duplicate
        );
        setBlocks(next);
        if (duplicate) showToast('Duplicated block via Alt + Drag');
        setDragState({ sourceId: '', targetId: null, position: null });
      };

      const commonRichProps = {
        blockId: block.id,
        html: block.content,
        readOnly: locked,
        autoFocus: focusedBlockId === block.id,
        onNavigatePage: navigateToPage,
        onChange: (html: string) => {
          if (block.type === 'synced_block' && block.properties.syncedGroupId) {
            updateSyncedBlock(block.properties.syncedGroupId, html);
          } else {
            setBlocks(
              updateBlockInTree(page.blocks, block.id, (b) => ({ ...b, content: html })),
              false
            );
          }
        },
        onMarkdownTrigger: (bt: BlockType, remaining: string, extra?: Record<string, any>) => {
          const defaults = createBlock(bt, block.parentId, remaining, extra);
          if (bt === 'divider') {
            const after = createBlock('paragraph', block.parentId, '');
            const updated = updateBlockInTree(page.blocks, block.id, (b) => ({
              ...b,
              type: 'divider',
              content: '',
            }));
            setBlocks(insertBlockAfter(updated, block.id, after));
            setFocusedBlockId(after.id);
            return;
          }
          setBlocks(
            updateBlockInTree(page.blocks, block.id, (b) => ({
              ...b,
              type: bt,
              content: remaining,
              properties: { ...defaults.properties, ...b.properties, ...(extra || {}) },
            }))
          );
          setFocusedBlockId(block.id);
        },
        onSlashTrigger: (query: string, rect: DOMRect) => {
          setSlashState({
            blockId: block.id,
            query,
            position: { top: rect.bottom + 4, left: rect.left },
          });
        },
        onSlashClose: () => {
          if (slashState?.blockId === block.id) setSlashState(null);
        },
        onEnterKey: () => {
          const nextType: BlockType =
            block.type === 'bulleted_list' ||
            block.type === 'numbered_list' ||
            block.type === 'todo'
              ? block.type
              : 'paragraph';
          const fresh = createBlock(nextType, block.parentId, '');
          setBlocks(insertBlockAfter(page.blocks, block.id, fresh));
          setFocusedBlockId(fresh.id);
        },
        onBackspaceEmpty: () => {
          if (block.type !== 'paragraph') {
            setBlocks(
              updateBlockInTree(page.blocks, block.id, (b) => ({ ...b, type: 'paragraph' }))
            );
            return;
          }
          if (page.blocks.length > 1) {
            setBlocks(deleteBlockFromTree(page.blocks, block.id));
          }
        },
        onKeyCommand: (e: React.KeyboardEvent<HTMLDivElement>) => handleBlockKeyCommand(block, e),
      };

      const renderBlockBody = () => {
        switch (block.type) {
          case 'heading_1':
            return (
              <RichEditable
                {...commonRichProps}
                placeholder="Heading 1"
                className="text-[1.75rem] font-bold tracking-tight leading-snug pt-3 pb-1 text-neutral-900 dark:text-neutral-50"
              />
            );
          case 'heading_2':
            return (
              <RichEditable
                {...commonRichProps}
                placeholder="Heading 2"
                className="text-[1.35rem] font-semibold tracking-tight leading-snug pt-2.5 pb-0.5 text-neutral-900 dark:text-[#ECECEF]"
              />
            );
          case 'heading_3':
            return (
              <RichEditable
                {...commonRichProps}
                placeholder="Heading 3"
                className="text-[1.1rem] font-semibold leading-snug pt-2 text-neutral-900 dark:text-[#ECECEF]"
              />
            );
          case 'heading_4':
            return (
              <RichEditable
                {...commonRichProps}
                placeholder="Heading 4"
                className="text-[0.95rem] font-semibold leading-snug pt-1.5 text-neutral-800 dark:text-[#ECECEF]"
              />
            );
          case 'bulleted_list':
            return (
              <div className="flex items-start gap-2.5 py-0.5">
                <span className="mt-[0.55em] w-1.5 h-1.5 rounded-full bg-neutral-700 dark:bg-neutral-300 shrink-0" />
                <div className="flex-1 min-w-0">
                  <RichEditable {...commonRichProps} placeholder="List item" />
                </div>
              </div>
            );
          case 'numbered_list':
            return (
              <div className="flex items-start gap-2 py-0.5">
                <span className="font-mono tabular-nums text-neutral-500 dark:text-[#9A9AA6] min-w-[1.25rem] text-right shrink-0">
                  {numberedIndex}.
                </span>
                <div className="flex-1 min-w-0">
                  <RichEditable {...commonRichProps} placeholder="Numbered item" />
                </div>
              </div>
            );
          case 'todo':
            return (
              <div className="flex items-start gap-2.5 py-0.5">
                <input
                  type="checkbox"
                  disabled={locked}
                  aria-label="Toggle task checkbox"
                  checked={Boolean(block.properties.checked)}
                  onChange={(e) =>
                    setBlocks(
                      updateBlockInTree(page.blocks, block.id, (b) => ({
                        ...b,
                        properties: { ...b.properties, checked: e.target.checked },
                      }))
                    )
                  }
                  className="mt-1 w-4 h-4 rounded accent-[var(--accent)] cursor-pointer shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <RichEditable
                    {...commonRichProps}
                    placeholder="To-do"
                    className={
                      block.properties.checked
                        ? 'line-through text-neutral-400 dark:text-[#666672]'
                        : ''
                    }
                  />
                </div>
              </div>
            );
          case 'toggle':
          case 'toggle_h1':
          case 'toggle_h2':
          case 'toggle_h3': {
            const isOpen = Boolean(block.properties.isOpen);
            const headingCls =
              block.type === 'toggle_h1'
                ? 'text-2xl font-bold'
                : block.type === 'toggle_h2'
                ? 'text-xl font-semibold'
                : block.type === 'toggle_h3'
                ? 'text-lg font-semibold'
                : '';
            return (
              <div className="py-0.5">
                <div className="flex items-start gap-1.5">
                  <button
                    type="button"
                    aria-label={isOpen ? 'Collapse toggle' : 'Expand toggle'}
                    aria-expanded={isOpen}
                    onClick={() =>
                      setBlocks(
                        updateBlockInTree(page.blocks, block.id, (b) => ({
                          ...b,
                          properties: { ...b.properties, isOpen: !b.properties.isOpen },
                        }))
                      )
                    }
                    className="mt-0.5 p-0.5 rounded hover:bg-neutral-100 dark:hover:bg-[#232329] text-neutral-500 shrink-0"
                  >
                    {isOpen ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </button>
                  <div className="flex-1 min-w-0">
                    <RichEditable
                      {...commonRichProps}
                      placeholder="Toggle title"
                      className={headingCls}
                    />
                  </div>
                </div>
                {isOpen && (
                  <div className="pl-6 pt-1 space-y-1">
                    {block.children.length > 0 ? (
                      renderBlockList(block.children, depth + 1)
                    ) : (
                      !locked && (
                        <button
                          type="button"
                          onClick={() => {
                            const child = createBlock('paragraph', block.id, '');
                            setBlocks(
                              updateBlockInTree(page.blocks, block.id, (b) => ({
                                ...b,
                                children: [...b.children, child],
                              }))
                            );
                            setFocusedBlockId(child.id);
                          }}
                          className="text-xs text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 py-0.5"
                        >
                          Empty toggle. Click to add block inside...
                        </button>
                      )
                    )}
                  </div>
                )}
              </div>
            );
          }
          case 'quote':
            return (
              <div className="my-1.5 px-4 py-2.5 rounded-lg bg-neutral-50/90 dark:bg-[#1C1C20]/50 border border-neutral-200/80 dark:border-[#27272E] flex items-start gap-2.5">
                <span aria-hidden="true" className="text-xl font-serif leading-none text-neutral-400 select-none mt-0.5">
                  &ldquo;
                </span>
                <div className="flex-1 min-w-0 italic text-neutral-700 dark:text-neutral-300">
                  <RichEditable {...commonRichProps} placeholder="Empty quote" />
                </div>
              </div>
            );
          case 'callout':
            return (
              <div
                className={`relative my-1.5 p-3.5 rounded-xl border border-neutral-200/80 dark:border-[#27272E] flex items-start gap-3 blk-bg-${
                  block.properties.bgColor || 'gray'
                }`}
              >
                <div className="relative shrink-0 mt-0.5">
                  <button
                    type="button"
                    disabled={locked}
                    title="Change callout icon"
                    onClick={() =>
                      setCalloutIconPickerId(calloutIconPickerId === block.id ? null : block.id)
                    }
                    className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition-transform hover:scale-105"
                  >
                    <FluentEmoji emoji={block.properties.icon || '💡'} size={20} />
                  </button>
                  {calloutIconPickerId === block.id && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setCalloutIconPickerId(null)}
                      />
                      <div className="absolute left-0 top-9 z-50">
                        <FluentEmojiPicker
                          compact
                          onSelect={(em) =>
                            setBlocks(
                              updateBlockInTree(page.blocks, block.id, (b) => ({
                                ...b,
                                properties: { ...b.properties, icon: em },
                              }))
                            )
                          }
                          onClose={() => setCalloutIconPickerId(null)}
                        />
                      </div>
                    </>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <RichEditable {...commonRichProps} placeholder="Callout text..." />
                </div>
              </div>
            );
          case 'synced_block':
            return (
              <div
                className={`my-1.5 p-3.5 rounded-xl border border-dashed border-blue-400/70 dark:border-blue-500/50 blk-bg-${
                  block.properties.bgColor || 'blue'
                } space-y-1`}
              >
                <div className="flex items-center justify-between text-[11px] text-blue-600 dark:text-blue-400 font-medium">
                  <span className="flex items-center gap-1">
                    <RefreshCw className="w-3 h-3" />
                    Synced Block — edits mirror across every linked page
                  </span>
                </div>
                <RichEditable {...commonRichProps} placeholder="Synced content..." />
              </div>
            );
          case 'divider':
            return (
              <div className="py-3">
                <hr className="border-t border-neutral-200 dark:border-[#27272E]" />
              </div>
            );
          case 'code':
            return (
              <div className="my-2 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#1C1C20] overflow-hidden">
                <div className="flex items-center justify-between px-3 py-1.5 border-b border-neutral-200/70 dark:border-[#27272E] text-xs">
                  <select
                    disabled={locked}
                    aria-label="Code language"
                    value={block.properties.language || 'typescript'}
                    onChange={(e) =>
                      setBlocks(
                        updateBlockInTree(page.blocks, block.id, (b) => ({
                          ...b,
                          properties: { ...b.properties, language: e.target.value },
                        }))
                      )
                    }
                    className="bg-transparent text-neutral-500 dark:text-[#9A9AA6] font-mono text-xs focus:outline-none"
                  >
                    {CODE_LANGUAGES.map((lang) => (
                      <option key={lang} value={lang} className="bg-white dark:bg-[#1C1C20]">
                        {lang}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(block.content).catch(() => {});
                      setCopiedCodeId(block.id);
                      setTimeout(() => setCopiedCodeId(null), 1500);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-200/70 dark:hover:bg-[#232329]"
                  >
                    {copiedCodeId === block.id ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-500" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" /> Copy
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  readOnly={locked}
                  aria-label="Code snippet"
                  value={block.content}
                  rows={Math.max(3, block.content.split('\n').length)}
                  onChange={(e) =>
                    setBlocks(
                      updateBlockInTree(page.blocks, block.id, (b) => ({
                        ...b,
                        content: e.target.value,
                      })),
                      false
                    )
                  }
                  spellCheck={false}
                  placeholder="// Write code..."
                  className="w-full p-3.5 bg-transparent font-mono text-xs leading-relaxed text-neutral-800 dark:text-[#ECECEF] focus:outline-none resize-y"
                />
              </div>
            );
          case 'equation': {
            const isEditingEq = editingEquationId === block.id;
            return (
              <div className="my-2 p-3 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#1C1C20]/40">
                <div
                  onClick={() => !locked && setEditingEquationId(isEditingEq ? null : block.id)}
                  className="cursor-pointer"
                >
                  <MathDisplay expression={block.content} />
                </div>
                {isEditingEq && !locked && (
                  <div className="mt-2 pt-2 border-t border-neutral-200 dark:border-[#27272E] flex items-center gap-2">
                    <input
                      autoFocus
                      type="text"
                      value={block.content}
                      onChange={(e) =>
                        setBlocks(
                          updateBlockInTree(page.blocks, block.id, (b) => ({
                            ...b,
                            content: e.target.value,
                          })),
                          false
                        )
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === 'Escape') setEditingEquationId(null);
                      }}
                      placeholder="LaTeX e.g. \\frac{a}{b} + \\sqrt{c}"
                      className="flex-1 px-2.5 py-1 text-xs font-mono rounded border border-neutral-300 dark:border-[#27272E] bg-white dark:bg-[#1C1C20]"
                    />
                    <button
                      type="button"
                      onClick={() => setEditingEquationId(null)}
                      className="px-2.5 py-1 text-xs rounded bg-[var(--accent)] text-white"
                    >
                      Done
                    </button>
                  </div>
                )}
              </div>
            );
          }
          case 'table': {
            const rows = block.properties.tableData || [['Col 1', 'Col 2'], ['', '']];
            return (
              <div className="my-2 space-y-1.5 overflow-x-auto">
                <table className="w-full border-collapse border border-neutral-200 dark:border-[#27272E] text-xs">
                  <tbody>
                    {rows.map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        className={
                          rIdx === 0 && block.properties.tableHasHeader
                            ? 'bg-neutral-100/80 dark:bg-[#232329]/70 font-semibold'
                            : 'bg-white dark:bg-[#161619]'
                        }
                      >
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className="border border-neutral-200 dark:border-[#27272E] p-0"
                          >
                            <input
                              type="text"
                              readOnly={locked}
                              value={cell}
                              onChange={(e) => {
                                const nextRows = rows.map((r, ri) =>
                                  ri === rIdx
                                    ? r.map((c, ci) => (ci === cIdx ? e.target.value : c))
                                    : r
                                );
                                setBlocks(
                                  updateBlockInTree(page.blocks, block.id, (b) => ({
                                    ...b,
                                    properties: { ...b.properties, tableData: nextRows },
                                  })),
                                  false
                                );
                              }}
                              className="w-full px-2.5 py-1.5 bg-transparent text-neutral-800 dark:text-[#ECECEF] focus:outline-none focus:bg-[var(--accent-soft)]"
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!locked && (
                  <div className="flex items-center gap-2 text-[11px] text-neutral-500">
                    <button
                      type="button"
                      onClick={() =>
                        setBlocks(
                          updateBlockInTree(page.blocks, block.id, (b) => ({
                            ...b,
                            properties: {
                              ...b.properties,
                              tableData: [...rows, new Array(rows[0].length).fill('')],
                            },
                          }))
                        )
                      }
                      className="hover:text-neutral-900 dark:hover:text-neutral-100"
                    >
                      + Add Row
                    </button>
                    <span>·</span>
                    <button
                      type="button"
                      onClick={() =>
                        setBlocks(
                          updateBlockInTree(page.blocks, block.id, (b) => ({
                            ...b,
                            properties: {
                              ...b.properties,
                              tableData: rows.map((r, ri) => [...r, ri === 0 ? `Col ${r.length + 1}` : '']),
                            },
                          }))
                        )
                      }
                      className="hover:text-neutral-900 dark:hover:text-neutral-100"
                    >
                      + Add Column
                    </button>
                  </div>
                )}
              </div>
            );
          }
          case 'child_page': {
            const linked = block.properties.childPageId
              ? state.pages[block.properties.childPageId]
              : undefined;
            return (
              <button
                type="button"
                onClick={() => {
                  if (linked) navigateToPage(linked.id);
                }}
                className="my-1 w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-neutral-200/80 dark:border-[#27272E] hover:bg-neutral-50 dark:hover:bg-[#232329]/60 text-left transition-colors"
              >
                <FileText className="w-4 h-4 text-neutral-400 shrink-0" />
                <span className="text-sm font-medium text-neutral-800 dark:text-[#ECECEF] underline underline-offset-2 decoration-neutral-300 dark:decoration-neutral-600">
                  {linked?.title || block.content || 'Untitled Subpage'}
                </span>
              </button>
            );
          }
          case 'image': {
            const width = block.properties.widthPercent || 100;
            return (
              <div className="my-2 space-y-2">
                {block.properties.url ? (
                  <div className="space-y-1.5">
                    <div style={{ width: `${width}%` }} className="mx-auto">
                      <img
                        src={block.properties.url}
                        alt={block.properties.caption || 'Embedded image'}
                        referrerPolicy="no-referrer"
                        className="w-full rounded-lg border border-neutral-200 dark:border-[#27272E] object-cover"
                      />
                    </div>
                    {!locked && (
                      <div className="flex items-center justify-center gap-3 text-xs text-neutral-500">
                        <label className="flex items-center gap-2">
                          <span>Width</span>
                          <input
                            type="range"
                            min={25}
                            max={100}
                            value={width}
                            onChange={(e) =>
                              setBlocks(
                                updateBlockInTree(page.blocks, block.id, (b) => ({
                                  ...b,
                                  properties: { ...b.properties, widthPercent: Number(e.target.value) },
                                })),
                                false
                              )
                            }
                            className="w-28 accent-[var(--accent)]"
                          />
                          <span className="font-mono tabular-nums">{width}%</span>
                        </label>
                        <input
                          type="text"
                          value={block.properties.caption || ''}
                          onChange={(e) =>
                            setBlocks(
                              updateBlockInTree(page.blocks, block.id, (b) => ({
                                ...b,
                                properties: { ...b.properties, caption: e.target.value },
                              })),
                              false
                            )
                          }
                          placeholder="Add caption..."
                          className="bg-transparent border-b border-transparent focus:border-neutral-300 text-xs text-center focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-4 rounded-xl border border-dashed border-neutral-300 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#1C1C20]/40 flex flex-wrap items-center gap-3 text-xs">
                    <ImageIcon className="w-4 h-4 text-neutral-400" />
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[var(--accent)] text-white cursor-pointer hover:opacity-90">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload local image</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const dataUrl = await compressImageToBase64(file, 1400, 0.84);
                          setBlocks(
                            updateBlockInTree(page.blocks, block.id, (b) => ({
                              ...b,
                              properties: { ...b.properties, url: dataUrl, caption: file.name },
                            }))
                          );
                        }}
                      />
                    </label>
                    <input
                      type="url"
                      placeholder="Or paste image URL and press Enter..."
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          const val = (e.currentTarget as HTMLInputElement).value.trim();
                          if (val) {
                            setBlocks(
                              updateBlockInTree(page.blocks, block.id, (b) => ({
                                ...b,
                                properties: { ...b.properties, url: val },
                              }))
                            );
                          }
                        }
                      }}
                      className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20]"
                    />
                  </div>
                )}
              </div>
            );
          }
          case 'media': {
            const url = block.properties.url;
            const kind = block.properties.mediaKind || 'file';
            return (
              <div className="my-2">
                {url ? (
                  <div className="p-3 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/60 dark:bg-[#1C1C20]/40 space-y-2">
                    {kind === 'video' ? (
                      <video src={url} controls className="w-full rounded-lg max-h-96" />
                    ) : kind === 'audio' ? (
                      <audio src={url} controls className="w-full" />
                    ) : (
                      <a
                        href={url}
                        download={block.properties.fileName || 'attachment'}
                        className="text-sm font-medium text-[var(--accent)] hover:underline"
                      >
                        📎 {block.properties.fileName || 'Download attached file'}
                      </a>
                    )}
                  </div>
                ) : (
                  <div className="p-4 rounded-xl border border-dashed border-neutral-300 dark:border-[#27272E] flex flex-wrap items-center gap-3 text-xs">
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[var(--accent)] text-white cursor-pointer hover:opacity-90">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Audio / Video / File</span>
                      <input
                        type="file"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const dataUrl = await readFileAsDataUrl(file);
                          const mediaKind = file.type.startsWith('video/')
                            ? 'video'
                            : file.type.startsWith('audio/')
                            ? 'audio'
                            : 'file';
                          setBlocks(
                            updateBlockInTree(page.blocks, block.id, (b) => ({
                              ...b,
                              properties: {
                                ...b.properties,
                                url: dataUrl,
                                mediaKind,
                                fileName: file.name,
                              },
                            }))
                          );
                        }}
                      />
                    </label>
                    <span className="text-neutral-400">Stored locally offline inside workspace</span>
                  </div>
                )}
              </div>
            );
          }
          case 'bookmark': {
            const url = block.properties.url;
            return (
              <div className="my-2">
                {url ? (
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#18181C] hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-neutral-900 dark:text-[#ECECEF] truncate">
                        {block.properties.bookmarkTitle || url}
                      </div>
                      <div className="text-xs text-neutral-400 truncate mt-0.5">{url}</div>
                    </div>
                    <Bookmark className="w-4 h-4 text-neutral-400 shrink-0" />
                  </a>
                ) : (
                  <div className="p-3 rounded-xl border border-dashed border-neutral-300 dark:border-[#27272E] flex items-center gap-2 text-xs">
                    <Bookmark className="w-4 h-4 text-neutral-400 shrink-0" />
                    <input
                      type="url"
                      placeholder="Paste URL and press Enter to create Web Bookmark card..."
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          const raw = e.currentTarget.value.trim();
                          if (raw) {
                            const normalized = raw.startsWith('http') ? raw : `https://${raw}`;
                            setBlocks(
                              updateBlockInTree(page.blocks, block.id, (b) => ({
                                ...b,
                                properties: {
                                  ...b.properties,
                                  url: normalized,
                                  bookmarkTitle: normalized.replace(/^https?:\/\//, ''),
                                },
                              }))
                            );
                          }
                        }
                      }}
                      className="flex-1 bg-transparent focus:outline-none text-neutral-800 dark:text-[#ECECEF]"
                    />
                  </div>
                )}
              </div>
            );
          }
          case 'toc':
            return (
              <div className="my-2 p-3.5 rounded-xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50/70 dark:bg-[#1C1C20]/40 space-y-1">
                <div className="text-xs font-semibold text-neutral-500 dark:text-[#9A9AA6] mb-1.5">
                  Table of Contents
                </div>
                {headings.length === 0 ? (
                  <div className="text-xs text-neutral-400 italic">
                    Add Headings (H1–H4) to populate this outline automatically.
                  </div>
                ) : (
                  headings.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => {
                        const targetEl = document.querySelector(`[data-block-editable="${h.id}"]`);
                        targetEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }}
                      style={{ paddingLeft: `${(h.level - 1) * 14}px` }}
                      className="block w-full text-left text-xs text-neutral-600 dark:text-neutral-300 hover:text-[var(--accent)] hover:underline py-0.5 truncate"
                    >
                      {h.text}
                    </button>
                  ))
                )}
              </div>
            );
          case 'breadcrumb':
            return (
              <div className="my-1 text-xs text-neutral-400 flex items-center gap-1">
                <span>{state.settings.workspaceName}</span>
                <span>/</span>
                <span className="text-neutral-700 dark:text-[#ECECEF] font-medium">
                  {page.title || 'Untitled'}
                </span>
              </div>
            );
          case 'button':
            return (
              <div className="my-1.5 inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    runActions(block.properties.buttonActions || [], {
                      pageId: page.id,
                      afterBlockId: block.id,
                    })
                  }
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1B1B1F] hover:border-[var(--accent)] text-sm font-medium text-neutral-800 dark:text-[#ECECEF] shadow-xs transition-colors"
                >
                  <span>{block.properties.buttonIcon || '⚡'}</span>
                  <span>{block.properties.buttonLabel || 'Run Action'}</span>
                  <Play className="w-3 h-3 text-neutral-400" />
                </button>
                {!locked && (
                  <button
                    type="button"
                    aria-label="Configure button block"
                    onClick={() => setEditingButtonBlockId(block.id)}
                    className="p-1.5 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#232329]"
                  >
                    <Settings className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          case 'whiteboard':
            return (
              <React.Suspense
                fallback={
                  <div className="my-2 h-48 rounded-2xl border border-neutral-200 dark:border-[#27272E] bg-neutral-50 dark:bg-[#151518] animate-pulse" />
                }
              >
                <WhiteboardBlock
                  data={block.properties.whiteboardData}
                  readOnly={locked}
                  title={stripHtml(block.content).trim() || 'Whiteboard Canvas'}
                  onChange={(whiteboardData) =>
                    setBlocks(
                      updateBlockInTree(page.blocks, block.id, (b) => ({
                        ...b,
                        properties: { ...b.properties, whiteboardData },
                      }))
                    )
                  }
                />
              </React.Suspense>
            );
          case 'database_view':
            return block.properties.databaseId ? (
              <div className="my-2 rounded-2xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] px-4 py-2 shadow-xs overflow-visible">
                <React.Suspense
                  fallback={
                    <div className="h-32 flex items-center justify-center text-xs text-neutral-400">
                      Loading database…
                    </div>
                  }
                >
                  <DatabaseView
                    databaseId={block.properties.databaseId}
                    initialViewId={block.properties.viewId}
                    isLinked
                    sourcePageId={page.id}
                    sourceBlockId={block.id}
                  />
                </React.Suspense>
              </div>
            ) : (
              <div className="p-3 rounded-lg border border-dashed border-neutral-300 dark:border-[#27272E] text-xs text-neutral-400">
                Select a database to display.
              </div>
            );
          default:
            return (
              <RichEditable
                {...commonRichProps}
                placeholder={
                  page.blocks.length <= 2
                    ? "Type '/' for commands, or Markdown (# , [] , > , ---)..."
                    : ''
                }
                className="py-0.5 leading-relaxed text-neutral-800 dark:text-[#ECECEF]"
              />
            );
        }
      };

      const isToggleType =
        block.type === 'toggle' ||
        block.type === 'toggle_h1' ||
        block.type === 'toggle_h2' ||
        block.type === 'toggle_h3';

      return (
        <div
          key={block.id}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          onClick={(e) => {
            if (e.shiftKey && !locked) {
              e.preventDefault();
              setSelectedBlockIds((prev) => {
                if (prev.includes(block.id)) return prev.filter((id) => id !== block.id);
                const anchor = prev.length > 0 ? prev[prev.length - 1] : selectedBlockId;
                if (anchor) {
                  const topIds = page.blocks.map((b) => b.id);
                  const aIdx = topIds.indexOf(anchor);
                  const bIdx = topIds.indexOf(block.id);
                  if (aIdx !== -1 && bIdx !== -1) {
                    const [lo, hi] = aIdx < bIdx ? [aIdx, bIdx] : [bIdx, aIdx];
                    const merged = new Set([...prev, ...topIds.slice(lo, hi + 1)]);
                    return Array.from(merged);
                  }
                }
                return [...prev, block.id];
              });
              setSelectedBlockId(block.id);
              return;
            }
            if (selectedBlockId && selectedBlockId !== block.id) setSelectedBlockId(null);
            if (selectedBlockIds.length > 0) setSelectedBlockIds([]);
          }}
          className={`group/block relative flex items-start gap-1 rounded-md transition-colors ${
            isSelected ? 'bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]' : ''
          }`}
        >
          {/* Drop position visual guides */}
          {isDropTarget && dragState.position === 'above' && (
            <div className="absolute -top-0.5 inset-x-0 h-0.5 bg-[var(--accent)] z-20 pointer-events-none" />
          )}
          {isDropTarget && dragState.position === 'below' && (
            <div className="absolute -bottom-0.5 inset-x-0 h-0.5 bg-[var(--accent)] z-20 pointer-events-none" />
          )}
          {isDropTarget && dragState.position === 'left' && (
            <div className="absolute inset-y-0 -left-1 w-1 rounded bg-[var(--accent)] z-20 pointer-events-none" />
          )}
          {isDropTarget && dragState.position === 'right' && (
            <div className="absolute inset-y-0 -right-1 w-1 rounded bg-[var(--accent)] z-20 pointer-events-none" />
          )}

          {/* Left Gutter Handles (+ Insert Below & ⋮⋮ Drag / Action Menu) */}
          {!locked && (
            <div className="w-11 -ml-11 pr-1 pt-1 flex items-center justify-end gap-0.5 opacity-0 group-hover/block:opacity-100 focus-within:opacity-100 transition-opacity shrink-0 select-none">
              <button
                type="button"
                aria-label="Insert block below"
                title="Insert block below"
                onClick={() => {
                  const fresh = createBlock('paragraph', block.parentId, '');
                  setBlocks(insertBlockAfter(page.blocks, block.id, fresh));
                  setFocusedBlockId(fresh.id);
                }}
                className="p-0.5 rounded hover:bg-neutral-200/80 dark:hover:bg-[#232329] text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                draggable
                aria-label="Drag to reorder or click for block actions"
                title="Drag to move (Alt+Drag to duplicate, drag to side edge for columns) · Click for menu"
                onDragStart={(e) => {
                  setDragState({ sourceId: block.id, targetId: null, position: null });
                  e.dataTransfer.setData('text/block-id', block.id);
                  e.dataTransfer.effectAllowed = 'copyMove';
                }}
                onDragEnd={() => setDragState({ sourceId: '', targetId: null, position: null })}
                onClick={(e) => {
                  e.stopPropagation();
                  const rect = e.currentTarget.getBoundingClientRect();
                  setActionMenuState({
                    blockId: block.id,
                    position: { top: rect.bottom + 4, left: rect.left },
                  });
                }}
                className="p-0.5 rounded hover:bg-neutral-200/80 dark:hover:bg-[#232329] text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-grab active:cursor-grabbing"
              >
                <GripVertical className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Block Main Content + Non-toggle nested children */}
          <div className={`flex-1 min-w-0 ${textColorCls} ${bgColorCls}`}>
            {renderBlockBody()}
            {!isToggleType && block.children.length > 0 && (
              <div className="pl-6 mt-0.5 space-y-0.5">{renderBlockList(block.children, depth + 1)}</div>
            )}
          </div>
        </div>
      );
    });
  };

  const activeMenuBlock = actionMenuState
    ? findBlockById(page.blocks, actionMenuState.blockId)
    : null;
  const editingButtonBlock = editingButtonBlockId
    ? findBlockById(page.blocks, editingButtonBlockId)
    : null;

  return (
    <div ref={editorRootRef} className="space-y-0.5 pb-28">
      {renderBlockList(page.blocks)}

      {/* Click empty space below blocks to append a new paragraph */}
      {!locked && (
        <div
          onClick={() => {
            const last = page.blocks[page.blocks.length - 1];
            if (last && last.type === 'paragraph' && !last.content) {
              setFocusedBlockId(last.id);
            } else {
              const fresh = createBlock('paragraph', page.id, '');
              setBlocks([...page.blocks, fresh]);
              setFocusedBlockId(fresh.id);
            }
          }}
          className="h-24 cursor-text"
          aria-hidden="true"
        />
      )}

      {/* Multi-Block Selection Floating Batch Toolbar */}
      {selectedBlockIds.length > 1 && !locked && (
        <div
          role="toolbar"
          aria-label="Multi-block selection actions"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1.5 px-3 py-2 rounded-xl bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 shadow-2xl border border-neutral-800 dark:border-neutral-300 text-xs"
        >
          <span className="font-mono font-semibold tabular-nums pr-2 border-r border-neutral-700 dark:border-neutral-300">
            {selectedBlockIds.length} selected
          </span>
          <button
            type="button"
            onClick={() => {
              let next = page.blocks;
              for (const id of selectedBlockIds) {
                next = moveBlockVertically(next, id, 'up');
              }
              setBlocks(next);
            }}
            className="px-2 py-1 rounded hover:bg-white/10 dark:hover:bg-black/10"
          >
            Move Up
          </button>
          <button
            type="button"
            onClick={() => {
              let next = page.blocks;
              for (const id of [...selectedBlockIds].reverse()) {
                next = moveBlockVertically(next, id, 'down');
              }
              setBlocks(next);
            }}
            className="px-2 py-1 rounded hover:bg-white/10 dark:hover:bg-black/10"
          >
            Move Down
          </button>
          <button
            type="button"
            onClick={() => {
              let next = page.blocks;
              for (const id of selectedBlockIds) {
                next = duplicateBlockInTree(next, id).blocks;
              }
              setBlocks(next);
              showToast(`Duplicated ${selectedBlockIds.length} blocks`);
            }}
            className="px-2 py-1 rounded hover:bg-white/10 dark:hover:bg-black/10"
          >
            Duplicate
          </button>
          <button
            type="button"
            onClick={() => {
              let next = page.blocks;
              for (const id of selectedBlockIds) {
                next = updateBlockInTree(next, id, (b) => ({
                  ...b,
                  properties: {
                    ...b.properties,
                    bgColor: b.properties.bgColor === 'yellow' ? 'default' : 'yellow',
                  },
                }));
              }
              setBlocks(next);
            }}
            className="px-2 py-1 rounded hover:bg-white/10 dark:hover:bg-black/10"
          >
            Highlight
          </button>
          <button
            type="button"
            onClick={() => {
              let next = page.blocks;
              for (const id of selectedBlockIds) {
                next = deleteBlockFromTree(next, id);
              }
              setBlocks(next);
              setSelectedBlockIds([]);
              showToast(`Deleted ${selectedBlockIds.length} blocks`);
            }}
            className="px-2 py-1 rounded text-red-300 dark:text-red-600 hover:bg-red-500/20"
          >
            Delete
          </button>
          <button
            type="button"
            onClick={() => setSelectedBlockIds([])}
            className="px-2 py-1 rounded opacity-70 hover:opacity-100"
          >
            Clear
          </button>
        </div>
      )}

      {/* Slash Command Menu */}
      {slashState && (
        <SlashMenu
          query={slashState.query}
          position={slashState.position}
          onSelect={handleSlashSelect}
          onClose={() => setSlashState(null)}
        />
      )}

      {/* Inline Formatting Toolbar */}
      {inlineBar && (
        <InlineToolbar
          position={inlineBar}
          onApplyFormat={applyInlineFormat}
          onClose={() => setInlineBar(null)}
        />
      )}

      {/* Block Action Menu */}
      {actionMenuState && activeMenuBlock && (
        <BlockActionMenu
          block={activeMenuBlock}
          pageId={page.id}
          position={actionMenuState.position}
          onClose={() => setActionMenuState(null)}
          onDelete={() => setBlocks(deleteBlockFromTree(page.blocks, activeMenuBlock.id))}
          onDuplicate={() => {
            const dup = duplicateBlockInTree(page.blocks, activeMenuBlock.id);
            setBlocks(dup.blocks);
          }}
          onTurnInto={(type) => handleTurnInto(activeMenuBlock.id, type)}
          onSetColor={(textColor?: BlockColor, bgColor?: BlockColor) => {
            setBlocks(
              updateBlockInTree(page.blocks, activeMenuBlock.id, (b) => ({
                ...b,
                properties: {
                  ...b.properties,
                  ...(textColor !== undefined ? { textColor } : {}),
                  ...(bgColor !== undefined ? { bgColor } : {}),
                },
              }))
            );
          }}
          onMoveToPage={(targetPageId) => {
            const targetPage = state.pages[targetPageId];
            if (!targetPage) return;
            const moved = { ...activeMenuBlock, parentId: targetPageId };
            updatePage(targetPageId, (p) => ({ ...p, blocks: [...p.blocks, moved] }));
            setBlocks(deleteBlockFromTree(page.blocks, activeMenuBlock.id));
            showToast(`Moved block to "${targetPage.title}"`);
          }}
        />
      )}

      {/* Inline Button Block Configuration Modal */}
      {editingButtonBlock && (
        <ButtonBlockEditor
          block={editingButtonBlock}
          onClose={() => setEditingButtonBlockId(null)}
          onSave={(buttonLabel, buttonIcon, buttonActions) => {
            setBlocks(
              updateBlockInTree(page.blocks, editingButtonBlock.id, (b) => ({
                ...b,
                properties: {
                  ...b.properties,
                  buttonLabel,
                  buttonIcon,
                  buttonActions,
                },
              }))
            );
          }}
        />
      )}

      {/* Link Existing Database Picker Modal */}
      {linkDbPickerBlockId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl p-4 space-y-3">
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-[#ECECEF]">
              Select Database to Link
            </h3>
            {Object.values(state.databases).length === 0 ? (
              <p className="text-xs text-neutral-500">
                No databases exist yet. Create one first or load the Full Demo OS in Settings.
              </p>
            ) : (
              <div className="space-y-1">
                {Object.values(state.databases).map((db) => (
                  <button
                    key={db.id}
                    type="button"
                    onClick={() => {
                      setBlocks(
                        updateBlockInTree(page.blocks, linkDbPickerBlockId, (b) => ({
                          ...b,
                          type: 'database_view',
                          content: '',
                          properties: { databaseId: db.id, viewId: db.views[0]?.id },
                        }))
                      );
                      setLinkDbPickerBlockId(null);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-left hover:bg-neutral-100 dark:hover:bg-[#232329] text-neutral-800 dark:text-[#ECECEF]"
                  >
                    <DatabaseIcon className="w-4 h-4 text-neutral-400" />
                    <span>{db.icon} {db.name}</span>
                  </button>
                ))}
              </div>
            )}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setLinkDbPickerBlockId(null)}
                className="px-3 py-1.5 text-xs rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-[#232329]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
