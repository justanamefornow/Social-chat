import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignLeft,
  BarChart3,
  Bookmark,
  Calendar as CalendarIcon,
  CheckSquare,
  ChevronRight,
  Code2,
  Columns2,
  Database,
  FileText,
  Film,
  GanttChart,
  Hash,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Image as ImageIcon,
  Kanban,
  LayoutGrid,
  List,
  ListOrdered,
  MapPin,
  MessageSquareQuote,
  Minus,
  MousePointerClick,
  Palette,
  PenTool,
  RefreshCw,
  Rss,
  Sigma,
  Sparkles,
  Table,
  Table2,
} from 'lucide-react';
import { BLOCK_COLORS, BlockColor, BlockType, ViewType } from '../../types/workspace';

export interface SlashCommandItem {
  id: string;
  label: string;
  description: string;
  category: 'Basic Blocks' | 'Media & Advanced' | 'Database' | 'Colors & Commands';
  keywords: string[];
  icon: React.ReactNode;
  action:
    | { kind: 'set_type'; blockType: BlockType }
    | { kind: 'color'; textColor?: BlockColor; bgColor?: BlockColor }
    | { kind: 'insert_columns' }
    | { kind: 'create_child_page' }
    | { kind: 'create_inline_db'; initialViewType?: ViewType }
    | { kind: 'link_db' }
    | { kind: 'create_synced' };
}

