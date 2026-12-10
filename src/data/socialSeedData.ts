import {
  BotDefinition,
  ChatMessage,
  Database,
  DirectConversation,
  ForumPost,
  GifPreset,
  MediaGalleryItem,
  Page,
  Server,
  SocialState,
  UserProfile,
  VoiceParticipant,
} from '../types/workspace';
import {
  createDefaultAboutTrajectory,
  createSeededFeedPosts,
  createSeededLearningState,
  createSeededStatuses,
} from './learningSeedData';
import {
  createSeededBoardListings,
  createSeededGames,
  createSeededJobsHub,
  createSeededPoliticalMeasures,
  DEFAULT_BOARD_VISIBLE_TYPES,
} from './communityHubsSeedData';
import {
  createSeededBroadcastState,
  createSeededDemocracyState,
} from './broadcastDemocracySeedData';

const NOW = new Date().toISOString();

function minutesAgo(mins: number): string {
  return new Date(Date.now() - mins * 60_000).toISOString();
}

function makeAnimatedSvgGif(title: string, bg: string, fg: string, accent: string, shape: 'wave' | 'orbit' | 'bars' | 'spark' | 'grid' | 'pulse'): string {
  let anim = '';
  if (shape === 'wave') {
    anim = `<path d="M0 110 Q60 75 120 110 T240 110 T360 110" fill="none" stroke="${accent}" stroke-width="4" stroke-linecap="round">
      <animate attributeName="d" dur="2.6s" repeatCount="indefinite" values="M0 110 Q60 75 120 110 T240 110 T360 110;M0 110 Q60 145 120 110 T240 110 T360 110;M0 110 Q60 75 120 110 T240 110 T360 110"/>
    </path>
    <circle cx="160" cy="84" r="10" fill="${fg}"><animate attributeName="cy" dur="2.6s" repeatCount="indefinite" values="84;102;84"/></circle>`;
  } else if (shape === 'orbit') {
    anim = `<circle cx="160" cy="88" r="36" fill="none" stroke="${fg}" stroke-opacity="0.22" stroke-width="2"/>
    <circle cx="160" cy="88" r="14" fill="${accent}"/>
    <g><animateTransform attributeName="transform" type="rotate" from="0 160 88" to="360 160 88" dur="3.4s" repeatCount="indefinite"/>
      <circle cx="196" cy="88" r="7" fill="${fg}"/>
    </g>`;
  } else if (shape === 'bars') {
    anim = [0, 1, 2, 3, 4].map((i) => {
      const x = 104 + i * 26;
      return `<rect x="${x}" y="68" width="14" height="44" rx="4" fill="${i % 2 === 0 ? accent : fg}">
        <animate attributeName="height" dur="${1.1 + i * 0.2}s" repeatCount="indefinite" values="18;54;18"/>
        <animate attributeName="y" dur="${1.1 + i * 0.2}s" repeatCount="indefinite" values="98;62;98"/>
      </rect>`;
    }).join('');
  } else if (shape === 'spark') {
    anim = `<polygon points="160,46 171,78 204,88 171,98 160,130 149,98 116,88 149,78" fill="${accent}">
      <animateTransform attributeName="transform" type="scale" additive="sum" dur="1.8s" repeatCount="indefinite" values="1;1.12;1"/>
    </polygon>
    <circle cx="105" cy="60" r="4" fill="${fg}"><animate attributeName="opacity" dur="1.4s" repeatCount="indefinite" values="0.2;1;0.2"/></circle>
    <circle cx="215" cy="116" r="5" fill="${fg}"><animate attributeName="opacity" dur="1.7s" repeatCount="indefinite" values="1;0.2;1"/></circle>`;
  } else if (shape === 'grid') {
    anim = [0, 1, 2].map((r) => [0, 1, 2].map((c) => {
      const x = 114 + c * 34;
      const y = 44 + r * 30;
      const dur = 1.6 + (r + c) * 0.25;
      return `<rect x="${x}" y="${y}" width="24" height="22" rx="4" fill="${(r + c) % 2 === 0 ? accent : fg}">
        <animate attributeName="opacity" dur="${dur}s" repeatCount="indefinite" values="0.25;0.95;0.25"/>
      </rect>`;
    }).join('')).join('');
  } else {
    anim = `<circle cx="160" cy="88" r="16" fill="${accent}"/>
    <circle cx="160" cy="88" r="24" fill="none" stroke="${accent}" stroke-width="3">
      <animate attributeName="r" dur="2s" repeatCount="indefinite" values="18;48"/>
      <animate attributeName="opacity" dur="2s" repeatCount="indefinite" values="0.9;0"/>
    </circle>`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" width="320" height="180">
    <rect width="320" height="180" rx="14" fill="${bg}"/>
    ${anim}
    <text x="160" y="158" text-anchor="middle" fill="${fg}" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="600" letter-spacing="0.04em">${title}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const OFFLINE_GIF_PRESETS: GifPreset[] = [
  {
    id: 'gif_ship_it',
    title: 'Ship It',
    tags: ['ship', 'launch', 'celebrate', 'done', 'release'],
    url: makeAnimatedSvgGif('SHIPPED & LIVE', '#0f172a', '#f8fafc', '#2563eb', 'spark'),
  },
  {
    id: 'gif_deep_focus',
    title: 'Deep Focus',
    tags: ['focus', 'work', 'study', 'flow', 'calm'],
    url: makeAnimatedSvgGif('DEEP FOCUS MODE', '#18181b', '#e4e4e7', '#059669', 'wave'),
  },
  {
    id: 'gif_syncing',
    title: 'Local Sync',
    tags: ['sync', 'data', 'orbit', 'research', 'thinking'],
    url: makeAnimatedSvgGif('SYNCING NOTES', '#1e293b', '#f1f5f9', '#38bdf8', 'orbit'),
  },
  {
    id: 'gif_audio_vibes',
    title: 'Study Lo-Fi',
    tags: ['music', 'voice', 'huddle', 'audio', 'vibes'],
    url: makeAnimatedSvgGif('LO-FI HUDDLE', '#1c1917', '#fafaf9', '#d97706', 'bars'),
  },
  {
    id: 'gif_grid_craft',
    title: 'Grid Systems',
    tags: ['design', 'grid', 'typography', 'clean', 'ui'],
    url: makeAnimatedSvgGif('GRID ALIGNMENT', '#f4f4f5', '#18181b', '#2563eb', 'grid'),
  },
  {
    id: 'gif_ping_pulse',
    title: 'Signal Received',
    tags: ['ping', 'radar', 'ready', 'ok', 'ack'],
    url: makeAnimatedSvgGif('SIGNAL RECEIVED', '#171717', '#fafafa', '#10b981', 'pulse'),
  },
];

export const GENERATED_ASSETS = {
  ariaAvatar: '/src/assets/images/avatar_aria_chen_1796248268373.jpg',
  marcusAvatar: '/src/assets/images/avatar_marcus_vance_1796248268682.jpg',
  elenaAvatar: '/src/assets/images/avatar_elena_rostova_1796248270448.jpg',
  deskShowcase: '/src/assets/images/showcase_desk_atelier_1796248271416.jpg',
  typographyShowcase: '/src/assets/images/showcase_typography_poster_1796248271333.jpg',
  coastalFilm: '/src/assets/images/showcase_coastal_film_1796248272072.jpg',
  pinBrutalistConcrete: '/src/assets/images/pin_brutalist_concrete_1796261122202.jpg',
  pinCeramicAtelier: '/src/assets/images/pin_ceramic_atelier_1796261120156.jpg',
  shortTokyoRain: '/src/assets/images/short_tokyo_rain_1796261119766.jpg',
  shortKineticType: '/src/assets/images/short_kinetic_type_1796261120144.jpg',
  videoSynthModular: '/src/assets/images/video_synth_modular_1796261120024.jpg',
};

export interface SeededSocialBundle {
  social: SocialState;
  serverPages: Record<string, Page>;
  serverDatabases: Record<string, Database>;
}

export function createSeededSocialBundle(): SeededSocialBundle {
  const srvAtelierId = 'srv_atelier';
  const srvCreatorId = 'srv_creator';

  // Server 1 Workspace Pages & DB
  const atelierWikiPageId = 'page_srv_atelier_wiki';
  const atelierArchSubpageId = 'page_srv_atelier_arch';
  const atelierScratchpadId = 'page_srv_atelier_scratchpad';
  const atelierPapersDbId = 'db_srv_atelier_papers';
  const paper1Id = 'page_srv_paper_1';
  const paper2Id = 'page_srv_paper_2';
  const paper3Id = 'page_srv_paper_3';

  // Server 2 Workspace Pages & DB
  const creatorBoardPageId = 'page_srv_creator_board';
  const creatorScratchpadId = 'page_srv_creator_scratchpad';
  const creatorShotsDbId = 'db_srv_creator_shots';
  const shot1Id = 'page_srv_shot_1';
  const shot2Id = 'page_srv_shot_2';

  const atelierPapersDb: Database = {
    id: atelierPapersDbId,
    name: 'Research Papers & Benchmarks',
    icon: '📑',
    spaceId: srvAtelierId,
    description: 'Shared reading queue & benchmark synthesis linked to #research-feed via bots.',
    nextUniqueNumber: 4,
    properties: [
      { id: 'rp_title', name: 'Paper / Note', type: 'title', width: 220 },
      { id: 'rp_uid', name: 'Ref', type: 'unique_id', uniqueIdPrefix: 'RES', width: 72 },
      {
        id: 'rp_status',
        name: 'Stage',
        type: 'status',
        width: 118,
        options: [
          { id: 'rps_read', name: 'Reading', color: 'blue', statusGroup: 'in_progress' },
          { id: 'rps_synth', name: 'Synthesized', color: 'green', statusGroup: 'complete' },
          { id: 'rps_queue', name: 'Queued', color: 'gray', statusGroup: 'todo' },
        ],
      },
      {
        id: 'rp_domain',
        name: 'Domain',
        type: 'select',
        width: 120,
        options: [
          { id: 'rpd_crdt', name: 'Local-First', color: 'purple' },
          { id: 'rpd_ui', name: 'Typography', color: 'orange' },
          { id: 'rpd_sys', name: 'Storage', color: 'blue' },
        ],
      },
      { id: 'rp_done', name: 'Reviewed', type: 'checkbox', width: 88 },
      {
        id: 'rp_signal',
        name: 'Signal Score',
        type: 'number',
        numberFormat: 'bar',
        progressMax: 100,
        width: 120,
      },
    ],
    views: [
      {
        id: 'v_rp_table',
        name: 'All Papers',
        type: 'table',
        visiblePropertyIds: ['rp_title', 'rp_uid', 'rp_status', 'rp_domain', 'rp_done', 'rp_signal'],
        filters: { id: 'fg_rp_1', combinator: 'AND', rules: [], groups: [] },
        sorts: [{ id: 's_rp_1', propertyId: 'rp_signal', direction: 'desc' }],
        calculations: { rp_title: 'count_all', rp_signal: 'average' },
      },
      {
        id: 'v_rp_board',
        name: 'Reading Board',
        type: 'board',
        visiblePropertyIds: ['rp_title', 'rp_domain', 'rp_signal'],
        filters: { id: 'fg_rp_2', combinator: 'AND', rules: [], groups: [] },
        sorts: [],
        groupByPropertyId: 'rp_status',
        calculations: {},
      },
    ],
    templates: [],
    automations: [],
  };

  const creatorShotsDb: Database = {
    id: creatorShotsDbId,
    name: 'Editorial Shot List',
    icon: '🎬',
    spaceId: srvCreatorId,
    description: 'Film & photography production tracker for Creator Lounge.',
    nextUniqueNumber: 3,
    properties: [
      { id: 'cs_title', name: 'Scene / Shoot', type: 'title', width: 220 },
      {
        id: 'cs_status',
        name: 'Status',
        type: 'status',
        width: 120,
        options: [
          { id: 'css_prep', name: 'Pre-Prod', color: 'gray', statusGroup: 'todo' },
          { id: 'css_edit', name: 'Color Grade', color: 'blue', statusGroup: 'in_progress' },
          { id: 'css_pub', name: 'Published', color: 'green', statusGroup: 'complete' },
        ],
      },
      { id: 'cs_done', name: 'Delivered', type: 'checkbox', width: 92 },
    ],
    views: [
      {
        id: 'v_cs_table',
        name: 'Shot List',
        type: 'table',
        visiblePropertyIds: ['cs_title', 'cs_status', 'cs_done'],
        filters: { id: 'fg_cs_1', combinator: 'AND', rules: [], groups: [] },
        sorts: [],
        calculations: { cs_title: 'count_all' },
      },
    ],
    templates: [],
    automations: [],
  };

  const atelierWebsitePageId = 'page_srv_atelier_website';
  const creatorWebsitePageId = 'page_srv_creators_website';

  const serverPages: Record<string, Page> = {
    [atelierWebsitePageId]: {
      id: atelierWebsitePageId,
      title: 'Atelier — Research Collective',
      icon: '🏛️',
      cover: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 60%, #1e293b 100%)',
      coverPosition: 50,
      parentId: null,
      spaceId: srvAtelierId,
      isFavorite: false,
      isTrashed: false,
      isPublic: true,
      style: { font: 'sans', smallText: false, fullWidth: true, locked: false },
      propertyValues: {},
      createdAt: NOW,
      updatedAt: NOW,
      blocks: [
        {
          id: 'blk_at_site_hero',
          type: 'callout',
          parentId: atelierWebsitePageId,
          content: '<strong>Public Research Collective:</strong> We investigate local-first software, Swiss typographic grids, and calm personal computing. Every RFC and benchmark below is open for public deliberation.',
          properties: { icon: '🏛️', bgColor: 'blue' },
          children: [],
        },
        {
          id: 'blk_at_site_h2_1',
          type: 'heading_2',
          parentId: atelierWebsitePageId,
          content: 'Our Charter & Active Research Pillars',
          properties: {},
          children: [],
        },
        {
          id: 'blk_at_site_cols',
          type: 'column_list',
          parentId: atelierWebsitePageId,
          content: '',
          properties: {},
          children: [
            {
              id: 'blk_at_site_col1',
              type: 'column',
              parentId: 'blk_at_site_cols',
              content: '',
              properties: {},
              children: [
                {
                  id: 'blk_at_site_c1_h3',
                  type: 'heading_3',
                  parentId: 'blk_at_site_col1',
                  content: '01. Local-First Systems',
                  properties: {},
                  children: [],
                },
                {
                  id: 'blk_at_site_c1_p',
                  type: 'paragraph',
                  parentId: 'blk_at_site_col1',
                  content: 'Zero-server durability using browser IndexedDB, deterministic undo histories, and single-file archival snapshots.',
                  properties: {},
                  children: [],
                },
              ],
            },
            {
              id: 'blk_at_site_col2',
              type: 'column',
              parentId: 'blk_at_site_cols',
              content: '',
              properties: {},
              children: [
                {
                  id: 'blk_at_site_c2_h3',
                  type: 'heading_3',
                  parentId: 'blk_at_site_col2',
                  content: '02. Calm Interface Craft',
                  properties: {},
                  children: [],
                },
                {
                  id: 'blk_at_site_c2_p',
                  type: 'paragraph',
                  parentId: 'blk_at_site_col2',
                  content: 'Matte Obsidian luminance studies, optical dark-mode contrast, and distraction-free progressive disclosure.',
                  properties: {},
                  children: [],
                },
              ],
            },
          ],
        },
        {
          id: 'blk_at_site_h2_2',
          type: 'heading_2',
          parentId: atelierWebsitePageId,
          content: 'Public Benchmark Index',
          properties: {},
          children: [],
        },
        {
          id: 'blk_at_site_db',
          type: 'database_view',
          parentId: atelierWebsitePageId,
          content: '',
          properties: { databaseId: atelierPapersDbId, viewId: 'v_rp_table' },
          children: [],
        },
      ],
    },
    [creatorWebsitePageId]: {
      id: creatorWebsitePageId,
      title: 'Creator Lounge — Studio & Film Collective',
      icon: '🎞️',
      cover: 'linear-gradient(135deg, #18181b 0%, #064e3b 100%)',
      coverPosition: 50,
      parentId: null,
      spaceId: srvCreatorId,
      isFavorite: false,
      isTrashed: false,
      isPublic: true,
      style: { font: 'serif', smallText: false, fullWidth: true, locked: false },
      propertyValues: {},
      createdAt: NOW,
      updatedAt: NOW,
      blocks: [
        {
          id: 'blk_cr_site_hero',
          type: 'callout',
          parentId: creatorWebsitePageId,
          content: '<strong>Creator Lounge Front Page:</strong> An open studio for independent filmmakers, photographers, and essayists sharing weekly screenings, color grades, and public critiques.',
          properties: { icon: '🎞️', bgColor: 'green' },
          children: [],
        },
        {
          id: 'blk_cr_site_h2',
          type: 'heading_2',
          parentId: creatorWebsitePageId,
          content: 'Current Production Slate',
          properties: {},
          children: [],
        },
        {
          id: 'blk_cr_site_db',
          type: 'database_view',
          parentId: creatorWebsitePageId,
          content: '',
          properties: { databaseId: creatorShotsDbId, viewId: 'v_cs_table' },
          children: [],
        },
      ],
    },
    [atelierWikiPageId]: {
      id: atelierWikiPageId,
      title: 'Research Wiki & Index',
      icon: '📐',
      cover: 'linear-gradient(135deg, #1e293b 0%, #334155 100%)',
      coverPosition: 50,
      parentId: null,
      spaceId: srvAtelierId,
      isFavorite: false,
      isTrashed: false,
      isPublic: true,
      style: { font: 'sans', smallText: false, fullWidth: true, locked: false },
      propertyValues: {},
      createdAt: NOW,
      updatedAt: NOW,
      blocks: [
        {
          id: 'blk_at_callout',
          type: 'callout',
          parentId: atelierWikiPageId,
          content: '<strong>Atelier Workspace Channel:</strong> Full Folio OS editing right inside the server. Use <code>/wiki</code> or <code>/capture</code> in <code>#general</code> to query or append items here.',
          properties: { icon: '🏛️', bgColor: 'blue' },
          children: [],
        },
        {
          id: 'blk_at_h2',
          type: 'heading_2',
          parentId: atelierWikiPageId,
          content: 'Shared Research Papers & Benchmarks',
          properties: {},
          children: [],
        },
        {
          id: 'blk_at_db',
          type: 'database_view',
          parentId: atelierWikiPageId,
          content: '',
          properties: { databaseId: atelierPapersDbId, viewId: 'v_rp_table' },
          children: [],
        },
        {
          id: 'blk_at_subref',
          type: 'child_page',
          parentId: atelierWikiPageId,
          content: 'Architecture Notes & Protocols',
          properties: { childPageId: atelierArchSubpageId },
          children: [],
        },
      ],
    },
    [atelierArchSubpageId]: {
      id: atelierArchSubpageId,
      title: 'Architecture Notes & Protocols',
      icon: '🧩',
      cover: '',
      coverPosition: 50,
      parentId: atelierWikiPageId,
      spaceId: srvAtelierId,
      isFavorite: false,
      isTrashed: false,
      isPublic: true,
      style: { font: 'sans', smallText: false, fullWidth: false, locked: false },
      propertyValues: {},
      createdAt: NOW,
      updatedAt: NOW,
      blocks: [
        {
          id: 'blk_at_arch_1',
          type: 'heading_2',
          parentId: atelierArchSubpageId,
          content: 'Offline-First Synchronization Principles',
          properties: {},
          children: [],
        },
        {
          id: 'blk_at_arch_2',
          type: 'bulleted_list',
          parentId: atelierArchSubpageId,
          content: '<strong>Zero-server durability:</strong> All documents, relational views, and chat archives serialize deterministically into IndexedDB and single-file HTML snapshots.',
          properties: {},
          children: [],
        },
        {
          id: 'blk_at_arch_3',
          type: 'bulleted_list',
          parentId: atelierArchSubpageId,
          content: '<strong>Progressive disclosure:</strong> Keep private writing serene by default; reveal social rooms only when switching context.',
          properties: {},
          children: [],
        },
      ],
    },
    [atelierScratchpadId]: {
      id: atelierScratchpadId,
      title: 'Study Lounge Live Scratchpad',
      icon: '🗒️',
      cover: '',
      coverPosition: 50,
      parentId: null,
      spaceId: srvAtelierId,
      isFavorite: false,
      isTrashed: false,
      isPublic: true,
      style: { font: 'sans', smallText: true, fullWidth: true, locked: false },
      propertyValues: {},
      createdAt: NOW,
      updatedAt: NOW,
      blocks: [
        {
          id: 'blk_at_sc_1',
          type: 'heading_3',
          parentId: atelierScratchpadId,
          content: 'Huddle Agenda — Local-First Sync Review',
          properties: {},
          children: [],
        },
        {
          id: 'blk_at_sc_2',
          type: 'todo',
          parentId: atelierScratchpadId,
          content: 'Walk through IndexedDB snapshot export benchmarks with Aria',
          properties: { checked: true },
          children: [],
        },
        {
          id: 'blk_at_sc_3',
          type: 'todo',
          parentId: atelierScratchpadId,
          content: 'Test /capture command from #general into Research Papers database',
          properties: { checked: false },
          children: [],
        },
      ],
    },
    [paper1Id]: {
      id: paper1Id,
      title: 'Local-First Software: You Own Your Data',
      icon: '📄',
      cover: '',
      coverPosition: 50,
      parentId: atelierPapersDbId,
      databaseId: atelierPapersDbId,
      spaceId: srvAtelierId,
      isFavorite: false,
      isTrashed: false,
      isPublic: true,
      uniqueNumber: 1,
      style: { font: 'sans', smallText: false, fullWidth: false, locked: false },
      propertyValues: { rp_status: 'Synthesized', rp_domain: 'Local-First', rp_done: true, rp_signal: 96 },
      createdAt: NOW,
      updatedAt: NOW,
      blocks: [
        {
          id: 'blk_p1_1',
          type: 'paragraph',
          parentId: paper1Id,
          content: 'Foundational blueprint for local-first workspaces: instant reads, offline persistence, and user ownership.',
          properties: {},
          children: [],
        },
      ],
    },
    [paper2Id]: {
      id: paper2Id,
      title: 'Swiss Grid Systems in Digital Editorial Tools',
      icon: '📐',
      cover: '',
      coverPosition: 50,
      parentId: atelierPapersDbId,
      databaseId: atelierPapersDbId,
      spaceId: srvAtelierId,
      isFavorite: false,
      isTrashed: false,
      isPublic: true,
      uniqueNumber: 2,
      style: { font: 'sans', smallText: false, fullWidth: false, locked: false },
      propertyValues: { rp_status: 'Reading', rp_domain: 'Typography', rp_done: false, rp_signal: 88 },
      createdAt: NOW,
      updatedAt: NOW,
      blocks: [
        {
          id: 'blk_p2_1',
          type: 'paragraph',
          parentId: paper2Id,
          content: 'Applying calm typography, tabular alignment, and strict hierarchy to calm knowledge software.',
          properties: {},
          children: [],
        },
      ],
    },
    [paper3Id]: {
      id: paper3Id,
      title: 'Single-File HTML Self-Bootstrapping Archives',
      icon: '📦',
      cover: '',
      coverPosition: 50,
      parentId: atelierPapersDbId,
      databaseId: atelierPapersDbId,
      spaceId: srvAtelierId,
      isFavorite: false,
      isTrashed: false,
      isPublic: true,
      uniqueNumber: 3,
      style: { font: 'sans', smallText: false, fullWidth: false, locked: false },
      propertyValues: { rp_status: 'Queued', rp_domain: 'Storage', rp_done: false, rp_signal: 82 },
      createdAt: NOW,
      updatedAt: NOW,
      blocks: [
        {
          id: 'blk_p3_1',
          type: 'paragraph',
          parentId: paper3Id,
          content: 'Long-term preservation patterns for personal operating systems with zero external runtime dependencies.',
          properties: {},
          children: [],
        },
      ],
    },
    [creatorBoardPageId]: {
      id: creatorBoardPageId,
      title: 'Production Board & Shot List',
      icon: '🎬',
      cover: 'linear-gradient(135deg, #27272a 0%, #3f3f46 100%)',
      coverPosition: 50,
      parentId: null,
      spaceId: srvCreatorId,
      isFavorite: false,
      isTrashed: false,
      isPublic: true,
      style: { font: 'sans', smallText: false, fullWidth: true, locked: false },
      propertyValues: {},
      createdAt: NOW,
      updatedAt: NOW,
      blocks: [
        {
          id: 'blk_cr_1',
          type: 'paragraph',
          parentId: creatorBoardPageId,
          content: 'Active editorial essays, short documentaries, and studio photography runs.',
          properties: {},
          children: [],
        },
        {
          id: 'blk_cr_db',
          type: 'database_view',
          parentId: creatorBoardPageId,
          content: '',
          properties: { databaseId: creatorShotsDbId, viewId: 'v_cs_table' },
          children: [],
        },
      ],
    },
    [creatorScratchpadId]: {
      id: creatorScratchpadId,
      title: 'Critique Room Notes',
      icon: '🎙️',
      cover: '',
      coverPosition: 50,
      parentId: null,
      spaceId: srvCreatorId,
      isFavorite: false,
      isTrashed: false,
      isPublic: true,
      style: { font: 'sans', smallText: true, fullWidth: true, locked: false },
      propertyValues: {},
      createdAt: NOW,
      updatedAt: NOW,
      blocks: [
        {
          id: 'blk_cr_sc_1',
          type: 'heading_3',
          parentId: creatorScratchpadId,
          content: 'Weekly Visual Review',
          properties: {},
          children: [],
        },
        {
          id: 'blk_cr_sc_2',
          type: 'bulleted_list',
          parentId: creatorScratchpadId,
          content: 'Color grade notes on Coastal Pavilion film essay (warm interior vs cool sea mist).',
          properties: {},
          children: [],
        },
      ],
    },
    [shot1Id]: {
      id: shot1Id,
      title: 'Coastal Library Pavilion — Blue Hour Essay',
      icon: '🌊',
      cover: '',
      coverPosition: 50,
      parentId: creatorShotsDbId,
      databaseId: creatorShotsDbId,
      spaceId: srvCreatorId,
      isFavorite: false,
      isTrashed: false,
      isPublic: true,
      uniqueNumber: 1,
      style: { font: 'sans', smallText: false, fullWidth: false, locked: false },
      propertyValues: { cs_status: 'Published', cs_done: true },
      createdAt: NOW,
      updatedAt: NOW,
      blocks: [],
    },
    [shot2Id]: {
      id: shot2Id,
      title: 'Swiss Typography Monograph Breakdown',
      icon: '🖨️',
      cover: '',
      coverPosition: 50,
      parentId: creatorShotsDbId,
      databaseId: creatorShotsDbId,
      spaceId: srvCreatorId,
      isFavorite: false,
      isTrashed: false,
      isPublic: true,
      uniqueNumber: 2,
      style: { font: 'sans', smallText: false, fullWidth: false, locked: false },
      propertyValues: { cs_status: 'Color Grade', cs_done: false },
      createdAt: NOW,
      updatedAt: NOW,
      blocks: [],
    },
  };

  const users: Record<string, UserProfile> = {
    user_me: {
      id: 'user_me',
      displayName: 'Alex Rivera',
      handle: 'alex',
      avatar: '',
      banner: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)',
      status: 'online',
      customStatus: 'Building in Folio OS',
      bio: 'Local-first systems builder, researcher, and designer. Curating personal knowledge graphs & quiet collaborative spaces.',
      pinnedPageIds: ['page_start_here'],
      friendIds: ['user_aria', 'user_marcus', 'user_elena'],
      posts: [
        {
          id: 'post_me_1',
          authorId: 'user_me',
          mediaUrl: GENERATED_ASSETS.deskShowcase,
          mediaType: 'image',
          caption: 'Morning studio setup before a deep research block. Paper notebooks + offline-first workspace.',
          tags: ['workspace', 'atelier', 'minimal'],
          createdAt: minutesAgo(320),
          likedBy: ['user_aria', 'user_marcus'],
          comments: [
            {
              id: 'cmt_me_1',
              authorId: 'user_aria',
              content: 'The morning shadow lines on that oak desk are unreal.',
              createdAt: minutesAgo(290),
            },
          ],
        },
      ],
      videos: [
        {
          id: 'vid_me_1',
          authorId: 'user_me',
          title: 'Designing a Calm Local-First Personal OS',
          description: 'Walkthrough of progressive disclosure, multi-column block trees, and single-file offline snapshots.',
          thumbnailUrl: GENERATED_ASSETS.deskShowcase,
          duration: '08:42',
          views: 1240,
          createdAt: minutesAgo(1440),
          likedBy: ['user_aria', 'user_elena'],
          comments: [
            {
              id: 'vcmt_me_1',
              authorId: 'user_marcus',
              content: 'Keeping the social rail hidden until needed is the exact right call.',
              createdAt: minutesAgo(1200),
            },
          ],
        },
      ],
    },
    user_aria: {
      id: 'user_aria',
      displayName: 'Aria Chen',
      handle: 'aria',
      avatar: GENERATED_ASSETS.ariaAvatar,
      banner: 'linear-gradient(135deg, #1e293b 0%, #0f766e 100%)',
      status: 'online',
      customStatus: 'Benchmarking IndexedDB snapshots',
      bio: 'Distributed systems architect & co-founder of Atelier Research Collective. Obsessed with CRDTs, query engines, and tactile documentation.',
      pinnedPageIds: [atelierWikiPageId],
      friendIds: ['user_me', 'user_marcus', 'user_elena'],
      posts: [
        {
          id: 'post_aria_1',
          authorId: 'user_aria',
          mediaUrl: GENERATED_ASSETS.typographyShowcase,
          mediaType: 'image',
          caption: 'Studying Swiss grid specimens to tighten table density and typographic rhythm for our Research Wiki.',
          tags: ['typography', 'grids', 'research'],
          createdAt: minutesAgo(180),
          likedBy: ['user_me', 'user_elena', 'user_marcus'],
          comments: [
            {
              id: 'cmt_aria_1',
              authorId: 'user_elena',
              content: 'Love the cobalt swatch palette alongside the neutral mat.',
              createdAt: minutesAgo(150),
            },
          ],
        },
      ],
      videos: [
        {
          id: 'vid_aria_1',
          authorId: 'user_aria',
          title: 'Formulas 2.0 & Relational Rollups Under the Hood',
          description: 'Deep dive into recursive-descent AST evaluation and zero-latency browser rollup aggregation.',
          thumbnailUrl: GENERATED_ASSETS.typographyShowcase,
          duration: '14:18',
          views: 3420,
          createdAt: minutesAgo(2880),
          likedBy: ['user_me', 'user_marcus'],
          comments: [],
        },
      ],
    },
    user_marcus: {
      id: 'user_marcus',
      displayName: 'Marcus Vance',
      handle: 'marcus',
      avatar: GENERATED_ASSETS.marcusAvatar,
      banner: 'linear-gradient(135deg, #18181b 0%, #3f3f46 100%)',
      status: 'idle',
      customStatus: 'Grading coastal documentary cut',
      bio: 'Filmmaker & visual director hosting Creator Lounge. Documenting architecture, craft, and quiet places to think.',
      pinnedPageIds: [creatorBoardPageId],
      friendIds: ['user_me', 'user_aria'],
      posts: [
        {
          id: 'post_marcus_1',
          authorId: 'user_marcus',
          mediaUrl: GENERATED_ASSETS.coastalFilm,
          mediaType: 'image',
          caption: 'Blue hour frame from the seaside library pavilion shoot. Warm tungsten lamps against misty slate water.',
          tags: ['cinema', 'architecture', 'colorgrade'],
          createdAt: minutesAgo(95),
          likedBy: ['user_me', 'user_aria', 'user_elena'],
          comments: [
            {
              id: 'cmt_marcus_1',
              authorId: 'user_me',
              content: 'Saving this straight into my visual reference database!',
              createdAt: minutesAgo(70),
            },
          ],
        },
      ],
      videos: [
        {
          id: 'vid_marcus_1',
          authorId: 'user_marcus',
          title: 'Architecture of Quiet Spaces — Coastal Library Film',
          description: 'A 16mm-inspired short documentary exploring how coastal light shapes communal reading rooms.',
          thumbnailUrl: GENERATED_ASSETS.coastalFilm,
          duration: '11:05',
          views: 8910,
          createdAt: minutesAgo(4320),
          likedBy: ['user_me', 'user_aria', 'user_elena'],
          comments: [
            {
              id: 'vcmt_marcus_1',
              authorId: 'user_aria',
              content: 'The sound design at 04:20 is extraordinary.',
              createdAt: minutesAgo(3600),
            },
          ],
        },
      ],
    },
    user_elena: {
      id: 'user_elena',
      displayName: 'Elena Rostova',
      handle: 'elena',
      avatar: GENERATED_ASSETS.elenaAvatar,
      banner: 'linear-gradient(135deg, #292524 0%, #78716c 100%)',
      status: 'online',
      customStatus: 'In #study-lounge huddle',
      bio: 'Knowledge engineer & botanical archivist. Building structured reading pipelines and client-side bots.',
      pinnedPageIds: [atelierArchSubpageId],
      friendIds: ['user_me', 'user_aria'],
      posts: [
        {
          id: 'post_elena_1',
          authorId: 'user_elena',
          mediaUrl: OFFLINE_GIF_PRESETS[2].url,
          mediaType: 'gif',
          caption: 'New animated sync indicator I created for our Research Bot embeds.',
          tags: ['motion', 'gif', 'bots'],
          createdAt: minutesAgo(210),
          likedBy: ['user_aria'],
          comments: [],
        },
      ],
      videos: [
        {
          id: 'vid_elena_1',
          authorId: 'user_elena',
          title: 'Automating Research Capture with Slash Commands',
          description: 'How to connect #general threads directly to a Notion-style relational database inside Atelier.',
          thumbnailUrl: GENERATED_ASSETS.deskShowcase,
          duration: '06:54',
          views: 1890,
          createdAt: minutesAgo(5100),
          likedBy: ['user_me'],
          comments: [],
        },
      ],
    },
    bot_wiki: {
      id: 'bot_wiki',
      displayName: 'Research & Wiki Bot',
      handle: 'wikibot',
      avatar: '📚',
      banner: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)',
      status: 'online',
      customStatus: 'Ready for /wiki, /capture, /summarize',
      bio: 'Bridges chat channels with Folio OS Workspace channels & relational databases.',
      isBot: true,
      botId: 'bot_def_wiki',
      pinnedPageIds: [],
      posts: [],
      videos: [],
      friendIds: [],
    },
    bot_quest: {
      id: 'bot_quest',
      displayName: 'Quest & Poll Bot',
      handle: 'questbot',
      avatar: '🎲',
      banner: 'linear-gradient(135deg, #065f46 0%, #059669 100%)',
      status: 'online',
      customStatus: 'Ready for /poll, /roll, /quest',
      bio: 'Creates interactive voting polls, rolls dice, and pulls quests from Workspace databases.',
      isBot: true,
      botId: 'bot_def_quest',
      pinnedPageIds: [],
      posts: [],
      videos: [],
      friendIds: [],
    },
  };

  const bots: Record<string, BotDefinition> = {
    bot_def_wiki: {
      id: 'bot_def_wiki',
      serverId: srvAtelierId,
      name: 'Research & Wiki Bot',
      handle: 'wikibot',
      avatar: '📚',
      description: 'Searches Workspace channels, summarizes chat streams, and captures threads into database rows.',
      enabled: true,
      builtIn: true,
      commands: [
        {
          name: 'wiki',
          description: 'Search server Workspace pages & databases and post a rich summary embed',
          args: [{ name: 'query', description: 'Search keyword', type: 'string', required: true }],
          actionType: 'builtin_wiki',
        },
        {
          name: 'capture',
          description: 'Capture recent channel discussion directly into a Workspace database row',
          args: [{ name: 'title', description: 'Row title to create', type: 'string', required: true }],
          actionType: 'builtin_capture',
          targetDatabaseId: atelierPapersDbId,
        },
        {
          name: 'summarize',
          description: 'Summarize recent messages in this channel into a structured digest embed',
          args: [],
          actionType: 'builtin_summarize',
        },
      ],
      listeners: [
        {
          id: 'lst_db_bridge',
          event: 'DATABASE_ITEM_UPDATED',
          targetChannelId: 'ch_at_feed',
          actionTemplate: 'Database item updated in Research Wiki',
          enabled: true,
        },
      ],
    },
    bot_def_quest: {
      id: 'bot_def_quest',
      serverId: srvAtelierId,
      name: 'Quest & Poll Bot',
      handle: 'questbot',
      avatar: '🎲',
      description: 'Launches interactive voting polls with live progress bars, dice rolls, and database quests.',
      enabled: true,
      builtIn: true,
      commands: [
        {
          name: 'poll',
          description: 'Create an interactive voting poll (use quotes: /poll "Question" "Opt A" "Opt B")',
          args: [
            { name: 'question', description: 'Poll question', type: 'string', required: true },
            { name: 'options', description: 'Quoted choices separated by spaces', type: 'string', required: true },
          ],
          actionType: 'builtin_poll',
        },
        {
          name: 'roll',
          description: 'Roll polyhedral dice (e.g. 2d20, 1d6, d100)',
          args: [{ name: 'dice', description: 'Dice notation like 2d6', type: 'string', required: false }],
          actionType: 'builtin_roll',
        },
        {
          name: 'quest',
          description: 'Pull a random active item from a Workspace database as a playable quest card',
          args: [],
          actionType: 'builtin_quest',
          targetDatabaseId: atelierPapersDbId,
        },
      ],
      listeners: [],
    },
    bot_def_creator_wiki: {
      id: 'bot_def_creator_wiki',
      serverId: srvCreatorId,
      name: 'Research & Wiki Bot',
      handle: 'wikibot',
      avatar: '📚',
      description: 'Searches Production Board & captures shoot ideas straight into the Shot List.',
      enabled: true,
      builtIn: true,
      commands: [
        {
          name: 'wiki',
          description: 'Search Creator Lounge Workspace pages',
          args: [{ name: 'query', description: 'Keyword', type: 'string', required: true }],
          actionType: 'builtin_wiki',
        },
        {
          name: 'capture',
          description: 'Add a new scene directly to Editorial Shot List',
          args: [{ name: 'title', description: 'Scene title', type: 'string', required: true }],
          actionType: 'builtin_capture',
          targetDatabaseId: creatorShotsDbId,
        },
        {
          name: 'poll',
          description: 'Create a quick studio poll',
          args: [{ name: 'question', description: 'Question and options', type: 'string', required: true }],
          actionType: 'builtin_poll',
        },
      ],
      listeners: [],
    },
  };

  const servers: Record<string, Server> = {
    [srvAtelierId]: {
      id: srvAtelierId,
      name: 'Atelier — Research Collective',
      shortCode: 'AT',
      handle: 'atelier_collective',
      isPublicAccount: true,
      followerIds: ['user_me', 'user_aria', 'user_elena', 'user_marcus'],
      websitePageId: atelierWebsitePageId,
      websiteTagline: 'Local-first computing, Swiss typographic systems & open public RFCs.',
      websitePublished: true,
      icon: '🏛️',
      accentColor: '#2563eb',
      banner: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 60%, #1e293b 100%)',
      description: 'Independent collective exploring local-first tools, typographic systems, and calm personal computing.',
      ownerId: 'user_aria',
      roles: [
        { id: 'role_at_admin', name: 'Admin', color: '#2563eb', permissions: ['ADMIN', 'MANAGE_CHANNELS', 'MANAGE_WORKSPACES', 'MANAGE_BOTS', 'SEND_MEDIA', 'EDIT_SERVER_WEBSITE'], position: 1 },
        { id: 'role_at_lead', name: 'Lead Researcher', color: '#059669', permissions: ['MANAGE_WORKSPACES', 'MANAGE_BOTS', 'SEND_MEDIA', 'EDIT_SERVER_WEBSITE'], position: 2 },
        { id: 'role_at_member', name: 'Contributor', color: '#d97706', permissions: ['SEND_MEDIA'], position: 3 },
        { id: 'role_at_bot', name: 'Automation Bot', color: '#64748b', permissions: ['MANAGE_WORKSPACES', 'SEND_MEDIA'], position: 4 },
      ],
      memberRoles: {
        user_aria: ['role_at_admin'],
        user_me: ['role_at_admin', 'role_at_lead'],
        user_elena: ['role_at_lead'],
        user_marcus: ['role_at_member'],
        bot_wiki: ['role_at_bot'],
        bot_quest: ['role_at_bot'],
      },
      categories: [
        { id: 'cat_at_chat', name: 'Channels', collapsed: false, order: 0 },
        { id: 'cat_at_ws', name: 'Shared Workspaces', collapsed: false, order: 1 },
        { id: 'cat_at_media', name: 'Visual Showcase', collapsed: false, order: 2 },
        { id: 'cat_at_voice', name: 'Voice & Huddles', collapsed: false, order: 3 },
      ],
      channels: [
        { id: 'ch_at_general', serverId: srvAtelierId, categoryId: 'cat_at_chat', name: 'general', type: 'text', topic: 'Collective announcements, slash commands (/wiki, /poll, /capture), and daily syncs.', order: 0, unreadCount: 1 },
        { id: 'ch_at_feed', serverId: srvAtelierId, categoryId: 'cat_at_chat', name: 'research-feed', type: 'text', topic: 'Live database update stream & paper dispatches.', order: 1, unreadCount: 0 },
        {
          id: 'ch_at_proposals',
          serverId: srvAtelierId,
          categoryId: 'cat_at_chat',
          name: 'proposals-and-debates',
          type: 'democratic',
          isPublic: true,
          icon: '🗳️',
          topic: 'Long-form RFCs, design debates, and community-voted decisions for Atelier.',
          banner: 'linear-gradient(135deg, #111113 0%, #1e3a8a 52%, #0f172a 100%)',
          rules: '1. Lead with clear reasoning & reproducible evidence.\n2. Upvote thoughtful counter-arguments even when you disagree.\n3. Accepted RFCs are archived into 📄 research-wiki.',
          order: 2,
          unreadCount: 0,
        },
        { id: 'ch_at_wiki', serverId: srvAtelierId, categoryId: 'cat_at_ws', name: 'research-wiki', type: 'workspace', topic: 'Shared Folio OS wiki & relational benchmark database.', order: 0, rootPageId: atelierWikiPageId },
        { id: 'ch_at_showcase', serverId: srvAtelierId, categoryId: 'cat_at_media', name: 'showcase', type: 'media', topic: 'Studio setups, print proofs, motion studies, and visual references.', order: 0 },
        { id: 'ch_at_huddle', serverId: srvAtelierId, categoryId: 'cat_at_voice', name: 'study-lounge', type: 'voice', topic: 'Quiet co-working huddle with shared live scratchpad.', order: 0, scratchpadPageId: atelierScratchpadId },
      ],
      customEmojis: [
        { id: 'em_folio', name: 'folio', symbol: '◈' },
        { id: 'em_ship', name: 'ship', symbol: '🚀' },
        { id: 'em_grid', name: 'grid', symbol: '📐' },
        { id: 'em_spark', name: 'spark', symbol: '✦' },
      ],
      botIds: ['bot_def_wiki', 'bot_def_quest'],
    },
    [srvCreatorId]: {
      id: srvCreatorId,
      name: 'Creator Lounge',
      shortCode: 'CL',
      handle: 'creator_lounge',
      isPublicAccount: true,
      followerIds: ['user_me', 'user_aria', 'user_marcus'],
      websitePageId: creatorWebsitePageId,
      websiteTagline: 'Independent cinema, photography dailies & collaborative screenings.',
      websitePublished: true,
      icon: '🎞️',
      accentColor: '#059669',
      banner: 'linear-gradient(135deg, #18181b 0%, #064e3b 100%)',
      description: 'Filmmakers, photographers, and writers sharing dailies, essays, and production boards.',
      ownerId: 'user_marcus',
      roles: [
        { id: 'role_cr_dir', name: 'Director', color: '#059669', permissions: ['ADMIN', 'MANAGE_CHANNELS', 'MANAGE_WORKSPACES', 'MANAGE_BOTS', 'SEND_MEDIA', 'EDIT_SERVER_WEBSITE'], position: 1 },
        { id: 'role_cr_creator', name: 'Creator', color: '#2563eb', permissions: ['MANAGE_WORKSPACES', 'SEND_MEDIA', 'EDIT_SERVER_WEBSITE'], position: 2 },
        { id: 'role_cr_bot', name: 'Bot', color: '#64748b', permissions: ['SEND_MEDIA'], position: 3 },
      ],
      memberRoles: {
        user_marcus: ['role_cr_dir'],
        user_me: ['role_cr_creator'],
        user_aria: ['role_cr_creator'],
        bot_wiki: ['role_cr_bot'],
      },
      categories: [
        { id: 'cat_cr_chat', name: 'Studio Chat', collapsed: false, order: 0 },
        { id: 'cat_cr_ws', name: 'Production Hub', collapsed: false, order: 1 },
        { id: 'cat_cr_media', name: 'Dailies & Reels', collapsed: false, order: 2 },
        { id: 'cat_cr_voice', name: 'Critique Rooms', collapsed: false, order: 3 },
      ],
      channels: [
        { id: 'ch_cr_chat', serverId: srvCreatorId, categoryId: 'cat_cr_chat', name: 'studio-chat', type: 'text', topic: 'Share rough cuts, lighting setups, and story beats.', order: 0, unreadCount: 0 },
        {
          id: 'ch_cr_deliberations',
          serverId: srvCreatorId,
          categoryId: 'cat_cr_chat',
          name: 'screening-votes',
          type: 'democratic',
          isPublic: true,
          icon: '🗳️',
          topic: 'Public screening polls, seasonal themes, and open festival governance.',
          banner: 'linear-gradient(135deg, #111113 0%, #065f46 55%, #0f172a 100%)',
          rules: '1. Nominate independent works with clear context.\n2. Vote in good faith before quorum closes.',
          order: 1,
          unreadCount: 0,
        },
        { id: 'ch_cr_board', serverId: srvCreatorId, categoryId: 'cat_cr_ws', name: 'production-board', type: 'workspace', topic: 'Editorial shot list & scripts.', order: 0, rootPageId: creatorBoardPageId },
        { id: 'ch_cr_dailies', serverId: srvCreatorId, categoryId: 'cat_cr_media', name: 'dailies', type: 'media', topic: 'Stills, GIF loops, and video cuts.', order: 0 },
        { id: 'ch_cr_voice', serverId: srvCreatorId, categoryId: 'cat_cr_voice', name: 'critique-room', type: 'voice', topic: 'Live review room with shared notes.', order: 0, scratchpadPageId: creatorScratchpadId },
      ],
      customEmojis: [
        { id: 'em_film', name: 'film', symbol: '🎞️' },
        { id: 'em_lens', name: 'lens', symbol: '📷' },
      ],
      botIds: ['bot_def_creator_wiki'],
    },
  };

  const dms: Record<string, DirectConversation> = {
    dm_aria: {
      id: 'dm_aria',
      kind: 'dm',
      participantIds: ['user_me', 'user_aria'],
      unreadCount: 2,
      lastActivityAt: minutesAgo(6),
    },
    dm_marcus: {
      id: 'dm_marcus',
      kind: 'dm',
      participantIds: ['user_me', 'user_marcus'],
      unreadCount: 0,
      lastActivityAt: minutesAgo(48),
    },
    dm_group_core: {
      id: 'dm_group_core',
      kind: 'group',
      name: 'Folio OS Core Builders',
      participantIds: ['user_me', 'user_aria', 'user_elena', 'user_marcus'],
      unreadCount: 0,
      lastActivityAt: minutesAgo(115),
    },
  };

  const messages: Record<string, ChatMessage[]> = {
    dm_aria: [
      {
        id: 'msg_dm_a1',
        conversationId: 'dm_aria',
        authorId: 'user_aria',
        content: 'Hey @alex! Just reviewed the offline single-file HTML snapshot—it booted in under 40ms with zero network requests.',
        createdAt: minutesAgo(14),
        reactions: [{ emoji: '🚀', userIds: ['user_me'] }],
        attachments: [],
      },
      {
        id: 'msg_dm_a2',
        conversationId: 'dm_aria',
        authorId: 'user_aria',
        content: 'Also dropped a new typography specimen in #showcase and opened a quick poll in #general whenever you have a minute.',
        createdAt: minutesAgo(6),
        reactions: [],
        attachments: [],
      },
    ],
    dm_marcus: [
      {
        id: 'msg_dm_m1',
        conversationId: 'dm_marcus',
        authorId: 'user_marcus',
        content: 'Uploaded the Coastal Library Pavilion blue-hour cut to my Creator Hub profile! Let me know how the grading feels on dark mode.',
        createdAt: minutesAgo(48),
        reactions: [{ emoji: '🎬', userIds: ['user_me'] }],
        attachments: [
          {
            id: 'att_dm_m1',
            type: 'image',
            url: GENERATED_ASSETS.coastalFilm,
            name: 'coastal-pavilion-grade.jpg',
          },
        ],
      },
    ],
    dm_group_core: [
      {
        id: 'msg_dm_g1',
        conversationId: 'dm_group_core',
        authorId: 'user_elena',
        content: 'Welcome to the core builders thread! You can click **Save to Workspace** on any message here to send it straight to your Private OS notes.',
        createdAt: minutesAgo(115),
        reactions: [{ emoji: '✦', userIds: ['user_me', 'user_aria'] }],
        attachments: [],
      },
    ],
    ch_at_general: [
      {
        id: 'msg_at_1',
        conversationId: 'ch_at_general',
        authorId: 'user_aria',
        content: 'Welcome to **Atelier — Research Collective**! Use `#research-wiki` for our shared Notion-style database, or type `/` below to trigger **Research & Wiki Bot** and **Quest & Poll Bot**.',
        createdAt: minutesAgo(190),
        pinned: true,
        reactions: [
          { emoji: '🏛️', userIds: ['user_me', 'user_elena', 'user_marcus'] },
          { emoji: '🚀', userIds: ['user_me'] },
        ],
        attachments: [],
      },
      {
        id: 'msg_at_2',
        conversationId: 'ch_at_general',
        authorId: 'user_elena',
        content: 'I synced the **Local-First Software** paper notes in `📄 research-wiki`. Try running `/wiki local-first` or `/capture` to test the workspace bridge!',
        createdAt: minutesAgo(64),
        reactions: [{ emoji: '📐', userIds: ['user_aria'] }],
        attachments: [],
      },
      {
        id: 'msg_at_2_reply',
        conversationId: 'ch_at_general',
        authorId: 'user_me',
        content: 'Just tested `/wiki` — love how cleanly the embed links back to the workspace channel.',
        createdAt: minutesAgo(58),
        threadParentId: 'msg_at_2',
        reactions: [],
        attachments: [],
      },
      {
        id: 'msg_at_poll',
        conversationId: 'ch_at_general',
        authorId: 'bot_quest',
        content: '',
        createdAt: minutesAgo(22),
        reactions: [{ emoji: '🔥', userIds: ['user_aria'] }],
        attachments: [],
        embeds: [
          {
            title: '📊 Poll: Next Collective Research Focus?',
            description: 'Click an option below to cast or toggle your vote live.',
            color: '#2563eb',
            author: { name: 'Quest & Poll Bot', icon: '🎲' },
            footer: 'Interactive Poll · 3 total votes',
            pollData: {
              question: 'Next Collective Research Focus?',
              options: [
                { id: 'opt_1', label: 'Offline CRDT Sync Engine', votes: ['user_aria', 'user_elena'] },
                { id: 'opt_2', label: 'Visual Media Archive Indexing', votes: ['user_marcus'] },
                { id: 'opt_3', label: 'Custom Bot Automation Recipes', votes: [] },
              ],
            },
          },
        ],
        components: [
          { id: 'cmp_p1', kind: 'button', label: '1. Offline CRDT Sync Engine', style: 'secondary', customId: 'poll_vote:opt_1' },
          { id: 'cmp_p2', kind: 'button', label: '2. Visual Media Archive Indexing', style: 'secondary', customId: 'poll_vote:opt_2' },
          { id: 'cmp_p3', kind: 'button', label: '3. Custom Bot Automation Recipes', style: 'secondary', customId: 'poll_vote:opt_3' },
        ],
      },
    ],
    ch_at_feed: [
      {
        id: 'msg_feed_1',
        conversationId: 'ch_at_feed',
        authorId: 'bot_wiki',
        content: '',
        createdAt: minutesAgo(85),
        reactions: [],
        attachments: [],
        embeds: [
          {
            title: '📑 Workspace Bridge Connected',
            description: 'Updates to **Research Papers & Benchmarks** inside `📄 research-wiki` automatically dispatch here via the `DATABASE_ITEM_UPDATED` event listener.',
            color: '#059669',
            author: { name: 'Research & Wiki Bot', icon: '📚' },
            fields: [
              { name: 'Linked Database', value: 'Research Papers & Benchmarks', inline: true },
              { name: 'Indexed Items', value: '3 papers', inline: true },
            ],
            footer: 'Folio OS Bot Runtime',
          },
        ],
        components: [
          {
            id: 'cmp_open_wiki',
            kind: 'button',
            label: 'Open Research Wiki',
            style: 'primary',
            customId: `open_page:${atelierWikiPageId}`,
          },
        ],
      },
    ],
    ch_cr_chat: [
      {
        id: 'msg_cr_1',
        conversationId: 'ch_cr_chat',
        authorId: 'user_marcus',
        content: 'Welcome to **Creator Lounge**! Drop rough cuts in `🖼️ dailies` or update scenes directly in `📄 production-board`.',
        createdAt: minutesAgo(140),
        pinned: true,
        reactions: [{ emoji: '🎞️', userIds: ['user_me', 'user_aria'] }],
        attachments: [],
      },
    ],
  };

  const mediaItems: Record<string, MediaGalleryItem[]> = {
    ch_at_showcase: [
      {
        id: 'med_at_1',
        channelId: 'ch_at_showcase',
        authorId: 'user_me',
        title: 'Morning Atelier Desk Study',
        caption: 'Natural window light across pale oak, dot-grid notebook, and anodized lamp before deep writing.',
        mediaUrl: GENERATED_ASSETS.deskShowcase,
        mediaType: 'image',
        tags: ['studio', 'desk', 'calm'],
        createdAt: minutesAgo(260),
        likedBy: ['user_aria', 'user_elena'],
        comments: [
          {
            id: 'mcmt_1',
            authorId: 'user_aria',
            content: 'Cleanest desk setup in the collective.',
            createdAt: minutesAgo(230),
          },
        ],
      },
      {
        id: 'med_at_2',
        channelId: 'ch_at_showcase',
        authorId: 'user_aria',
        title: 'Swiss Typographic Grid Proofs',
        caption: 'Reference print proofs and cobalt ink studies guiding our database table hierarchy.',
        mediaUrl: GENERATED_ASSETS.typographyShowcase,
        mediaType: 'image',
        tags: ['typography', 'swiss-grid', 'print'],
        createdAt: minutesAgo(155),
        likedBy: ['user_me', 'user_marcus'],
        comments: [],
      },
      {
        id: 'med_at_3',
        channelId: 'ch_at_showcase',
        authorId: 'user_marcus',
        title: 'Coastal Library Pavilion — Blue Hour Frame',
        caption: 'Architectural documentary still captured right as the reading lamps switched on.',
        mediaUrl: GENERATED_ASSETS.coastalFilm,
        mediaType: 'image',
        tags: ['architecture', 'cinema', 'lighting'],
        createdAt: minutesAgo(92),
        likedBy: ['user_me', 'user_aria', 'user_elena'],
        comments: [],
      },
      {
        id: 'med_at_4',
        channelId: 'ch_at_showcase',
        authorId: 'user_elena',
        title: 'Local Sync Loop (Animated GIF)',
        caption: 'Zero-CDN vector motion study for offline status embeds.',
        mediaUrl: OFFLINE_GIF_PRESETS[2].url,
        mediaType: 'gif',
        tags: ['gif', 'motion', 'local-first'],
        createdAt: minutesAgo(44),
        likedBy: ['user_me'],
        comments: [],
      },
    ],
    ch_cr_dailies: [
      {
        id: 'med_cr_1',
        channelId: 'ch_cr_dailies',
        authorId: 'user_marcus',
        title: 'Seaside Library — Master Color Pass',
        caption: 'Final LUT balance preserving cool twilight slate and warm amber reading desk pools.',
        mediaUrl: GENERATED_ASSETS.coastalFilm,
        mediaType: 'image',
        tags: ['dailies', 'grading', 'film'],
        createdAt: minutesAgo(110),
        likedBy: ['user_me', 'user_aria'],
        comments: [],
      },
    ],
  };

  const voiceRooms: Record<string, VoiceParticipant[]> = {
    ch_at_huddle: [
      { userId: 'user_aria', muted: false, deafened: false, cameraOn: false, screenSharing: false, speaking: true },
      { userId: 'user_elena', muted: false, deafened: false, cameraOn: false, screenSharing: true, speaking: false },
    ],
    ch_cr_voice: [
      { userId: 'user_marcus', muted: false, deafened: false, cameraOn: true, screenSharing: false, speaking: true },
    ],
  };

  const forumPosts: Record<string, ForumPost[]> = {
    ch_at_proposals: [
      {
        id: 'fp_at_1',
        channelId: 'ch_at_proposals',
        authorId: 'user_aria',
        title: 'RFC-014: Standardize Matte Obsidian (#111113) as our default night reading surface',
        content:
          'After three weeks of side-by-side tests against standard `#191919` gray and pure `#000000` OLED black, `#111113` paired with `#ECECEF` soft off-white ink produced **zero halation** during 4-hour reading sessions.\n\n**Proposal:**\n- Lock main canvas to `#111113` and sidebars to `#151518`\n- Keep hairline borders quiet at `#27272E`\n- Desaturate all 10 semantic callout and database tag tints for dark mode',
        flair: 'RFC / Proposal',
        mediaUrl: GENERATED_ASSETS.typographyShowcase,
        mediaType: 'image',
        poll: {
          question: 'Ratify RFC-014 Matte Obsidian Luminance Ramp across Atelier & Academy?',
          quorum: 4,
          closesLabel: 'Closes Friday · Quorum 4 votes',
          options: [
            { id: 'pol_r14_a', label: 'Adopt Matte Obsidian (#111113) as default dark ramp', votes: ['user_aria', 'user_elena', 'user_marcus'] },
            { id: 'pol_r14_b', label: 'Keep lighter charcoal (#191919) for tables only', votes: [] },
            { id: 'pol_r14_c', label: 'Defer pending high-contrast accessibility audit', votes: [] },
          ],
        },
        upvotes: ['user_aria', 'user_me', 'user_elena', 'user_marcus'],
        downvotes: [],
        awards: [
          { emoji: '🏆', count: 2 },
          { emoji: '💎', count: 1 },
        ],
        createdAt: minutesAgo(145),
        comments: [
          {
            id: 'fcmt_1',
            authorId: 'user_elena',
            stance: 'for',
            content:
              'Strongly support this. Pure `#000` makes thin white fonts shimmer on Retina displays, while `#111113` feels like archival black paper.',
            createdAt: minutesAgo(120),
            upvotes: ['user_aria', 'user_me', 'user_elena'],
            downvotes: [],
            replies: [
              {
                id: 'fcmt_1_1',
                authorId: 'user_marcus',
                stance: 'for',
                content:
                  'Agreed — especially for grading photos and cinema frames inside Showcase. Having `#0B0B0D` on the far-left rail also frames the workspace cleanly.',
                createdAt: minutesAgo(98),
                upvotes: ['user_aria', 'user_marcus'],
                downvotes: [],
                replies: [
                  {
                    id: 'fcmt_1_1_1',
                    authorId: 'user_aria',
                    content:
                      'Great callout on visual framing. I will document the full 6-step luminance ramp in `📄 research-wiki` once voting closes.',
                    createdAt: minutesAgo(76),
                    upvotes: ['user_elena', 'user_me'],
                    downvotes: [],
                    replies: [],
                  },
                ],
              },
            ],
          },
          {
            id: 'fcmt_2',
            authorId: 'user_me',
            stance: 'against',
            content:
              'One caution: make sure table headers and code blocks stay elevated (`#1C1C20`) so nested blocks never flatten out on lower-brightness screens.',
            createdAt: minutesAgo(62),
            upvotes: ['user_aria', 'user_elena'],
            downvotes: [],
            replies: [],
          },
        ],
      },
      {
        id: 'fp_at_2',
        channelId: 'ch_at_proposals',
        authorId: 'user_marcus',
        title: 'Debate: Should local-first HTML snapshots bundle media inline or keep relative asset links?',
        content:
          'Single-file `[Start Here].html` archives are unbeatable for long-term durability, but embedding 4K video clips bloats file sizes quickly.\n\nShould we cap inline Base64 embedding at images/GIFs + cached Fluent Emojis, while keeping full video inside the portable `.zip` bundle?',
        flair: 'Debate',
        poll: {
          question: 'Preferred default media packaging for offline single-file HTML snapshots?',
          quorum: 5,
          closesLabel: 'Open deliberation · Quorum 5 votes',
          options: [
            { id: 'pol_exp_a', label: 'Inline compressed images & emojis; externalize video to ZIP', votes: ['user_marcus', 'user_elena'] },
            { id: 'pol_exp_b', label: 'Bundle everything inline regardless of file size', votes: ['user_aria'] },
            { id: 'pol_exp_c', label: 'Ask on export with file-size preview', votes: [] },
          ],
        },
        upvotes: ['user_marcus', 'user_elena'],
        downvotes: ['user_aria'],
        awards: [{ emoji: '💡', count: 2 }],
        createdAt: minutesAgo(310),
        comments: [
          {
            id: 'fcmt_3',
            authorId: 'user_aria',
            stance: 'against',
            content:
              'I actually voted down only because I think users should get a toggle in Export Settings — sometimes a 12MB self-contained presentation deck is worth the size.',
            createdAt: minutesAgo(265),
            upvotes: ['user_me', 'user_marcus'],
            downvotes: [],
            replies: [
              {
                id: 'fcmt_3_1',
                authorId: 'user_marcus',
                stance: 'for',
                content:
                  'Fair point! Defaulting to compressed images + cached emojis inline with an optional full-media flag gives us the best of both worlds.',
                createdAt: minutesAgo(240),
                upvotes: ['user_aria'],
                downvotes: [],
                replies: [],
              },
            ],
          },
        ],
      },
      {
        id: 'fp_at_3',
        channelId: 'ch_at_proposals',
        authorId: 'user_elena',
        title: 'Weekly Reading Club Vote: Next paper to synthesize in Research Wiki',
        content:
          'Drop your upvotes and comment nominations for Friday’s study lounge session in `🔊 study-lounge`!\n\nCurrent frontrunners:\n1. *Ink & Switch: Peritext — Collaborative Rich Text CRDTs*\n2. *Bret Victor: Media for Thinking the Unthinkable*\n3. *Edward Tufte: Envisioning Information (Chapter 3)*',
        flair: 'Research',
        upvotes: ['user_elena', 'user_aria', 'user_me'],
        downvotes: [],
        awards: [{ emoji: '🔥', count: 1 }],
        createdAt: minutesAgo(38),
        comments: [
          {
            id: 'fcmt_4',
            authorId: 'user_aria',
            stance: 'for',
            content: '+1 for Peritext! Would love to compare its mark ranges against our inline formatting toolbar.',
            createdAt: minutesAgo(22),
            upvotes: ['user_elena', 'user_me'],
            downvotes: [],
            replies: [],
          },
        ],
      },
    ],
    ch_cr_deliberations: [
      {
        id: 'fp_cr_1',
        channelId: 'ch_cr_deliberations',
        authorId: 'user_marcus',
        title: 'Autumn Open Screening: Vote on our public theme & guest critique format',
        content:
          'Creator Lounge is opening our monthly screening to the whole platform! Cast your vote below on the visual theme we should feature on our collaborative Server Website.',
        flair: 'RFC / Proposal',
        mediaUrl: GENERATED_ASSETS.coastalFilm,
        mediaType: 'image',
        poll: {
          question: 'Which theme should anchor our Autumn Open Screening?',
          quorum: 4,
          closesLabel: 'Public Poll · Quorum 4 votes',
          options: [
            { id: 'pol_cr_1', label: 'Quiet Architecture & Natural Daylight', votes: ['user_marcus', 'user_aria'] },
            { id: 'pol_cr_2', label: 'Analog Craft & Tactile Workspaces', votes: ['user_elena'] },
            { id: 'pol_cr_3', label: 'Urban Nightscapes & Ambient Sound', votes: [] },
          ],
        },
        upvotes: ['user_marcus', 'user_aria', 'user_elena'],
        downvotes: [],
        awards: [{ emoji: '🏆', count: 1 }],
        createdAt: minutesAgo(90),
        comments: [
          {
            id: 'fcmt_cr_1',
            authorId: 'user_aria',
            stance: 'for',
            content: 'Quiet Architecture pairs beautifully with the Design & Craft curriculum inside Official Learning.',
            createdAt: minutesAgo(55),
            upvotes: ['user_marcus'],
            downvotes: [],
            replies: [],
          },
        ],
      },
    ],
  };

  const social: SocialState = {
    socialModeActive: true,
    keepRailInPrivate: true,
    activeSpace: 'dm',
    activeServerId: srvAtelierId,
    activeServerView: 'channel',
    activeChannelId: 'ch_at_general',
    activeDmId: 'dm_aria',
    dmSubView: 'chat',
    feedFilter: 'all',
    feedTagFilter: null,
    pollsViewMode: 'commentary',
    politicalScopeFilter: 'all',
    politicalMeasures: createSeededPoliticalMeasures(),
    politicalDelegates: {},
    broadcast: createSeededBroadcastState(),
    democracy: createSeededDemocracyState(),
    games: createSeededGames(),
    gameGenreFilter: 'All',
    boardListings: createSeededBoardListings(),
    boardVisibleTypes: DEFAULT_BOARD_VISIBLE_TYPES,
    jobsHub: createSeededJobsHub(),
    currentUserId: 'user_me',
    users,
    servers,
    serverOrder: [srvAtelierId, srvCreatorId],
    dms,
    messages,
    forumPosts,
    mediaItems,
    feedPosts: createSeededFeedPosts(),
    statuses: createSeededStatuses(),
    voiceRooms,
    bots,
    gifLibrary: OFFLINE_GIF_PRESETS,
    learning: createSeededLearningState(),
    aboutTrajectory: createDefaultAboutTrajectory(),
    quickChatOpen: false,
    quickChatTargetId: 'dm_aria',
    memberListOpen: false,
    activeThreadMessageId: null,
    activeProfileUserId: null,
    activeServerProfileId: null,
    profileFullPage: false,
    serverSettingsServerId: null,
  };

  return {
    social,
    serverPages,
    serverDatabases: {
      [atelierPapersDbId]: atelierPapersDb,
      [creatorShotsDbId]: creatorShotsDb,
    },
  };
}
