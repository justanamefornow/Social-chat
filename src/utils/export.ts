import { pageToMarkdownWithFrontmatter } from '../engine/markdown';
import { getRawPropertyValue } from '../engine/rollups';
import { Page, WorkspaceState } from '../types/workspace';
import { formatProposalAsMarkdown } from '../engine/learning';
import { exportEmojiCacheMap } from './emojiCache';
import { buildZipArchive, ZipEntry } from './zip';

export function filterWorkspaceForExport(state: WorkspaceState): WorkspaceState {
  const includeSocial = state.settings.exportIncludeSocial !== false;
  let filteredPages = state.pages;
  let filteredOrder = state.pageOrder;

  if (!includeSocial) {
    const privateOnly: Record<string, Page> = {};
    for (const [id, page] of Object.entries(state.pages)) {
      if (!page.spaceId) privateOnly[id] = page;
    }
    filteredPages = privateOnly;
  }

  if (state.settings.exportOnlyPublic) {
    const allowedPages: Record<string, Page> = {};
    for (const [id, page] of Object.entries(filteredPages)) {
      if (page.isPublic && !page.isTrashed) {
        allowedPages[id] = page;
      }
    }
    filteredPages = allowedPages;
  }

  filteredOrder = state.pageOrder.filter((id) => Boolean(filteredPages[id]));
  const activePageId = filteredPages[state.activePageId]
    ? state.activePageId
    : filteredOrder[0] || Object.keys(filteredPages)[0] || '';

  const filteredDatabases = includeSocial
    ? state.databases
    : Object.fromEntries(Object.entries(state.databases).filter(([, db]) => !db.spaceId));

  return {
    ...state,
    pages: filteredPages,
    pageOrder: filteredOrder,
    databases: filteredDatabases,
    social: includeSocial ? state.social : undefined,
    activePageId,
    peekPageId: null,
    historyBack: [],
    historyForward: [],
  };
}

function safeJsonForHtmlScript(obj: any): string {
  return JSON.stringify(obj).replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
}

