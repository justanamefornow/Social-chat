import { Block, BlockType, Page } from '../types/workspace';
import { uid } from '../utils/id';

export function inlineHtmlToMarkdown(html: string): string {
  return html
    .replace(/<strong>([\s\S]*?)<\/strong>/gi, '**$1**')
    .replace(/<b>([\s\S]*?)<\/b>/gi, '**$1**')
    .replace(/<em>([\s\S]*?)<\/em>/gi, '*$1*')
    .replace(/<i>([\s\S]*?)<\/i>/gi, '*$1*')
    .replace(/<s>([\s\S]*?)<\/s>/gi, '~~$1~~')
    .replace(/<del>([\s\S]*?)<\/del>/gi, '~~$1~~')
    .replace(/<u>([\s\S]*?)<\/u>/gi, '<u>$1</u>')
    .replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, '`$1`')
    .replace(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"');
}

export function inlineMarkdownToHtml(md: string): string {
  let out = md
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  out = out.replace(/`([^`]+)`/g, '<code class="px-1 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 font-mono text-[0.88em]">$1</code>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  out = out.replace(/~~([^~]+)~~/g, '<s>$1</s>');
  out = out.replace(/~([^~]+)~/g, '<s>$1</s>');
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="underline text-blue-600 dark:text-blue-400">$1</a>');
  out = out.replace(/\n/g, '<br />');
  return out;
}

export function blocksToMarkdown(blocks: Block[], indent = 0): string {
  const pad = '  '.repeat(indent);
  const lines: string[] = [];
  let numCounter = 0;

  for (const block of blocks) {
    if (block.type !== 'numbered_list') numCounter = 0;
    const text = inlineHtmlToMarkdown(block.content || '');

    switch (block.type) {
      case 'heading_1':
        lines.push(`${pad}# ${text}`);
        break;
      case 'heading_2':
        lines.push(`${pad}## ${text}`);
        break;
      case 'heading_3':
        lines.push(`${pad}### ${text}`);
        break;
      case 'heading_4':
        lines.push(`${pad}#### ${text}`);
        break;
      case 'bulleted_list':
        lines.push(`${pad}- ${text}`);
        break;
      case 'numbered_list':
        numCounter += 1;
        lines.push(`${pad}${numCounter}. ${text}`);
        break;
      case 'todo':
        lines.push(`${pad}- [${block.properties.checked ? 'x' : ' '}] ${text}`);
        break;
      case 'toggle':
      case 'toggle_h1':
      case 'toggle_h2':
      case 'toggle_h3': {
        lines.push(`${pad}<details><summary>${text}</summary>`);
        if (block.children.length > 0) {
          lines.push(blocksToMarkdown(block.children, indent + 1));
        }
        lines.push(`${pad}</details>`);
        continue;
      }
      case 'quote':
        lines.push(`${pad}> ${text}`);
        break;
      case 'callout':
        lines.push(`${pad}> ${block.properties.icon || '💡'} ${text}`);
        break;
      case 'divider':
        lines.push(`${pad}---`);
        break;
      case 'code':
        lines.push(`${pad}\`\`\`${block.properties.language || 'typescript'}\n${text}\n${pad}\`\`\``);
        break;
      case 'equation':
        lines.push(`${pad}$$\n${text}\n${pad}$$`);
        break;
      case 'image':
        lines.push(`${pad}![${block.properties.caption || 'image'}](${block.properties.url || ''})`);
        break;
      case 'bookmark':
        lines.push(`${pad}[${block.properties.bookmarkTitle || block.properties.url || 'Bookmark'}](${block.properties.url || ''})`);
        break;
      case 'table': {
        const rows = block.properties.tableData || [];
        if (rows.length > 0) {
          lines.push(`${pad}| ${rows[0].join(' | ')} |`);
          lines.push(`${pad}| ${rows[0].map(() => '---').join(' | ')} |`);
          for (let r = 1; r < rows.length; r++) {
            lines.push(`${pad}| ${rows[r].join(' | ')} |`);
          }
        }
        break;
      }
      case 'column_list': {
        lines.push(`${pad}<!-- columns -->`);
        for (const col of block.children) {
          lines.push(`${pad}<!-- column -->`);
          lines.push(blocksToMarkdown(col.children, indent));
        }
        lines.push(`${pad}<!-- /columns -->`);
        continue;
      }
      case 'child_page':
        lines.push(`${pad}[[${text || 'Subpage'}]]`);
        break;
      case 'toc':
        lines.push(`${pad}[TOC]`);
        break;
      case 'breadcrumb':
        lines.push(`${pad}<!-- breadcrumb -->`);
        break;
      case 'button':
        lines.push(`${pad}[Button: ${block.properties.buttonLabel || 'Action'}]`);
        break;
      case 'database_view':
        lines.push(`${pad}<!-- database_view:${block.properties.databaseId || ''} -->`);
        break;
      case 'whiteboard': {
        const strokeCount = block.properties.whiteboardData?.strokes?.length || 0;
        const snap = block.properties.whiteboardData?.snapshotDataUrl;
        lines.push(
          snap
            ? `${pad}![Whiteboard Sketch (${strokeCount} strokes)](${snap})`
            : `${pad}[Whiteboard Canvas — ${strokeCount} strokes]`
        );
        break;
      }
      case 'synced_block':
        lines.push(`${pad}${text}`);
        break;
      default:
        lines.push(`${pad}${text}`);
        break;
    }

    if (block.children && block.children.length > 0) {
      lines.push(blocksToMarkdown(block.children, indent + 1));
    }
  }

  return lines.join('\n\n');
}