const BASE_ITEMS: SlashCommandItem[] = [
  { id: 'p', label: 'Paragraph', description: 'Plain body text', category: 'Basic Blocks', keywords: ['text', 'turn', 'p'], icon: <AlignLeft className="w-4 h-4" />, action: { kind: 'set_type', blockType: 'paragraph' } },
  { id: 'h1', label: 'Heading 1', description: 'Large section heading (# )', category: 'Basic Blocks', keywords: ['h1', 'title', 'turn'], icon: <Heading1 className="w-4 h-4" />, action: { kind: 'set_type', blockType: 'heading_1' } },
  { id: 'h2', label: 'Heading 2', description: 'Medium section heading (## )', category: 'Basic Blocks', keywords: ['h2', 'subtitle', 'turn'], icon: <Heading2 className="w-4 h-4" />, action: { kind: 'set_type', blockType: 'heading_2' } },
  { id: 'h3', label: 'Heading 3', description: 'Small section heading (### )', category: 'Basic Blocks', keywords: ['h3', 'turn'], icon: <Heading3 className="w-4 h-4" />, action: { kind: 'set_type', blockType: 'heading_3' } },
  { id: 'h4', label: 'Heading 4', description: 'Compact subheading (#### )', category: 'Basic Blocks', keywords: ['h4', 'turn'], icon: <Heading4 className="w-4 h-4" />, action: { kind: 'set_type', blockType: 'heading_4' } },
  { id: 'todo', label: 'To-Do List', description: 'Track tasks with a checkbox ([] )', category: 'Basic Blocks', keywords: ['checkbox', 'task', 'turn'], icon: <CheckSquare className="w-4 h-4" />, action: { kind: 'set_type', blockType: 'todo' } },
  { id: 'bullet', label: 'Bulleted List', description: 'Simple bulleted list (- )', category: 'Basic Blocks', keywords: ['ul', 'list', 'turn'], icon: <List className="w-4 h-4" />, action: { kind: 'set_type', blockType: 'bulleted_list' } },
  { id: 'numbered', label: 'Numbered List', description: 'Ordered numbered list (1. )', category: 'Basic Blocks', keywords: ['ol', 'list', 'turn'], icon: <ListOrdered className="w-4 h-4" />, action: { kind: 'set_type', blockType: 'numbered_list' } },
  { id: 'toggle', label: 'Toggle List', description: 'Collapsible content section (> )', category: 'Basic Blocks', keywords: ['collapse', 'accordion', 'turn'], icon: <ChevronRight className="w-4 h-4" />, action: { kind: 'set_type', blockType: 'toggle' } },
  { id: 'toggle_h1', label: 'Toggle Heading 1', description: 'Collapsible large heading', category: 'Basic Blocks', keywords: ['th1', 'toggle'], icon: <Heading1 className="w-4 h-4" />, action: { kind: 'set_type', blockType: 'toggle_h1' } },
  { id: 'toggle_h2', label: 'Toggle Heading 2', description: 'Collapsible medium heading', category: 'Basic Blocks', keywords: ['th2', 'toggle'], icon: <Heading2 className="w-4 h-4" />, action: { kind: 'set_type', blockType: 'toggle_h2' } },
  { id: 'toggle_h3', label: 'Toggle Heading 3', description: 'Collapsible small heading', category: 'Basic Blocks', keywords: ['th3', 'toggle'], icon: <Heading3 className="w-4 h-4" />, action: { kind: 'set_type', blockType: 'toggle_h3' } },
  { id: 'quote', label: 'Quote', description: 'Editorial blockquote (" )', category: 'Basic Blocks', keywords: ['blockquote', 'turn'], icon: <MessageSquareQuote className="w-4 h-4" />, action: { kind: 'set_type', blockType: 'quote' } },
  { id: 'callout', label: 'Callout', description: 'Highlighted note with custom icon', category: 'Basic Blocks', keywords: ['box', 'info', 'turn'], icon: <Sparkles className="w-4 h-4" />, action: { kind: 'set_type', blockType: 'callout' } },
  { id: 'divider', label: 'Divider', description: 'Subtle horizontal rule (---)', category: 'Basic Blocks', keywords: ['hr', 'line'], icon: <Minus className="w-4 h-4" />, action: { kind: 'set_type', blockType: 'divider' } },
  { id: 'simple_table', label: 'Simple Table', description: 'Editable static grid table', category: 'Basic Blocks', keywords: ['grid', 'rows', 'static'], icon: <Table className="w-4 h-4" />, action: { kind: 'set_type', blockType: 'table' } },
  { id: 'child_page', label: 'Child Page', description: 'Create a nested subpage inside this page', category: 'Basic Blocks', keywords: ['subpage', 'page', 'turn'], icon: <FileText className="w-4 h-4" />, action: { kind: 'create_child_page' } },
  { id: 'columns', label: '2 Columns Layout', description: 'Place blocks side-by-side', category: 'Basic Blocks', keywords: ['col', 'split', 'grid'], icon: <Columns2 className="w-4 h-4" />, action: { kind: 'insert_columns' } },

  // Media & Advanced
  { id: 'whiteboard', label: 'Whiteboard Canvas', description: 'Touch & stylus drawing canvas with 6 brushes', category: 'Media & Advanced', keywords: ['whiteboard', 'draw', 'sketch', 'canvas', 'stylus', 'paint'], icon: <PenTool className="w-4 h-4" />, action: { kind: 'set_type', blockType: 'whiteboard' } },
  { id: 'image', label: 'Image', description: 'Upload local image or embed URL (resizable)', category: 'Media & Advanced', keywords: ['photo', 'picture', 'media'], icon: <ImageIcon className="w-4 h-4" />, action: { kind: 'set_type', blockType: 'image' } },
  { id: 'media', label: 'Audio / Video / File', description: 'Embed local audio, video, or downloadable file', category: 'Media & Advanced', keywords: ['video', 'audio', 'file', 'upload'], icon: <Film className="w-4 h-4" />, action: { kind: 'set_type', blockType: 'media' } },
  { id: 'bookmark', label: 'Web Bookmark', description: 'Save a rich link card', category: 'Media & Advanced', keywords: ['link', 'url', 'web'], icon: <Bookmark className="w-4 h-4" />, action: { kind: 'set_type', blockType: 'bookmark' } },
  { id: 'code', label: 'Code Block', description: 'Code snippet with language selector & copy', category: 'Media & Advanced', keywords: ['snippet', 'pre', 'turn'], icon: <Code2 className="w-4 h-4" />, action: { kind: 'set_type', blockType: 'code' } },
  { id: 'equation', label: 'Math Equation', description: 'LaTeX block equation renderer', category: 'Media & Advanced', keywords: ['latex', 'math', 'tex'], icon: <Sigma className="w-4 h-4" />, action: { kind: 'set_type', blockType: 'equation' } },
  { id: 'toc', label: 'Table of Contents', description: 'Auto-generated outline of page headings', category: 'Media & Advanced', keywords: ['outline', 'headings'], icon: <Hash className="w-4 h-4" />, action: { kind: 'set_type', blockType: 'toc' } },
  { id: 'breadcrumb', label: 'Breadcrumb', description: 'Inline path to current page', category: 'Media & Advanced', keywords: ['path', 'nav'], icon: <ChevronRight className="w-4 h-4" />, action: { kind: 'set_type', blockType: 'breadcrumb' } },
  { id: 'synced', label: 'Synced Block', description: 'Edit once, updates everywhere', category: 'Media & Advanced', keywords: ['sync', 'mirror', 'global'], icon: <RefreshCw className="w-4 h-4" />, action: { kind: 'create_synced' } },
  { id: 'button', label: 'Button Block', description: 'Trigger chained workspace & database actions', category: 'Media & Advanced', keywords: ['automation', 'action', 'trigger', 'button'], icon: <MousePointerClick className="w-4 h-4" />, action: { kind: 'set_type', blockType: 'button' } },

  // Database — All 9 Notion Views
  { id: 'inline_db', label: 'Database — Inline', description: 'Full relational database with all 9 views', category: 'Database', keywords: ['database', 'db', 'inline'], icon: <Database className="w-4 h-4" />, action: { kind: 'create_inline_db', initialViewType: 'table' } },
  { id: 'db_table', label: 'Database — Table View', description: 'Inline database starting in Table view (collapsible groups)', category: 'Database', keywords: ['table', 'database', 'spreadsheet'], icon: <Table2 className="w-4 h-4" />, action: { kind: 'create_inline_db', initialViewType: 'table' } },
  { id: 'db_board', label: 'Database — Board (Kanban)', description: 'Inline Kanban board grouped by Status', category: 'Database', keywords: ['board', 'kanban', 'database'], icon: <Kanban className="w-4 h-4" />, action: { kind: 'create_inline_db', initialViewType: 'board' } },
  { id: 'db_timeline', label: 'Database — Timeline (Gantt)', description: 'Inline schedule timeline bar chart', category: 'Database', keywords: ['timeline', 'gantt', 'roadmap', 'database'], icon: <GanttChart className="w-4 h-4" />, action: { kind: 'create_inline_db', initialViewType: 'timeline' } },
  { id: 'db_calendar', label: 'Database — Calendar View', description: 'Inline monthly calendar grid', category: 'Database', keywords: ['calendar', 'date', 'schedule', 'database'], icon: <CalendarIcon className="w-4 h-4" />, action: { kind: 'create_inline_db', initialViewType: 'calendar' } },
  { id: 'db_list', label: 'Database — List View', description: 'Compact inline database item list', category: 'Database', keywords: ['list', 'database'], icon: <List className="w-4 h-4" />, action: { kind: 'create_inline_db', initialViewType: 'list' } },
  { id: 'db_gallery', label: 'Database — Gallery View', description: 'Visual card gallery grid', category: 'Database', keywords: ['gallery', 'cards', 'database'], icon: <LayoutGrid className="w-4 h-4" />, action: { kind: 'create_inline_db', initialViewType: 'gallery' } },
  { id: 'db_chart', label: 'Database — Chart View', description: 'Live Bar, Line, or Donut chart', category: 'Database', keywords: ['chart', 'graph', 'analytics', 'database'], icon: <BarChart3 className="w-4 h-4" />, action: { kind: 'create_inline_db', initialViewType: 'chart' } },
  { id: 'db_feed', label: 'Database — Feed View', description: 'Rich activity & card feed layout', category: 'Database', keywords: ['feed', 'stream', 'updates', 'database'], icon: <Rss className="w-4 h-4" />, action: { kind: 'create_inline_db', initialViewType: 'feed' } },
  { id: 'db_map', label: 'Database — Map / Dashboard', description: 'KPI summary strip & interactive location pin map', category: 'Database', keywords: ['map', 'dashboard', 'pins', 'kpi', 'location', 'database'], icon: <MapPin className="w-4 h-4" />, action: { kind: 'create_inline_db', initialViewType: 'map' } },
  { id: 'linked_db', label: 'Linked Database View', description: 'Embed a live view of an existing database', category: 'Database', keywords: ['link', 'view', 'db'], icon: <Database className="w-4 h-4" />, action: { kind: 'link_db' } },
];

