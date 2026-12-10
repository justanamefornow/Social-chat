import {
  LearningArticle,
  LearningDisciplineId,
  LearningProposal,
  NotionBridgeConfig,
} from '../types/social';
import { buildNotionProposalPayload } from '../engine/learning';

const NOTION_CONFIG_STORAGE_KEY = 'folio_os_notion_bridge_v1';
const DEFAULT_NOTION_BASE = 'https://api.notion.com/v1';

export function getDefaultNotionBridgeConfig(): NotionBridgeConfig {
  return {
    apiKey: '',
    proxyUrl: '',
    wikiDatabaseId: '',
    proposalsDatabaseId: '',
    lastSyncedAt: undefined,
    lastStatus: undefined,
  };
}

export function loadNotionBridgeConfig(): NotionBridgeConfig {
  if (typeof window === 'undefined' || !window.localStorage) {
    return getDefaultNotionBridgeConfig();
  }
  try {
    const raw = window.localStorage.getItem(NOTION_CONFIG_STORAGE_KEY);
    if (!raw) return getDefaultNotionBridgeConfig();
    const parsed = JSON.parse(raw);
    return {
      ...getDefaultNotionBridgeConfig(),
      ...parsed,
    };
  } catch {
    return getDefaultNotionBridgeConfig();
  }
}

export function saveNotionBridgeConfig(config: NotionBridgeConfig): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(NOTION_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage quota issues
  }
}

function resolveNotionBaseUrl(proxyUrl?: string): string {
  const trimmed = (proxyUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) return DEFAULT_NOTION_BASE;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return DEFAULT_NOTION_BASE;
}

function mapDisciplineName(name?: string): LearningDisciplineId {
  const lower = (name || '').toLowerCase();
  if (lower.includes('math') || lower.includes('science') || lower.includes('physics') || lower.includes('logic')) {
    return 'maths_science';
  }
  if (lower.includes('health') || lower.includes('psych') || lower.includes('cognit')) {
    return 'health_psychology';
  }
  if (lower.includes('law') || lower.includes('politic') || lower.includes('civic') || lower.includes('govern')) {
    return 'law_politics';
  }
  return 'philosophy';
}

function readNotionText(prop: any): string {
  if (!prop) return '';
  if (Array.isArray(prop.title)) return prop.title.map((t: any) => t.plain_text || '').join('');
  if (Array.isArray(prop.rich_text)) return prop.rich_text.map((t: any) => t.plain_text || '').join('');
  if (prop.select?.name) return prop.select.name;
  return '';
}

export async function testAndSyncNotionWiki(config: NotionBridgeConfig): Promise<{
  ok: boolean;
  mode: 'live' | 'offline_fallback';
  message: string;
  syncedArticles: LearningArticle[];
}> {
  if (!config.apiKey.trim() || !config.wikiDatabaseId.trim()) {
    return {
      ok: true,
      mode: 'offline_fallback',
      message:
        'No Notion API Key / Wiki Database ID configured — running smoothly on the built-in offline Folio Academy curriculum.',
      syncedArticles: [],
    };
  }

  const base = resolveNotionBaseUrl(config.proxyUrl);
  const url = `${base}/databases/${encodeURIComponent(config.wikiDatabaseId.trim())}/query`;

  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiKey.trim()}`,
        'Notion-Version': '2022-06-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ page_size: 25 }),
    });

    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      return {
        ok: false,
        mode: 'offline_fallback',
        message: `Notion API returned ${resp.status}${errText ? `: ${errText.slice(0, 120)}` : ''}. Offline curriculum remains active.`,
        syncedArticles: [],
      };
    }

    const data = await resp.json();
    const results: any[] = Array.isArray(data?.results) ? data.results : [];
    const syncedArticles: LearningArticle[] = results
      .map((page: any, idx: number): LearningArticle | null => {
        const props = page.properties || {};
        const title =
          readNotionText(props.Title) ||
          readNotionText(props.Name) ||
          `Synced Entry ${idx + 1}`;
        if (!title) return null;
        const disciplineId = mapDisciplineName(readNotionText(props.Discipline));
        const kindRaw = readNotionText(props.Kind || props.Type).toLowerCase();
        const kind: 'course' | 'wiki' = kindRaw.includes('course') ? 'course' : 'wiki';
        const summary =
          readNotionText(props.Summary) ||
          readNotionText(props.Description) ||
          'Synced directly from your Notion Official Wiki database.';
        const tags: string[] = Array.isArray(props.Tags?.multi_select)
          ? props.Tags.multi_select.map((t: any) => t.name)
          : ['notion-sync'];

        return {
          id: `notion_${page.id}`,
          disciplineId,
          kind,
          title,
          subtitle: readNotionText(props.Subtitle) || 'Synced from Notion Database',
          icon: page.icon?.emoji || (kind === 'course' ? '📘' : '📄'),
          author: 'Notion Bridge Sync',
          updatedAt: page.last_edited_time || new Date().toISOString(),
          tags,
          summary,
          markdownContent: `# ${title}\n\n${summary}\n\n*Synced from Notion database \`${config.wikiDatabaseId.trim()}\`.*`,
          linkedIds: [],
          sourceNotionId: page.id,
        };
      })
      .filter(Boolean) as LearningArticle[];

    return {
      ok: true,
      mode: 'live',
      message: `Connected! Synced ${syncedArticles.length} item${syncedArticles.length === 1 ? '' : 's'} from Notion.`,
      syncedArticles,
    };
  } catch (err: any) {
    return {
      ok: false,
      mode: 'offline_fallback',
      message: `Could not reach Notion directly (${err?.message || 'CORS or offline'}). Add a CORS proxy URL if calling from a browser — built-in offline curriculum remains active.`,
      syncedArticles: [],
    };
  }
}

export async function submitProposalToNotion(
  config: NotionBridgeConfig,
  proposal: LearningProposal,
  disciplineName: string
): Promise<{ ok: boolean; notionPageId?: string; message: string }> {
  if (!config.apiKey.trim() || !config.proposalsDatabaseId.trim()) {
    return {
      ok: false,
      message: 'Saved to local Review Queue (configure Notion API Key & Proposals Inbox DB ID in Settings to sync automatically).',
    };
  }

  const base = resolveNotionBaseUrl(config.proxyUrl);
  const payload = buildNotionProposalPayload(proposal, config.proposalsDatabaseId, disciplineName);

  try {
    const resp = await fetch(`${base}/pages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiKey.trim()}`,
        'Notion-Version': '2022-06-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      return {
        ok: false,
        message: `Saved locally; Notion API returned ${resp.status}${errText ? ` (${errText.slice(0, 100)})` : ''}.`,
      };
    }

    const data = await resp.json();
    return {
      ok: true,
      notionPageId: data?.id,
      message: 'Submitted to Notion Proposals Inbox and saved to local Review Queue.',
    };
  } catch (err: any) {
    return {
      ok: false,
      message: `Saved to local Review Queue (Notion endpoint unreachable: ${err?.message || 'CORS/offline'}).`,
    };
  }
}