export function pageToMarkdownWithFrontmatter(page: Page, propertyLabels?: Record<string, any>): string {
  const fm: Record<string, any> = {
    id: page.id,
    title: page.title || 'Untitled',
    icon: page.icon || '',
    public: page.isPublic,
    favorite: page.isFavorite,
    created: page.createdAt,
    updated: page.updatedAt,
    ...(propertyLabels || {}),
  };

  const yamlLines = ['---'];
  for (const [k, v] of Object.entries(fm)) {
    if (v === undefined || v === null || v === '') continue;
    if (typeof v === 'boolean' || typeof v === 'number') {
      yamlLines.push(`${k}: ${v}`);
    } else if (Array.isArray(v)) {
      yamlLines.push(`${k}: [${v.map((x) => JSON.stringify(String(x))).join(', ')}]`);
    } else {
      yamlLines.push(`${k}: ${JSON.stringify(String(v))}`);
    }
  }
  yamlLines.push('---', '');

  const body = blocksToMarkdown(page.blocks);
  return `${yamlLines.join('\n')}\n# ${page.title || 'Untitled'}\n\n${body}\n`;
}

export interface ParsedMarkdownPage {
  title: string;
  frontmatter: Record<string, string>;
  blocks: Block[];
}

export function markdownToBlocks(markdown: string, parentId: string | null = null): ParsedMarkdownPage {
  let body = markdown.replace(/\r\n/g, '\n');
  const frontmatter: Record<string, string> = {};

  if (body.startsWith('---\n')) {
    const endIdx = body.indexOf('\n---', 4);
    if (endIdx !== -1) {
      const yamlChunk = body.slice(4, endIdx);
      for (const line of yamlChunk.split('\n')) {
        const colon = line.indexOf(':');
        if (colon > 0) {
          const key = line.slice(0, colon).trim();
          const rawVal = line.slice(colon + 1).trim().replace(/^["']|["']$/g, '');
          frontmatter[key] = rawVal;
        }
      }
      body = body.slice(endIdx + 4).trimStart();
    }
  }

  const lines = body.split('\n');
  const blocks: Block[] = [];
  let title = frontmatter.title || '';
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Code fence
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim() || 'typescript';
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      blocks.push({
        id: uid('blk'),
        type: 'code',
        parentId,
        content: codeLines.join('\n'),
        properties: { language: lang },
        children: [],
      });
      continue;
    }

    // Equation fence
    if (trimmed === '$$') {
      const eqLines: string[] = [];
      i++;
      while (i < lines.length && lines[i].trim() !== '$$') {
        eqLines.push(lines[i]);
        i++;
      }
      i++;
      blocks.push({
        id: uid('blk'),
        type: 'equation',
        parentId,
        content: eqLines.join('\n'),
        properties: {},
        children: [],
      });
      continue;
    }

    // Divider
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ id: uid('blk'), type: 'divider', parentId, content: '', properties: {}, children: [] });
      i++;
      continue;
    }

    // Markdown table
    if (trimmed.startsWith('|') && i + 1 < lines.length && lines[i + 1].trim().startsWith('|') && lines[i + 1].includes('---')) {
      const parseRow = (r: string) =>
        r
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
      const tableData: string[][] = [parseRow(lines[i])];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableData.push(parseRow(lines[i]));
        i++;
      }
      blocks.push({
        id: uid('blk'),
        type: 'table',
        parentId,
        content: '',
        properties: { tableData, tableHasHeader: true },
        children: [],
      });
      continue;
    }

    // Headings
    const hMatch = trimmed.match(/^(#{1,4})\s+(.*)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const content = hMatch[2];
      if (!title && level === 1 && blocks.length === 0) {
        title = content;
        i++;
        continue;
      }
      blocks.push({
        id: uid('blk'),
        type: `heading_${level}` as BlockType,
        parentId,
        content: inlineMarkdownToHtml(content),
        properties: {},
        children: [],
      });
      i++;
      continue;
    }

    // Todo
    const todoMatch = trimmed.match(/^[-*+]\s+\[([ xX])\]\s*(.*)$/);
    if (todoMatch) {
      blocks.push({
        id: uid('blk'),
        type: 'todo',
        parentId,
        content: inlineMarkdownToHtml(todoMatch[2]),
        properties: { checked: todoMatch[1].toLowerCase() === 'x' },
        children: [],
      });
      i++;
      continue;
    }

    // Bulleted list
    const bulletMatch = trimmed.match(/^[-*+]\s+(.*)$/);
    if (bulletMatch) {
      blocks.push({
        id: uid('blk'),
        type: 'bulleted_list',
        parentId,
        content: inlineMarkdownToHtml(bulletMatch[1]),
        properties: {},
        children: [],
      });
      i++;
      continue;
    }

    // Numbered list
    const numMatch = trimmed.match(/^\d+\.\s+(.*)$/);
    if (numMatch) {
      blocks.push({
        id: uid('blk'),
        type: 'numbered_list',
        parentId,
        content: inlineMarkdownToHtml(numMatch[1]),
        properties: {},
        children: [],
      });
      i++;
      continue;
    }

    // Quote
    const quoteMatch = trimmed.match(/^>\s+(.*)$/);
    if (quoteMatch) {
      blocks.push({
        id: uid('blk'),
        type: 'quote',
        parentId,
        content: inlineMarkdownToHtml(quoteMatch[1]),
        properties: {},
        children: [],
      });
      i++;
      continue;
    }

    // Image
    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch) {
      blocks.push({
        id: uid('blk'),
        type: 'image',
        parentId,
        content: '',
        properties: { caption: imgMatch[1], url: imgMatch[2], widthPercent: 100 },
        children: [],
      });
      i++;
      continue;
    }

    blocks.push({
      id: uid('blk'),
      type: 'paragraph',
      parentId,
      content: inlineMarkdownToHtml(trimmed),
      properties: {},
      children: [],
    });
    i++;
  }

  return {
    title: title || 'Imported Page',
    frontmatter,
    blocks: blocks.length > 0 ? blocks : [{ id: uid('blk'), type: 'paragraph', parentId, content: '', properties: {}, children: [] }],
  };
}