const COLOR_ITEMS: SlashCommandItem[] = BLOCK_COLORS.flatMap((c): SlashCommandItem[] => {
  const cap = c.charAt(0).toUpperCase() + c.slice(1);
  if (c === 'default') {
    return [
      {
        id: 'col_default',
        label: 'Default color',
        description: 'Reset text & background color',
        category: 'Colors & Commands',
        keywords: ['default', 'reset', 'color'],
        icon: <Palette className="w-4 h-4" />,
        action: { kind: 'color', textColor: 'default', bgColor: 'default' },
      },
    ];
  }
  return [
    {
      id: `col_txt_${c}`,
      label: `${cap} text`,
      description: `Change block text color to ${c}`,
      category: 'Colors & Commands',
      keywords: [c, 'color', 'text'],
      icon: <span className={`font-semibold text-sm blk-text-${c}`}>A</span>,
      action: { kind: 'color', textColor: c },
    },
    {
      id: `col_bg_${c}`,
      label: `${cap} background`,
      description: `Highlight block background in ${c}`,
      category: 'Colors & Commands',
      keywords: [c, `${c} background`, 'bg', 'highlight'],
      icon: <span className={`w-4 h-4 rounded border border-neutral-300 dark:border-neutral-600 blk-bg-${c}`} />,
      action: { kind: 'color', bgColor: c },
    },
  ];
});

