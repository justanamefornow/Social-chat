import { Block, BlockType } from '../types/workspace';
import { cloneDeep, uid } from '../utils/id';

export function createBlock(
  type: BlockType = 'paragraph',
  parentId: string | null = null,
  content = '',
  properties: Block['properties'] = {},
  children: Block[] = []
): Block {
  const defaultProps: Block['properties'] = { ...properties };
  if (type === 'todo' && defaultProps.checked === undefined) defaultProps.checked = false;
  if (
    (type === 'toggle' || type === 'toggle_h1' || type === 'toggle_h2' || type === 'toggle_h3') &&
    defaultProps.isOpen === undefined
  ) {
    defaultProps.isOpen = true;
  }
  if (type === 'callout' && !defaultProps.icon) {
    defaultProps.icon = '💡';
    if (!defaultProps.bgColor) defaultProps.bgColor = 'gray';
  }
  if (type === 'code' && !defaultProps.language) defaultProps.language = 'typescript';
  if (type === 'table' && !defaultProps.tableData) {
    defaultProps.tableData = [
      ['Column 1', 'Column 2', 'Column 3'],
      ['', '', ''],
      ['', '', ''],
    ];
    defaultProps.tableHasHeader = true;
  }
  if (type === 'button' && !defaultProps.buttonLabel) {
    defaultProps.buttonLabel = 'Run Action';
    defaultProps.buttonIcon = '⚡';
    defaultProps.buttonActions = defaultProps.buttonActions || [];
  }
  if (type === 'image' && !defaultProps.widthPercent) defaultProps.widthPercent = 100;

  return {
    id: uid('blk'),
    type,
    parentId,
    content,
    properties: defaultProps,
    children,
  };
}

export function findBlockById(blocks: Block[], id: string): Block | null {
  for (const b of blocks) {
    if (b.id === id) return b;
    if (b.children.length > 0) {
      const found = findBlockById(b.children, id);
      if (found) return found;
    }
  }
  return null;
}

export function updateBlockInTree(
  blocks: Block[],
  blockId: string,
  updater: (b: Block) => Block
): Block[] {
  let changed = false;
  const next = blocks.map((b) => {
    if (b.id === blockId) {
      changed = true;
      return updater(b);
    }
    if (b.children.length > 0) {
      const nextChildren = updateBlockInTree(b.children, blockId, updater);
      if (nextChildren !== b.children) {
        changed = true;
        return { ...b, children: nextChildren };
      }
    }
    return b;
  });
  return changed ? next : blocks;
}

export function deleteBlockFromTree(blocks: Block[], blockId: string): Block[] {
  const filtered: Block[] = [];
  for (const b of blocks) {
    if (b.id === blockId) continue;
    if (b.children.length > 0) {
      const nextChildren = deleteBlockFromTree(b.children, blockId);
      // Clean up empty column / unwrap single-column column_list
      if (b.type === 'column_list') {
        const nonEmptyCols = nextChildren.filter((col) => col.children.length > 0);
        if (nonEmptyCols.length === 0) continue;
        if (nonEmptyCols.length === 1) {
          filtered.push(...nonEmptyCols[0].children);
          continue;
        }
        const equalWidth = Number((100 / nonEmptyCols.length).toFixed(2));
        filtered.push({
          ...b,
          children: nonEmptyCols.map((c) => ({
            ...c,
            properties: { ...c.properties, widthPercent: equalWidth },
          })),
        });
        continue;
      }
      filtered.push({ ...b, children: nextChildren });
    } else {
      filtered.push(b);
    }
  }
  return filtered;
}

export function insertBlockAfter(
  blocks: Block[],
  targetId: string,
  newBlock: Block
): Block[] {
  const result: Block[] = [];
  let inserted = false;
  for (const b of blocks) {
    if (b.id === targetId) {
      result.push(b, { ...newBlock, parentId: b.parentId });
      inserted = true;
    } else if (b.children.length > 0) {
      const nextChildren = insertBlockAfter(b.children, targetId, newBlock);
      if (nextChildren !== b.children) inserted = true;
      result.push({ ...b, children: nextChildren });
    } else {
      result.push(b);
    }
  }
  return inserted ? result : blocks;
}

export function insertBlockBefore(
  blocks: Block[],
  targetId: string,
  newBlock: Block
): Block[] {
  const result: Block[] = [];
  let inserted = false;
  for (const b of blocks) {
    if (b.id === targetId) {
      result.push({ ...newBlock, parentId: b.parentId }, b);
      inserted = true;
    } else if (b.children.length > 0) {
      const nextChildren = insertBlockBefore(b.children, targetId, newBlock);
      if (nextChildren !== b.children) inserted = true;
      result.push({ ...b, children: nextChildren });
    } else {
      result.push(b);
    }
  }
  return inserted ? result : blocks;
}

export function cloneBlockWithFreshIds(block: Block, parentId: string | null): Block {
  const newId = uid('blk');
  return {
    ...cloneDeep(block),
    id: newId,
    parentId,
    children: block.children.map((c) => cloneBlockWithFreshIds(c, newId)),
  };
}