function sanitizeFileName(name: string): string {
  return (
    name
      .replace(/[<>:"/\\|?*]+/g, '')
      .replace(/\s+/g, '-')
      .slice(0, 60) || 'untitled'
  );
}

/**
 * Generates Mode 1: Single-File Offline Snapshot (`[Start Here].html`)
 * Embeds the live CSS/JS application shell + `<script id="workspace-bootstrap" type="application/json">`.
 */
export async function generateSingleFileHtmlSnapshot(state: WorkspaceState): Promise<string> {
  const exportState = filterWorkspaceForExport(state);
  const bootstrapJson = safeJsonForHtmlScript(exportState);
  const emojiCacheMap = await exportEmojiCacheMap();
  const emojiCacheJson = safeJsonForHtmlScript(emojiCacheMap);

  // Collect all inlined and linked stylesheets from current document
  const cssChunks: string[] = [];
  if (typeof document !== 'undefined') {
    for (const styleEl of Array.from(document.querySelectorAll('style'))) {
      cssChunks.push(styleEl.textContent || '');
    }
    for (const linkEl of Array.from(document.querySelectorAll('link[rel="stylesheet"]'))) {
      const href = linkEl.getAttribute('href');
      if (href) {
        try {
          const resp = await fetch(href);
          if (resp.ok) cssChunks.push(await resp.text());
        } catch {
          // ignore
        }
      }
    }
  }

  // Collect built JS bundle if running from production build
  const scriptChunks: string[] = [];
  let hasProductionBundle = false;
  if (typeof document !== 'undefined') {
    for (const scriptEl of Array.from(document.querySelectorAll('script'))) {
      if (scriptEl.id === 'workspace-bootstrap') continue;
      const src = scriptEl.getAttribute('src');
      if (src && !src.includes('/@vite') && !src.includes('/src/main.tsx')) {
        try {
          const resp = await fetch(src);
          if (resp.ok) {
            scriptChunks.push(await resp.text());
            hasProductionBundle = true;
          }
        } catch {
          // ignore
        }
      } else if (!src && scriptEl.textContent && !scriptEl.textContent.includes('/@react-refresh')) {
        scriptChunks.push(scriptEl.textContent);
        hasProductionBundle = true;
      }
    }
  }

  const darkClass = exportState.settings.theme === 'dark' ? 'dark' : '';
  const title = `${exportState.settings.workspaceName || 'Folio OS'} — Offline Snapshot`;

  // If running in dev mode (unbundled TSX), embed a clean self-contained zero-dependency offline viewer & editor shell
  // that boots directly from #workspace-bootstrap when double-clicked offline!
  const fallbackOfflineBootScript = !hasProductionBundle
    ? `
(function(){
  const raw = document.getElementById('workspace-bootstrap');
  if(!raw) return;
  const state = JSON.parse(raw.textContent);
  const root = document.getElementById('root');
  let activeId = state.activePageId || state.pageOrder[0] || Object.keys(state.pages)[0];
  function esc(s){return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
  function renderBlocks(blocks){
    return (blocks||[]).map(b=>{
      if(b.type==='heading_1') return '<h1 style="font-size:1.9rem;font-weight:700;margin:1.2rem 0 .5rem">'+b.content+'</h1>';
      if(b.type==='heading_2') return '<h2 style="font-size:1.4rem;font-weight:600;margin:1rem 0 .4rem">'+b.content+'</h2>';
      if(b.type==='heading_3') return '<h3 style="font-size:1.15rem;font-weight:600;margin:.8rem 0 .3rem">'+b.content+'</h3>';
      if(b.type==='todo') return '<div style="display:flex;gap:8px;margin:4px 0"><input type="checkbox" '+(b.properties&&b.properties.checked?'checked':'')+' disabled /><span>'+b.content+'</span></div>';
      if(b.type==='bulleted_list') return '<div style="margin:4px 0 4px 16px">• '+b.content+'</div>';
      if(b.type==='callout') return '<div style="padding:12px 14px;border:1px solid rgba(128,128,128,.25);border-radius:8px;margin:8px 0">'+(b.properties&&b.properties.icon?b.properties.icon+' ':'')+b.content+'</div>';
      if(b.type==='divider') return '<hr style="border:none;border-top:1px solid rgba(128,128,128,.25);margin:16px 0"/>';
      if(b.type==='code') return '<pre style="padding:12px;border-radius:8px;background:rgba(128,128,128,.12);overflow:auto;font-family:monospace"><code>'+esc(b.content)+'</code></pre>';
      if(b.type==='column_list') return '<div style="display:flex;gap:16px;margin:10px 0">'+(b.children||[]).map(c=>'<div style="flex:1">'+renderBlocks(c.children)+'</div>').join('')+'</div>';
      if(b.type==='database_view' && b.properties && state.databases[b.properties.databaseId]) return renderDb(state.databases[b.properties.databaseId]);
      if(b.type==='whiteboard' && b.properties && b.properties.whiteboardData && b.properties.whiteboardData.snapshotDataUrl) return '<div style="margin:12px 0;border:1px solid rgba(128,128,128,.25);border-radius:12px;overflow:hidden"><img src="'+b.properties.whiteboardData.snapshotDataUrl+'" alt="Whiteboard Sketch" style="width:100%;display:block"/></div>';
      return '<p style="margin:6px 0;line-height:1.6">'+b.content+'</p>';
    }).join('');
  }
  function renderDb(db){
    const rows = Object.values(state.pages).filter(p=>p.databaseId===db.id && !p.isTrashed);
    const cols = db.properties.slice(0,6);
    return '<div style="margin:14px 0;border:1px solid rgba(128,128,128,.25);border-radius:8px;overflow:auto"><div style="padding:10px 14px;font-weight:600;border-bottom:1px solid rgba(128,128,128,.2)">'+esc(db.icon)+' '+esc(db.name)+' ('+rows.length+')</div><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr>'+cols.map(c=>'<th style="text-align:left;padding:8px 12px;border-bottom:1px solid rgba(128,128,128,.2)">'+esc(c.name)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+cols.map(c=>'<td style="padding:8px 12px;border-bottom:1px solid rgba(128,128,128,.12)">'+esc(c.type==='title'?r.title:(r.propertyValues&&r.propertyValues[c.id]!==undefined?JSON.stringify(r.propertyValues[c.id]).replace(/^"|"$/g,''):''))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  }
  function draw(){
    const dark = state.settings.theme==='dark';
    const page = state.pages[activeId] || Object.values(state.pages)[0];
    const navPages = Object.values(state.pages).filter(p=>!p.databaseId && !p.isTrashed);
    root.innerHTML = '<div style="display:flex;height:100vh;font-family:system-ui,-apple-system,sans-serif;background:'+(dark?'#111113':'#fff')+';color:'+(dark?'#ECECEF':'#171717')+'">'
      + '<aside style="width:260px;background:'+(dark?'#151518':'#fafafa')+';border-right:1px solid '+(dark?'#27272E':'rgba(128,128,128,.2)')+';padding:16px;overflow:auto">'
      + '<div style="font-weight:700;margin-bottom:14px">'+esc(state.settings.workspaceIcon)+' '+esc(state.settings.workspaceName)+'</div>'
      + navPages.map(p=>'<button data-pid="'+p.id+'" style="display:block;width:100%;text-align:left;padding:6px 10px;border:none;border-radius:6px;cursor:pointer;margin-bottom:2px;background:'+(p.id===page.id?'rgba(37,99,235,.18)':'transparent')+';color:inherit">'+esc(p.icon)+' '+esc(p.title)+'</button>').join('')
      + '</aside>'
      + '<main style="flex:1;overflow:auto;padding:40px 56px"><div style="max-width:860px;margin:0 auto">'
      + '<h1 style="font-size:2.2rem;font-weight:700;margin:0 0 18px">'+esc(page.icon)+' '+esc(page.title)+'</h1>'
      + (page.isDatabasePage && page.fullPageDatabaseId && state.databases[page.fullPageDatabaseId] ? renderDb(state.databases[page.fullPageDatabaseId]) : renderBlocks(page.blocks))
      + '</div></main></div>';
    root.querySelectorAll('[data-pid]').forEach(btn=>btn.addEventListener('click',()=>{activeId=btn.getAttribute('data-pid');draw();}));
  }
  draw();
})();
`
    : '';

  return `<!doctype html>
<html lang="en" class="${darkClass}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title.replace(/</g, '&lt;')}</title>
    <style>${cssChunks.join('\n')}</style>
  </head>
  <body class="bg-white text-neutral-900 dark:bg-[#111113] dark:text-[#ECECEF] antialiased">
    <div id="root"></div>
    <script id="workspace-bootstrap" type="application/json">${bootstrapJson}</script>
    <script id="folio-emoji-cache" type="application/json">${emojiCacheJson}</script>
    ${
      hasProductionBundle
        ? scriptChunks.map((s) => `<script type="module">${s.replace(/<\/script/gi, '<\\/script')}</script>`).join('\n')
        : `<script>${fallbackOfflineBootScript}</script>`
    }
  </body>
</html>`;
}

function buildPagePath(page: Page, state: WorkspaceState): string {
  const parts: string[] = [];
  let curr: Page | undefined = page;
  const visited = new Set<string>();
  while (curr && !visited.has(curr.id)) {
    visited.add(curr.id);
    if (curr.databaseId && state.databases[curr.databaseId]) {
      parts.unshift(sanitizeFileName(curr.title));
      parts.unshift(sanitizeFileName(state.databases[curr.databaseId].name));
      break;
    }
    parts.unshift(sanitizeFileName(curr.title));
    curr = curr.parentId ? state.pages[curr.parentId] : undefined;
  }
  const prefix = page.spaceId ? `spaces/${sanitizeFileName(state.social?.servers[page.spaceId]?.name || page.spaceId)}` : 'pages';
  return `${prefix}/${parts.join('/')}.md`;
}

/**
 * Generates Mode 2: Portable Markdown ZIP Bundle (.zip)
 * Exports `[Start Here].html`, `/pages/*.md` with YAML frontmatter, `/system/schema.json`, and optional `/social/social-archive.json`.
 */
export async function generatePortableZipBundle(state: WorkspaceState): Promise<Uint8Array> {
  const exportState = filterWorkspaceForExport(state);
  const htmlSnapshot = await generateSingleFileHtmlSnapshot(exportState);

  const entries: ZipEntry[] = [
    { name: '[Start Here].html', data: htmlSnapshot },
    {
      name: 'system/schema.json',
      data: JSON.stringify(
        {
          version: exportState.version,
          exportedAt: new Date().toISOString(),
          settings: exportState.settings,
          databases: exportState.databases,
        },
        null,
        2
      ),
    },
    {
      name: 'system/workspace.json',
      data: JSON.stringify(exportState, null, 2),
    },
  ];

  if (exportState.social) {
    entries.push({
      name: 'social/social-archive.json',
      data: JSON.stringify(exportState.social, null, 2),
    });
    if (exportState.social.learning) {
      entries.push({
        name: 'academy/learning-progress.json',
        data: JSON.stringify(
          {
            completedLessonIds: exportState.social.learning.completedLessonIds,
            proposals: exportState.social.learning.proposals,
          },
          null,
          2
        ),
      });
      for (const prop of exportState.social.learning.proposals || []) {
        const discName =
          exportState.social.learning.disciplines.find((d) => d.id === prop.disciplineId)?.name ||
          prop.disciplineId;
        entries.push({
          name: `academy/proposals/${sanitizeFileName(prop.targetTitle)}-${prop.id.slice(-4)}.md`,
          data: formatProposalAsMarkdown(prop, discName),
        });
      }
    }
  }

  const usedPaths = new Set<string>();
  for (const page of Object.values(exportState.pages)) {
    if (page.isTrashed) continue;
    let filePath = buildPagePath(page, exportState);
    if (usedPaths.has(filePath)) {
      filePath = filePath.replace(/\.md$/, `-${page.id.slice(-4)}.md`);
    }
    usedPaths.add(filePath);

    const propLabels: Record<string, any> = {};
    if (page.databaseId && exportState.databases[page.databaseId]) {
      const db = exportState.databases[page.databaseId];
      propLabels.database = db.name;
      for (const prop of db.properties) {
        if (prop.type === 'title') continue;
        const val = getRawPropertyValue(page, prop, db);
        if (val !== undefined && val !== null && val !== '') {
          propLabels[prop.name.toLowerCase().replace(/\s+/g, '_')] =
            typeof val === 'object' && 'start' in val ? val.start : val;
        }
      }
    }

    entries.push({
      name: filePath,
      data: pageToMarkdownWithFrontmatter(page, propLabels),
    });
  }

  return buildZipArchive(entries);
}

export function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Generates clean Markdown for a Server's Collaborative Website front page,
 * including server metadata frontmatter and active public deliberative polls.
 */
export function generateServerWebsiteMarkdown(
  server: import('../types/workspace').Server,
  page: Page,
  state: WorkspaceState
): string {
  const mdBody = pageToMarkdownWithFrontmatter(page, {
    server: server.name,
    handle: `@${server.handle || sanitizeFileName(server.name)}`,
    tagline: server.websiteTagline || server.description,
    members: Object.keys(server.memberRoles || {}).length,
    published: server.websitePublished !== false,
  });

  const publicChannels = server.channels.filter((c) => c.type === 'democratic' && c.isPublic !== false);
  const publicPolls: string[] = [];
  for (const ch of publicChannels) {
    const posts = state.social?.forumPosts?.[ch.id] || [];
    for (const post of posts) {
      if (post.poll) {
        const totalVotes = post.poll.options.reduce((acc, o) => acc + o.votes.length, 0);
        const lines = post.poll.options.map((opt) => {
          const pct = totalVotes > 0 ? Math.round((opt.votes.length / totalVotes) * 100) : 0;
          return `  - ${opt.label}: ${opt.votes.length} votes (${pct}%)`;
        });
        publicPolls.push(`### ${post.title}\n> ${post.poll.question}\n${lines.join('\n')}`);
      }
    }
  }

  if (publicPolls.length === 0) return mdBody;
  return `${mdBody}\n\n---\n\n## Public Deliberations & Polls\n\n${publicPolls.join('\n\n')}\n`;
}

/**
 * Generates a standalone single-file HTML snapshot for a Server's collaborative Website.
 */
export async function generateServerWebsiteHtml(
  server: import('../types/workspace').Server,
  page: Page,
  state: WorkspaceState
): Promise<string> {
  const scopedPages: Record<string, Page> = { [page.id]: page };
  for (const p of Object.values(state.pages)) {
    if (!p.isTrashed && (p.parentId === page.id || p.spaceId === server.id)) {
      scopedPages[p.id] = p;
    }
  }
  const scopedDatabases = Object.fromEntries(
    Object.entries(state.databases).filter(([, db]) => db.spaceId === server.id)
  );
  const scopedState: WorkspaceState = {
    ...state,
    settings: {
      ...state.settings,
      workspaceName: server.name,
      workspaceIcon: server.icon || '🌐',
      exportIncludeSocial: false,
      exportOnlyPublic: false,
    },
    pages: scopedPages,
    pageOrder: [page.id],
    databases: scopedDatabases,
    activePageId: page.id,
    peekPageId: null,
    historyBack: [],
    historyForward: [],
    social: undefined,
  };
  return generateSingleFileHtmlSnapshot(scopedState);
}

/**
 * Generates a portable ZIP bundle for a Server's collaborative Website (`index.html`, `website.md`, `site-meta.json`).
 */
export async function generateServerWebsiteZip(
  server: import('../types/workspace').Server,
  page: Page,
  state: WorkspaceState
): Promise<Uint8Array> {
  const [html, markdown] = await Promise.all([
    generateServerWebsiteHtml(server, page, state),
    Promise.resolve(generateServerWebsiteMarkdown(server, page, state)),
  ]);

  const entries: ZipEntry[] = [
    { name: 'index.html', data: html },
    { name: `${sanitizeFileName(server.name)}-website.md`, data: markdown },
    {
      name: 'site-meta.json',
      data: JSON.stringify(
        {
          serverId: server.id,
          name: server.name,
          handle: server.handle,
          tagline: server.websiteTagline || server.description,
          exportedAt: new Date().toISOString(),
          page,
        },
        null,
        2
      ),
    },
  ];
  return buildZipArchive(entries);
}