const ALL_SLASH_ITEMS = [...BASE_ITEMS, ...COLOR_ITEMS];

interface SlashMenuProps {
  query: string;
  position: { top: number; left: number };
  onSelect: (item: SlashCommandItem) => void;
  onClose: () => void;
}

export const SlashMenu: React.FC<SlashMenuProps> = ({ query, position, onSelect, onClose }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return BASE_ITEMS.concat(COLOR_ITEMS.slice(0, 5));
    return ALL_SLASH_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.keywords.some((k) => k.includes(q))
    );
  }, [query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (filtered.length > 0 ? (i + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => (filtered.length > 0 ? (i - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === 'Enter') {
        if (filtered[activeIndex]) {
          e.preventDefault();
          onSelect(filtered[activeIndex]);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [filtered, activeIndex, onSelect, onClose]);

  const grouped = useMemo(() => {
    const map = new Map<string, { item: SlashCommandItem; flatIndex: number }[]>();
    filtered.forEach((item, idx) => {
      if (!map.has(item.category)) map.set(item.category, []);
      map.get(item.category)!.push({ item, flatIndex: idx });
    });
    return Array.from(map.entries());
  }, [filtered]);

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div
        ref={listRef}
        role="listbox"
        aria-label="Slash command menu"
        className="fixed z-50 w-80 max-h-80 overflow-y-auto rounded-xl bg-white dark:bg-[#1C1C20] border border-neutral-200 dark:border-[#27272E] shadow-2xl p-1.5"
        style={{
          top: Math.min(position.top, window.innerHeight - 336),
          left: Math.min(position.left, window.innerWidth - 336),
        }}
      >
        {filtered.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-neutral-400">
            No commands matching &ldquo;/{query}&rdquo;
          </div>
        ) : (
          grouped.map(([category, entries]) => (
            <div key={category} className="mb-1.5 last:mb-0">
              <div className="px-2.5 py-1 text-[11px] font-medium text-neutral-400 dark:text-[#666672]">
                {category}
              </div>
              {entries.map(({ item, flatIndex }) => (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={flatIndex === activeIndex}
                  onMouseEnter={() => setActiveIndex(flatIndex)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onSelect(item);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left transition-colors ${
                    flatIndex === activeIndex
                      ? 'bg-neutral-100 dark:bg-[#232329] text-neutral-900 dark:text-neutral-50'
                      : 'text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  <span className="w-8 h-8 rounded-md border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#1C1C20] flex items-center justify-center shrink-0 text-neutral-600 dark:text-neutral-300">
                    {item.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium truncate">{item.label}</div>
                    <div className="text-[11px] text-neutral-400 dark:text-[#666672] truncate">
                      {item.description}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ))
        )}
      </div>
    </>
  );
};