export function duplicateBlockInTree(blocks: Block[], blockId: string): { blocks: Block[]; newId: string | null } {
  const target = findBlockById(blocks, blockId);
  if (!target) return { blocks, newId: null };
  const copy = cloneBlockWithFreshIds(target, target.parentId);
  return {
    blocks: insertBlockAfter(blocks, blockId, copy),
    newId: copy.id,
  };
}

export function moveBlockVertically(
  blocks: Block[],
  blockId: string,
  direction: 'up' | 'down'
): Block[] {
  const idx = blocks.findIndex((b) => b.id === blockId);
  if (idx !== -1) {
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= blocks.length) return blocks;
    const next = [...blocks];
    const tmp = next[idx];
    next[idx] = next[swapIdx];
    next[swapIdx] = tmp;
    return next;
  }

  return blocks.map((b) => {
    if (b.children.length === 0) return b;
    const nextChildren = moveBlockVertically(b.children, blockId, direction);
    return nextChildren !== b.children ? { ...b, children: nextChildren } : b;
  });
}

export function indentBlock(blocks: Block[], blockId: string): Block[] {
  const idx = blocks.findIndex((b) => b.id === blockId);
  if (idx > 0) {
    const prev = blocks[idx - 1];
    if (prev.type === 'column_list' || prev.type === 'divider') return blocks;
    const current = { ...blocks[idx], parentId: prev.id };
    const nextPrev = {
      ...prev,
      properties:
        prev.type === 'toggle' || prev.type.startsWith('toggle_')
          ? { ...prev.properties, isOpen: true }
          : prev.properties,
      children: [...prev.children, current],
    };
    const next = [...blocks];
    next.splice(idx - 1, 2, nextPrev);
    return next;
  }
  return blocks.map((b) => {
    if (b.children.length === 0) return b;
    const nextChildren = indentBlock(b.children, blockId);
    return nextChildren !== b.children ? { ...b, children: nextChildren } : b;
  });
}

export function outdentBlock(blocks: Block[], blockId: string): Block[] {
  for (let i = 0; i < blocks.length; i++) {
    const parent = blocks[i];
    if (parent.type === 'column_list' || parent.type === 'column') {
      const nextChildren = outdentBlock(parent.children, blockId);
      if (nextChildren !== parent.children) {
        const next = [...blocks];
        next[i] = { ...parent, children: nextChildren };
        return next;
      }
      continue;
    }
    const childIdx = parent.children.findIndex((c) => c.id === blockId);
    if (childIdx !== -1) {
      const child = { ...parent.children[childIdx], parentId: parent.parentId };
      const nextParent = {
        ...parent,
        children: parent.children.filter((c) => c.id !== blockId),
      };
      const next = [...blocks];
      next.splice(i, 1, nextParent, child);
      return next;
    }
    if (parent.children.length > 0) {
      const nextChildren = outdentBlock(parent.children, blockId);
      if (nextChildren !== parent.children) {
        const next = [...blocks];
        next[i] = { ...parent, children: nextChildren };
        return next;
      }
    }
  }
  return blocks;
}

export type DropPosition = 'above' | 'below' | 'left' | 'right' | 'inside';

/**
 * Reorders a block vertically, nests it inside a toggle/list, OR automatically creates
 * a side-by-side Multi-Column Layout when dropped on the left/right edge of another block.
 * If duplicate is true (Option/Alt + Drag), clones the block instead of moving it.
 */
