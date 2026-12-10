import type { SocialState } from './social';
export * from './social';

export type BlockColor =
  | 'default'
  | 'gray'
  | 'brown'
  | 'orange'
  | 'yellow'
  | 'green'
  | 'blue'
  | 'purple'
  | 'pink'
  | 'red';

export const BLOCK_COLORS: BlockColor[] = [
  'default',
  'gray',
  'brown',
  'orange',
  'yellow',
  'green',
  'blue',
  'purple',
  'pink',
  'red',
];

export type BlockType =
  | 'paragraph'
  | 'heading_1'
  | 'heading_2'
  | 'heading_3'
  | 'heading_4'
  | 'bulleted_list'
  | 'numbered_list'
  | 'todo'
  | 'toggle'
  | 'toggle_h1'
  | 'toggle_h2'
  | 'toggle_h3'
  | 'quote'
  | 'callout'
  | 'divider'
  | 'table'
  | 'child_page'
  | 'image'
  | 'media'
  | 'bookmark'
  | 'code'
  | 'equation'
  | 'toc'
  | 'breadcrumb'
  | 'synced_block'
  | 'button'
  | 'column_list'
  | 'column'
  | 'database_view'
  | 'whiteboard';

export type WhiteboardBrushTip =
  | 'pen'
  | 'marker'
  | 'pencil'
  | 'highlighter'
  | 'calligraphy'
  | 'eraser';

export type WhiteboardBackground = 'blank' | 'dots' | 'lined';

export interface WhiteboardPoint {
  x: number;
  y: number;
  pressure?: number;
}

export interface WhiteboardStroke {
  id: string;
  tip: WhiteboardBrushTip;
  color: string;
  size: number;
  points: WhiteboardPoint[];
}

export interface WhiteboardData {
  strokes: WhiteboardStroke[];
  background: WhiteboardBackground;
  height?: number;
  snapshotDataUrl?: string;
}

export interface BlockProperties {
  textColor?: BlockColor;
  bgColor?: BlockColor;
  checked?: boolean;
  isOpen?: boolean;
  icon?: string;
  language?: string;
  url?: string;
  caption?: string;
  widthPercent?: number; // For resizable images or column widths
  mediaKind?: 'audio' | 'video' | 'file';
  fileName?: string;
  bookmarkTitle?: string;
  bookmarkDescription?: string;
  childPageId?: string;
  databaseId?: string;
  viewId?: string;
  syncedGroupId?: string;
  tableData?: string[][]; // For simple static table
  tableHasHeader?: boolean;
  buttonLabel?: string;
  buttonIcon?: string;
  buttonActions?: AutomationAction[];
  whiteboardData?: WhiteboardData;
}

export interface Block {
  id: string;
  type: BlockType;
  parentId: string | null; // Page id or parent block id
  content: string; // Supports inline HTML/Markdown formatting (bold, italic, underline, strike, code, links, colors, mentions, inline math)
  properties: BlockProperties;
  children: Block[];
}

export type PageFont = 'sans' | 'serif' | 'mono';

export interface PageStyle {
  font: PageFont;
  smallText: boolean;
  fullWidth: boolean;
  locked: boolean;
}

export interface Page {
  id: string;
  title: string;
  icon: string; // Emoji or Base64 data URL
  cover: string; // CSS gradient, solid color, or Base64 data URL
  coverPosition: number; // 0 to 100 (object-position Y%)
  parentId: string | null; // null = top-level workspace page, or another pageId, or databaseId (when isDatabaseItem)
  spaceId?: string; // undefined or 'private' = Private Folio OS; serverId = Server Workspace Channel
  databaseId?: string; // If this page is an item inside a database
  isDatabasePage?: boolean; // Full-page database wrapper
  fullPageDatabaseId?: string;
  isFavorite: boolean;
  isTrashed: boolean;
  isPublic: boolean; // For export privacy filter
  style: PageStyle;
  blocks: Block[];
  propertyValues: Record<string, any>; // Database item property values keyed by propertyId
  uniqueNumber?: number;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
  lastEditedBy?: string;
}