export interface MarkdownTriggerMatch {
  type: BlockType;
  remainingText: string;
  extraProperties?: Partial<Block['properties']>;
}

/**
 * Detects Notion's live Markdown auto-triggers as the user types.
 */
export function detectMarkdownBlockTrigger(plainText: string): MarkdownTriggerMatch | null {
  if (plainText === '---') {
    return { type: 'divider', remainingText: '' };
  }
  if (plainText === '```' || plainText.startsWith('``` ')) {
    return { type: 'code', remainingText: plainText.slice(3).trim(), extraProperties: { language: 'typescript' } };
  }
  const h4 = plainText.match(/^####\s(.*)$/);
  if (h4) return { type: 'heading_4', remainingText: h4[1] };
  const h3 = plainText.match(/^###\s(.*)$/);
  if (h3) return { type: 'heading_3', remainingText: h3[1] };
  const h2 = plainText.match(/^##\s(.*)$/);
  if (h2) return { type: 'heading_2', remainingText: h2[1] };
  const h1 = plainText.match(/^#\s(.*)$/);
  if (h1) return { type: 'heading_1', remainingText: h1[1] };

  const todo = plainText.match(/^\[\]\s(.*)$/);
  if (todo) return { type: 'todo', remainingText: todo[1], extraProperties: { checked: false } };

  const bullet = plainText.match(/^[-*+]\s(.*)$/);
  if (bullet) return { type: 'bulleted_list', remainingText: bullet[1] };

  const numbered = plainText.match(/^(?:1|[a-z]|i)\.\s(.*)$/);
  if (numbered) return { type: 'numbered_list', remainingText: numbered[1] };

  const toggle = plainText.match(/^>\s(.*)$/);
  if (toggle) return { type: 'toggle', remainingText: toggle[1], extraProperties: { isOpen: true } };

  const quote = plainText.match(/^"\s(.*)$/);
  if (quote) return { type: 'quote', remainingText: quote[1] };

  return null;
}

/**
 * Converts inline markdown shortcuts (**bold**, *italic*, `code`, ~strike~) in HTML text.
 */
export function applyInlineMarkdownShortcuts(html: string): { changed: boolean; html: string } {
  let next = html;
  next = next.replace(/\*\*([^*<>]+)\*\*/g, '<strong>$1</strong>');
  next = next.replace(/(^|[^*])\*([^*<>]+)\*(?!\*)/g, '$1<em>$2</em>');
  next = next.replace(/`([^`<>]+)`/g, '<code class="px-1 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 font-mono text-[0.88em]">$1</code>');
  next = next.replace(/~([^~<>]+)~/g, '<s>$1</s>');
  return { changed: next !== html, html: next };
}