export function dropBlock(
  blocks: Block[],
  sourceId: string,
  targetId: string,
  position: DropPosition,
  duplicate = false
): Block[] {
  if (sourceId === targetId) return blocks;
  const sourceBlock = findBlockById(blocks, sourceId);
  if (!sourceBlock) return blocks;

  // Prevent dropping a parent into its own descendant
  if (!duplicate && findBlockById(sourceBlock.children, targetId)) {
    return blocks;
  }

  const movingBlock = duplicate
    ? cloneBlockWithFreshIds(sourceBlock, sourceBlock.parentId)
    : cloneDeep(sourceBlock);

  const withoutSource = duplicate ? blocks : deleteBlockFromTree(blocks, sourceId);

  if (position === 'above') {
    return insertBlockBefore(withoutSource, targetId, movingBlock);
  }
  if (position === 'below') {
    return insertBlockAfter(withoutSource, targetId, movingBlock);
  }
  if (position === 'inside') {
    return updateBlockInTree(withoutSource, targetId, (target) => ({
      ...target,
      properties:
        target.type === 'toggle' || target.type.startsWith('toggle_')
          ? { ...target.properties, isOpen: true }
          : target.properties,
      children: [...target.children, { ...movingBlock, parentId: target.id }],
    }));
  }

  // Left or Right drop -> Create or append to Multi-Column Layout
  const wrapIntoColumns = (list: Block[]): Block[] => {
    const out: Block[] = [];
    for (const b of list) {
      if (b.id === targetId) {
        if (b.type === 'column_list') {
          const newColId = uid('col');
          const newCol: Block = {
            id: newColId,
            type: 'column',
            parentId: b.id,
            content: '',
            properties: { widthPercent: 50 },
            children: [{ ...movingBlock, parentId: newColId }],
          };
          const cols = position === 'left' ? [newCol, ...b.children] : [...b.children, newCol];
          const w = Number((100 / cols.length).toFixed(2));
          out.push({
            ...b,
            children: cols.map((c) => ({ ...c, properties: { ...c.properties, widthPercent: w } })),
          });
        } else {
          const listId = uid('collist');
          const colAId = uid('col');
          const colBId = uid('col');
          const colTarget: Block = {
            id: colAId,
            type: 'column',
            parentId: listId,
            content: '',
            properties: { widthPercent: 50 },
            children: [{ ...b, parentId: colAId }],
          };
          const colMoving: Block = {
            id: colBId,
            type: 'column',
            parentId: listId,
            content: '',
            properties: { widthPercent: 50 },
            children: [{ ...movingBlock, parentId: colBId }],
          };
          const colList: Block = {
            id: listId,
            type: 'column_list',
            parentId: b.parentId,
            content: '',
            properties: {},
            children: position === 'left' ? [colMoving, colTarget] : [colTarget, colMoving],
          };
          out.push(colList);
        }
        continue;
      }

      if (b.type === 'column_list') {
        // Check if target is directly inside one of the columns of this column_list
        const colIdx = b.children.findIndex((col) =>
          col.children.some((child) => child.id === targetId)
        );
        if (colIdx !== -1 && b.children.length < 4) {
          const newColId = uid('col');
          const newCol: Block = {
            id: newColId,
            type: 'column',
            parentId: b.id,
            content: '',
            properties: { widthPercent: 33.33 },
            children: [{ ...movingBlock, parentId: newColId }],
          };
          const cols = [...b.children];
          cols.splice(position === 'left' ? colIdx : colIdx + 1, 0, newCol);
          const w = Number((100 / cols.length).toFixed(2));
          out.push({
            ...b,
            children: cols.map((c) => ({ ...c, properties: { ...c.properties, widthPercent: w } })),
          });
          continue;
        }
      }

      if (b.children.length > 0) {
        out.push({ ...b, children: wrapIntoColumns(b.children) });
      } else {
        out.push(b);
      }
    }
    return out;
  };

  return wrapIntoColumns(withoutSource);
}

export function setAllTogglesOpen(blocks: Block[], open: boolean): Block[] {
  return blocks.map((b) => {
    const isToggle =
      b.type === 'toggle' ||
      b.type === 'toggle_h1' ||
      b.type === 'toggle_h2' ||
      b.type === 'toggle_h3';
    return {
      ...b,
      properties: isToggle ? { ...b.properties, isOpen: open } : b.properties,
      children: b.children.length > 0 ? setAllTogglesOpen(b.children, open) : b.children,
    };
  });
}

export function hasAnyClosedToggle(blocks: Block[]): boolean {
  for (const b of blocks) {
    const isToggle =
      b.type === 'toggle' ||
      b.type === 'toggle_h1' ||
      b.type === 'toggle_h2' ||
      b.type === 'toggle_h3';
    if (isToggle && !b.properties.isOpen) return true;
    if (b.children.length > 0 && hasAnyClosedToggle(b.children)) return true;
  }
  return false;
}

export interface TocHeading {
  id: string;
  level: 1 | 2 | 3 | 4;
  text: string;
}

export function extractHeadings(blocks: Block[]): TocHeading[] {
  const out: TocHeading[] = [];
  const walk = (list: Block[]) => {
    for (const b of list) {
      if (b.type === 'heading_1' || b.type === 'toggle_h1') {
        out.push({ id: b.id, level: 1, text: b.content.replace(/<[^>]+>/g, '').trim() || 'Untitled Heading' });
      } else if (b.type === 'heading_2' || b.type === 'toggle_h2') {
        out.push({ id: b.id, level: 2, text: b.content.replace(/<[^>]+>/g, '').trim() || 'Untitled Heading' });
      } else if (b.type === 'heading_3' || b.type === 'toggle_h3') {
        out.push({ id: b.id, level: 3, text: b.content.replace(/<[^>]+>/g, '').trim() || 'Untitled Heading' });
      } else if (b.type === 'heading_4') {
        out.push({ id: b.id, level: 4, text: b.content.replace(/<[^>]+>/g, '').trim() || 'Untitled Heading' });
      }
      if (b.children.length > 0) walk(b.children);
    }
  };
  walk(blocks);
  return out;
}

export function flattenBlockIds(blocks: Block[]): string[] {
  const ids: string[] = [];
  const walk = (list: Block[]) => {
    for (const b of list) {
      if (b.type !== 'column_list' && b.type !== 'column') {
        ids.push(b.id);
      }
      if (b.children.length > 0) walk(b.children);
    }
  };
  walk(blocks);
  return ids;
}