export type PropertyType =
  | 'title'
  | 'text'
  | 'number'
  | 'select'
  | 'multi_select'
  | 'status'
  | 'date'
  | 'person'
  | 'files'
  | 'checkbox'
  | 'url'
  | 'email'
  | 'phone'
  | 'formula'
  | 'relation'
  | 'rollup'
  | 'created_time'
  | 'created_by'
  | 'last_edited_time'
  | 'last_edited_by'
  | 'unique_id'
  | 'button';

export const ALL_NOTION_PROPERTY_TYPES: PropertyType[] = [
  'title',
  'text',
  'number',
  'select',
  'multi_select',
  'status',
  'date',
  'person',
  'files',
  'checkbox',
  'url',
  'email',
  'phone',
  'formula',
  'relation',
  'rollup',
  'created_time',
  'created_by',
  'last_edited_time',
  'last_edited_by',
  'unique_id',
  'button',
];

export type NumberFormat = 'plain' | 'currency' | 'percent' | 'bar' | 'ring';

export interface SelectOption {
  id: string;
  name: string;
  color: BlockColor;
  statusGroup?: 'todo' | 'in_progress' | 'complete';
}

export interface RelationConfig {
  targetDatabaseId: string;
  twoWay: boolean;
  syncedPropertyId?: string;
  limit: 'unlimited' | 'single';
}

export type RollupAggregation =
  | 'show_original'
  | 'show_unique'
  | 'count_all'
  | 'count_values'
  | 'count_empty'
  | 'count_checked'
  | 'percent_checked'
  | 'sum'
  | 'average'
  | 'min'
  | 'max'
  | 'earliest_date'
  | 'latest_date';

export interface RollupConfig {
  relationPropertyId: string;
  targetPropertyId: string;
  aggregation: RollupAggregation;
}

export interface FormulaConfig {
  expression: string;
}

export interface ButtonConfig {
  label: string;
  actions: AutomationAction[];
}

export interface DatabaseProperty {
  id: string;
  name: string;
  type: PropertyType;
  width?: number;
  options?: SelectOption[];
  numberFormat?: NumberFormat;
  currencySymbol?: string;
  progressMax?: number;
  uniqueIdPrefix?: string;
  relation?: RelationConfig;
  rollup?: RollupConfig;
  formula?: FormulaConfig;
  button?: ButtonConfig;
}

export type ViewType =
  | 'table'
  | 'board'
  | 'calendar'
  | 'gallery'
  | 'list'
  | 'timeline'
  | 'chart'
  | 'feed'
  | 'map';

export type FilterOperator =
  | 'equals'
  | 'not_equals'
  | 'contains'
  | 'not_contains'
  | 'is_empty'
  | 'is_not_empty'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'is_checked'
  | 'is_unchecked'
  | 'before'
  | 'after';

export interface FilterRule {
  id: string;
  propertyId: string;
  operator: FilterOperator;
  value: any;
}

export interface FilterGroup {
  id: string;
  combinator: 'AND' | 'OR';
  rules: FilterRule[];
  groups: FilterGroup[];
}

export interface SortRule {
  id: string;
  propertyId: string;
  direction: 'asc' | 'desc';
}

export type TableCalcType =
  | 'none'
  | 'count_all'
  | 'count_values'
  | 'count_empty'
  | 'count_checked'
  | 'percent_checked'
  | 'sum'
  | 'average'
  | 'min'
  | 'max'
  | 'range';

export interface ChartConfig {
  chartType: 'bar' | 'line' | 'donut';
  xAxisPropertyId: string;
  yAxisMode: 'count' | 'sum' | 'average';
  yAxisPropertyId?: string;
}

export interface DatabaseView {
  id: string;
  name: string;
  type: ViewType;
  visiblePropertyIds: string[];
  filters: FilterGroup;
  sorts: SortRule[];
  groupByPropertyId?: string;
  subGroupByPropertyId?: string;
  hideEmptyGroups?: boolean;
  datePropertyId?: string; // For Calendar & Timeline
  chartConfig?: ChartConfig;
  calculations: Record<string, TableCalcType>;
  cardPreview?: 'cover' | 'content' | 'none';
  timelineScale?: 'week' | 'month' | 'quarter';
}

export interface DatabaseTemplate {
  id: string;
  name: string;
  icon: string;
  propertyValues: Record<string, any>;
  blocks: Block[];
}

export type AutomationTrigger =
  | { type: 'page_added' }
  | { type: 'property_edited'; propertyId: string; matchValue?: string }
  | { type: 'recurring'; intervalMinutes: number; lastRunAt?: string };

export type AutomationAction =
  | {
      id: string;
      type: 'insert_blocks';
      blocks: Block[];
    }
  | {
      id: string;
      type: 'add_page_to_db';
      databaseId: string;
      title: string;
      propertyValues: Record<string, any>;
    }
  | {
      id: string;
      type: 'edit_property';
      propertyId: string;
      value: any;
    }
  | {
      id: string;
      type: 'edit_pages_in_db';
      databaseId: string;
      filterPropertyId?: string;
      filterValue?: string;
      targetPropertyId: string;
      newValue: any;
    }
  | {
      id: string;
      type: 'define_variable';
      variableName: string;
      mode: 'formula' | 'random_choice';
      expression: string; // Formula expression or comma-separated options
    }
  | {
      id: string;
      type: 'open_page';
      pageId?: string;
      url?: string;
    }
  | {
      id: string;
      type: 'show_confirmation';
      message: string;
    };

export interface DatabaseAutomation {
  id: string;
  name: string;
  enabled: boolean;
  trigger: AutomationTrigger;
  actions: AutomationAction[];
}

export interface Database {
  id: string;
  name: string;
  icon: string;
  description?: string;
  spaceId?: string;
  showTitle?: boolean;
  openPagesIn?: PeekMode;
  enableSubItems?: boolean;
  properties: DatabaseProperty[];
  views: DatabaseView[];
  templates: DatabaseTemplate[];
  automations: DatabaseAutomation[];
  nextUniqueNumber: number;
}

export interface GlobalVariable {
  id: string;
  name: string;
  value: string;
  type: 'number' | 'text' | 'boolean';
  description?: string;
}

export type PeekMode = 'side' | 'center' | 'full';
export type EmojiAnimationMode = 'always' | 'hover' | 'off';

export interface WorkspaceSettings {
  workspaceName: string;
  workspaceIcon: string;
  theme: 'light' | 'dark';
  accentColor: string;
  emojiAnimation?: EmojiAnimationMode;
  peekMode: PeekMode;
  sidebarWidth?: number; // 200 to 420px
  globalVariables: GlobalVariable[];
  modules: {
    favorites: boolean;
    databases: boolean;
    automations: boolean;
    trash: boolean;
  };
  exportOnlyPublic: boolean;
  exportIncludeSocial?: boolean;
  lastUsedTextColor: BlockColor;
  lastUsedBgColor: BlockColor;
}

export interface SyncedBlockGroup {
  id: string;
  content: string;
  type: BlockType;
  properties: BlockProperties;
}

export interface WorkspaceState {
  version: number;
  pages: Record<string, Page>;
  pageOrder: string[]; // Top-level non-database-item page IDs
  databases: Record<string, Database>;
  syncedBlocks: Record<string, SyncedBlockGroup>;
  settings: WorkspaceSettings;
  activePageId: string;
  splitPageId?: string | null;
  historyBack: string[];
  historyForward: string[];
  peekPageId: string | null;
  peekDatabaseId: string | null;
  peekViewId: string | null;
  social?: SocialState;
}

export interface DateValue {
  start: string; // ISO YYYY-MM-DD or YYYY-MM-DDTHH:mm
  end?: string;
  includeTime?: boolean;
}

export interface FileAttachment {
  id: string;
  name: string;
  dataUrl: string;
  mimeType: string;
  size: number;
}
