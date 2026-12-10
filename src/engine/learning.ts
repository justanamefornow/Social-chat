import {
  LearningArticle,
  LearningComment,
  LearningDiscipline,
  LearningDisciplineId,
  LearningProposal,
  LearningProposalType,
  ProposalSource,
} from '../types/social';
import { uid } from '../utils/id';

export const PROPOSAL_MAX_CHARS = 50_000;

export interface DisciplineProgress {
  completed: number;
  total: number;
  percent: number;
}

export function computeDisciplineProgress(
  items: LearningArticle[],
  disciplineId: LearningDisciplineId,
  completedLessonIds: string[]
): DisciplineProgress {
  const doneSet = new Set(completedLessonIds);
  let total = 0;
  let completed = 0;
  for (const item of items) {
    if (item.disciplineId !== disciplineId) continue;
    if (item.lessons && item.lessons.length > 0) {
      for (const lesson of item.lessons) {
        total += 1;
        if (doneSet.has(lesson.id)) completed += 1;
      }
    } else {
      total += 1;
      if (doneSet.has(item.id)) completed += 1;
    }
  }
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  return { completed, total, percent };
}

export interface WikiGraphNode {
  id: string;
  label: string;
  subtitle: string;
  icon: string;
  kind: 'hub' | 'course' | 'wiki';
  disciplineId: LearningDisciplineId;
  accentColor: string;
  x: number;
  y: number;
  radius: number;
  tags: string[];
}

export interface WikiGraphEdge {
  id: string;
  from: string;
  to: string;
  kind: 'orbit' | 'cross';
  accentColor: string;
}

export interface WikiGraphLayout {
  nodes: WikiGraphNode[];
  edges: WikiGraphEdge[];
}

export interface CosmosStar {
  id: number;
  x: number;
  y: number;
  r: number;
  opacity: number;
  tint: string;
}

/**
 * Deterministic procedural starfield so the starry cosmos canvas stays calm and flicker-free.
 */
export function generateCosmosStars(count: number = 140, seed: number = 42): CosmosStar[] {
  let s = seed % 2147483647;
  const nextRand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const tints = ['#ffffff', '#dbeafe', '#e9d5ff', '#ccfbf1', '#fef3c7'];
  const stars: CosmosStar[] = [];
  for (let i = 0; i < count; i++) {
    const x = Math.round((nextRand() - 0.5) * 1900);
    const y = Math.round((nextRand() - 0.5) * 1350);
    const r = Number((0.6 + nextRand() * 1.45).toFixed(2));
    const opacity = Number((0.18 + nextRand() * 0.58).toFixed(2));
    const tint = tints[Math.floor(nextRand() * tints.length)];
    stars.push({ id: i, x, y, r, opacity, tint });
  }
  return stars;
}

/**
 * Generates deterministic constellation coordinates for the 6-Discipline Starry Cosmos WikiGraph:
 * Discipline Hubs arranged on a balanced cosmic hexagon/ellipse, with Courses & Wiki Articles
 * orbiting smoothly in staggered inner/outer shells plus cross-disciplinary semantic edges.
 */
export function buildWikiGraphLayout(
  disciplines: LearningDiscipline[],
  items: LearningArticle[]
): WikiGraphLayout {
  const nodes: WikiGraphNode[] = [];
  const edges: WikiGraphEdge[] = [];

  const hubCount = Math.max(1, disciplines.length);
  const hubRx = hubCount >= 6 ? 430 : 330;
  const hubRy = hubCount >= 6 ? 290 : 220;
  const hubCoords: Record<string, { x: number; y: number; color: string }> = {};

  disciplines.forEach((disc, idx) => {
    const angle = (idx / hubCount) * Math.PI * 2 - Math.PI * 0.68;
    const hx = Math.round(Math.cos(angle) * hubRx);
    const hy = Math.round(Math.sin(angle) * hubRy);
    const hubId = `hub_${disc.id}`;
    hubCoords[disc.id] = { x: hx, y: hy, color: disc.accentColor };

    nodes.push({
      id: hubId,
      label: disc.name,
      subtitle: disc.description,
      icon: disc.icon,
      kind: 'hub',
      disciplineId: disc.id,
      accentColor: disc.accentColor,
      x: hx,
      y: hy,
      radius: 32,
      tags: [disc.name.toLowerCase()],
    });
  });

  // Group items by discipline and place them along calm outward-fanning orbits
  const grouped = new Map<LearningDisciplineId, LearningArticle[]>();
  for (const item of items) {
    const list = grouped.get(item.disciplineId) || [];
    list.push(item);
    grouped.set(item.disciplineId, list);
  }

  for (const disc of disciplines) {
    const discItems = grouped.get(disc.id) || [];
    const hub = hubCoords[disc.id];
    const baseAngle = Math.atan2(hub.y, hub.x);
    const baseOrbit = discItems.length >= 5 ? 148 : 138;

    discItems.forEach((item, i) => {
      const spread =
        discItems.length > 1
          ? Math.min(Math.PI * 1.18, Math.PI * (0.48 + discItems.length * 0.14))
          : 0;
      const start = baseAngle - spread / 2;
      const theta =
        discItems.length > 1
          ? start + (i / (discItems.length - 1)) * spread
          : baseAngle;
      // Alternate inner/outer orbit radius so labels never collide even with 6 items per hub
      const dist = baseOrbit + (i % 2 === 0 ? 0 : 46);
      const nx = Math.round(hub.x + Math.cos(theta) * dist);
      const ny = Math.round(hub.y + Math.sin(theta) * dist);

      nodes.push({
        id: item.id,
        label: item.title,
        subtitle: item.subtitle,
        icon: item.icon,
        kind: item.kind,
        disciplineId: item.disciplineId,
        accentColor: disc.accentColor,
        x: nx,
        y: ny,
        radius: item.kind === 'course' ? 20 : 16,
        tags: item.tags,
      });

      edges.push({
        id: `orbit_${disc.id}_${item.id}`,
        from: `hub_${disc.id}`,
        to: item.id,
        kind: 'orbit',
        accentColor: disc.accentColor,
      });
    });
  }

  // Cross-article semantic links (deduplicated undirected edges)
  const itemIds = new Set(items.map((it) => it.id));
  const seenEdges = new Set<string>();

  for (const item of items) {
    const discColor = hubCoords[item.disciplineId]?.color || '#3b82f6';
    for (const targetId of item.linkedIds || []) {
      if (!itemIds.has(targetId) || targetId === item.id) continue;
      const pairKey = [item.id, targetId].sort().join('::');
      if (seenEdges.has(pairKey)) continue;
      seenEdges.add(pairKey);
      edges.push({
        id: `cross_${pairKey}`,
        from: item.id,
        to: targetId,
        kind: 'cross',
        accentColor: discColor,
      });
    }
  }

  return { nodes, edges };
}

export interface ProposalValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateProposalInput(input: {
  proposalType: LearningProposalType;
  targetTitle: string;
  bodyMarkdown: string;
  sources: ProposalSource[];
}): ProposalValidationResult {
  const errors: string[] = [];
  if (!input.targetTitle.trim()) {
    errors.push('Please enter a title for your proposal.');
  }
  const trimmedBody = input.bodyMarkdown.trim();
  if (trimmedBody.length < 20) {
    errors.push('Proposal content must be at least 20 characters.');
  }
  if (input.bodyMarkdown.length > PROPOSAL_MAX_CHARS) {
    errors.push(`Proposal exceeds the ${PROPOSAL_MAX_CHARS.toLocaleString()} character limit.`);
  }
  const validSources = (input.sources || []).filter(
    (s) => s.title.trim().length > 0 && s.reference.trim().length > 0
  );
  if (validSources.length === 0) {
    errors.push('At least one source or citation (Title + URL/Book/DOI) is required.');
  }
  return { valid: errors.length === 0, errors };
}

export function formatProposalAsMarkdown(
  proposal: LearningProposal,
  disciplineName: string
): string {
  const typeLabel =
    proposal.proposalType === 'update_existing'
      ? 'Update Existing Page'
      : proposal.proposalType === 'adapt_section'
      ? 'Adapt / Expand Section'
      : 'Propose New Course / Article';

  const sourcesLines = proposal.sources
    .map(
      (s, idx) =>
        `${idx + 1}. **${s.title}** — \`${s.reference}\`${s.note ? ` — ${s.note}` : ''}`
    )
    .join('\n');

  return `---
title: "${proposal.targetTitle.replace(/"/g, '\\"')}"
type: "${typeLabel}"
discipline: "${disciplineName}"
author: "${proposal.authorName}"
status: "${proposal.status}"
createdAt: "${proposal.createdAt}"
---

# ${proposal.targetTitle}

${proposal.bodyMarkdown.trim()}

---

## Sources & Citations
${sourcesLines}
`;
}

/**
 * Splits long proposal bodies (up to 50,000 chars) into Notion-compliant 1,900-char
 * paragraph blocks for the Notion API v1 `/pages` endpoint.
 */
export function buildNotionProposalPayload(
  proposal: LearningProposal,
  databaseId: string,
  disciplineName: string
): Record<string, any> {
  const typeLabel =
    proposal.proposalType === 'update_existing'
      ? 'Update Existing Page'
      : proposal.proposalType === 'adapt_section'
      ? 'Adapt / Expand Section'
      : 'Propose New Course / Article';

  const sourcesSummary = proposal.sources
    .map((s) => `${s.title} (${s.reference})${s.note ? `: ${s.note}` : ''}`)
    .join(' | ')
    .slice(0, 1950);

  const chunks: string[] = [];
  const rawBody = proposal.bodyMarkdown.trim();
  const maxChunk = 1900;
  for (let i = 0; i < rawBody.length; i += maxChunk) {
    chunks.push(rawBody.slice(i, i + maxChunk));
  }

  const children: Record<string, any>[] = chunks.slice(0, 90).map((text) => ({
    object: 'block',
    type: 'paragraph',
    paragraph: {
      rich_text: [{ type: 'text', text: { content: text } }],
    },
  }));

  if (proposal.sources.length > 0) {
    children.push({
      object: 'block',
      type: 'heading_2',
      heading_2: {
        rich_text: [{ type: 'text', text: { content: 'Sources & Citations' } }],
      },
    });
    for (const src of proposal.sources) {
      children.push({
        object: 'block',
        type: 'bulleted_list_item',
        bulleted_list_item: {
          rich_text: [
            {
              type: 'text',
              text: {
                content: `${src.title} — ${src.reference}${src.note ? ` (${src.note})` : ''}`.slice(0, 1900),
              },
            },
          ],
        },
      });
    }
  }

  return {
    parent: { database_id: databaseId.trim() },
    properties: {
      Title: {
        title: [{ text: { content: proposal.targetTitle.slice(0, 200) } }],
      },
      Type: {
        select: { name: typeLabel },
      },
      Discipline: {
        select: { name: disciplineName },
      },
      'Target Page': {
        rich_text: [{ text: { content: (proposal.targetItemId || 'New Page').slice(0, 200) } }],
      },
      Author: {
        rich_text: [{ text: { content: proposal.authorName.slice(0, 150) } }],
      },
      Sources: {
        rich_text: [{ text: { content: sourcesSummary } }],
      },
      Status: {
        select: { name: 'Pending Review' },
      },
    },
    children,
  };
}

/* ==================== TRUE 3D CONSTELLATION ENGINE ==================== */

export interface WikiGraphNode3D {
  id: string;
  label: string;
  subtitle: string;
  icon: string;
  kind: 'hub' | 'course' | 'wiki';
  disciplineId: LearningDisciplineId;
  accentColor: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  tags: string[];
}

export interface WikiGraph3DLayout {
  nodes: WikiGraphNode3D[];
  edges: WikiGraphEdge[];
}

export interface ProjectedPoint3D {
  screenX: number;
  screenY: number;
  depth: number; // rotated z (positive = closer to viewer)
  scale: number; // perspective scale factor
  opacity: number; // depth-attenuated opacity
}

/**
 * Places 6 disciplines on a balanced 3D icosahedral/octahedral shell (x, y, z)
 * and orbits courses & wiki articles in tilted 3D orbital rings around each hub.
 */
export function buildWikiGraph3D(
  disciplines: LearningDiscipline[],
  items: LearningArticle[]
): WikiGraph3DLayout {
  const nodes: WikiGraphNode3D[] = [];
  const edges: WikiGraphEdge[] = [];

  // Well-separated 3D directions for up to 6 disciplines (tilted octahedron / golden spiral)
  const hubRadius = 240;
  const hubCoords: Record<string, { x: number; y: number; z: number; color: string }> = {};
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  disciplines.forEach((disc, idx) => {
    const n = Math.max(1, disciplines.length);
    const yNorm = n === 1 ? 0 : 1 - ((idx + 0.5) / n) * 1.55; // Spread vertically in [-0.77, +0.77]
    const ringR = Math.sqrt(Math.max(0.08, 1 - yNorm * yNorm));
    const theta = goldenAngle * idx + 0.4;
    const hx = Math.round(Math.cos(theta) * ringR * hubRadius);
    const hy = Math.round(yNorm * hubRadius * 0.92);
    const hz = Math.round(Math.sin(theta) * ringR * hubRadius);

    hubCoords[disc.id] = { x: hx, y: hy, z: hz, color: disc.accentColor };
    nodes.push({
      id: `hub_${disc.id}`,
      label: disc.name,
      subtitle: disc.description,
      icon: disc.icon,
      kind: 'hub',
      disciplineId: disc.id,
      accentColor: disc.accentColor,
      x: hx,
      y: hy,
      z: hz,
      radius: 30,
      tags: [disc.name.toLowerCase()],
    });
  });

  // Group items by discipline and place them on tilted 3D local orbital shells around their hub
  const byDisc: Record<string, LearningArticle[]> = {};
  for (const item of items) {
    if (!byDisc[item.disciplineId]) byDisc[item.disciplineId] = [];
    byDisc[item.disciplineId].push(item);
  }

  Object.entries(byDisc).forEach(([discId, discItems], dIdx) => {
    const hub = hubCoords[discId];
    if (!hub) return;
    const tiltX = 0.45 + (dIdx % 3) * 0.35;
    const tiltZ = -0.35 + (dIdx % 2) * 0.65;

    discItems.forEach((item, idx) => {
      const count = discItems.length;
      const angle = (idx / Math.max(1, count)) * Math.PI * 2 + dIdx * 0.55;
      const orbitR = idx % 2 === 0 ? 112 : 148;
      // Local circle in XZ plane, then tilt
      const lx = Math.cos(angle) * orbitR;
      const ly = Math.sin(angle * 2) * 28;
      const lz = Math.sin(angle) * orbitR;

      // Tilt around X then Z
      const y1 = ly * Math.cos(tiltX) - lz * Math.sin(tiltX);
      const z1 = ly * Math.sin(tiltX) + lz * Math.cos(tiltX);
      const x2 = lx * Math.cos(tiltZ) - y1 * Math.sin(tiltZ);
      const y2 = lx * Math.sin(tiltZ) + y1 * Math.cos(tiltZ);

      nodes.push({
        id: item.id,
        label: item.title,
        subtitle: item.subtitle,
        icon: item.icon,
        kind: item.kind,
        disciplineId: item.disciplineId,
        accentColor: hub.color,
        x: Math.round(hub.x + x2),
        y: Math.round(hub.y + y2),
        z: Math.round(hub.z + z1),
        radius: item.kind === 'course' ? 19 : 16,
        tags: item.tags,
      });

      edges.push({
        id: `orbit_${discId}_${item.id}`,
        from: `hub_${discId}`,
        to: item.id,
        kind: 'orbit',
        accentColor: hub.color,
      });
    });
  });

  // Cross-disciplinary semantic edges
  const seenCross = new Set<string>();
  for (const item of items) {
    const hubColor = hubCoords[item.disciplineId]?.color || '#6366f1';
    for (const targetId of item.linkedIds || []) {
      if (!items.some((i) => i.id === targetId)) continue;
      const pairKey = [item.id, targetId].sort().join('::');
      if (seenCross.has(pairKey)) continue;
      seenCross.add(pairKey);
      edges.push({
        id: `cross_${pairKey}`,
        from: item.id,
        to: targetId,
        kind: 'cross',
        accentColor: hubColor,
      });
    }
  }

  return { nodes, edges };
}

/**
 * Rotates a 3D world point by yaw (around Y) then pitch (around X).
 */
export function rotate3DPoint(
  x: number,
  y: number,
  z: number,
  yaw: number,
  pitch: number
): { x: number; y: number; z: number } {
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const x1 = x * cosY + z * sinY;
  const z1 = -x * sinY + z * cosY;

  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const y2 = y * cosP - z1 * sinP;
  const z2 = y * sinP + z1 * cosP;

  return { x: x1, y: y2, z: z2 };
}

/**
 * Perspective projection of a 3D world point onto 2D canvas screen coordinates.
 * Positive depth means closer to the camera; distant nodes shrink & softly dim.
 */
export function project3DPoint(
  x: number,
  y: number,
  z: number,
  yaw: number,
  pitch: number,
  zoom: number,
  centerX: number,
  centerY: number,
  fov: number = 820
): ProjectedPoint3D {
  const r = rotate3DPoint(x, y, z, yaw, pitch);
  const cameraDist = 760 / Math.max(0.35, Math.min(2.6, zoom));
  const denom = Math.max(120, cameraDist - r.z);
  const scale = fov / denom;
  const screenX = centerX + r.x * scale;
  const screenY = centerY + r.y * scale;
  // Normalize depth in [-420, +420] into opacity [0.34, 1.0]
  const depthNorm = Math.max(0, Math.min(1, (r.z + 420) / 840));
  const opacity = Number((0.34 + depthNorm * 0.66).toFixed(3));
  return { screenX, screenY, depth: r.z, scale, opacity };
}

/**
 * Computes target (yaw, pitch) that smoothly rotates a 3D node straight toward the front (+Z camera axis).
 */
export function computeFocusAnglesFor3DNode(x: number, y: number, z: number): {
  yaw: number;
  pitch: number;
} {
  const yaw = Math.atan2(-x, z);
  const horiz = Math.hypot(x, z);
  const pitch = Math.max(-1.15, Math.min(1.15, Math.atan2(y, Math.max(1, horiz))));
  return { yaw, pitch };
}

/* ==================== LEARNING COMMENT THREADS ENGINE ==================== */

export function countLearningComments(comments: LearningComment[] = []): number {
  let total = 0;
  for (const c of comments) {
    total += 1 + countLearningComments(c.replies || []);
  }
  return total;
}

export function addLearningComment(
  comments: LearningComment[] = [],
  parentCommentId: string | null,
  authorId: string,
  content: string,
  nowIso: string = new Date().toISOString()
): LearningComment[] {
  const trimmed = content.trim();
  if (!trimmed) return comments;
  const entry: LearningComment = {
    id: uid('lcmt'),
    authorId,
    content: trimmed,
    createdAt: nowIso,
    reactions: [],
    replies: [],
  };
  if (!parentCommentId) {
    return [entry, ...comments];
  }
  const insert = (list: LearningComment[]): LearningComment[] =>
    list.map((c) => {
      if (c.id === parentCommentId) {
        return { ...c, replies: [...(c.replies || []), entry] };
      }
      if (c.replies && c.replies.length > 0) {
        return { ...c, replies: insert(c.replies) };
      }
      return c;
    });
  return insert(comments);
}

export function toggleLearningCommentReaction(
  comments: LearningComment[] = [],
  commentId: string,
  emoji: string,
  userId: string
): LearningComment[] {
  return comments.map((c) => {
    if (c.id === commentId) {
      const existing = (c.reactions || []).find((r) => r.emoji === emoji);
      let nextReactions = c.reactions || [];
      if (existing) {
        const has = existing.userIds.includes(userId);
        nextReactions = nextReactions
          .map((r) =>
            r.emoji === emoji
              ? { ...r, userIds: has ? r.userIds.filter((u) => u !== userId) : [...r.userIds, userId] }
              : r
          )
          .filter((r) => r.userIds.length > 0);
      } else {
        nextReactions = [...nextReactions, { emoji, userIds: [userId] }];
      }
      return { ...c, reactions: nextReactions };
    }
    if (c.replies && c.replies.length > 0) {
      return {
        ...c,
        replies: toggleLearningCommentReaction(c.replies, commentId, emoji, userId),
      };
    }
    return c;
  });
}

/* ==================== LEARNING SUBJECT PICKER & PRIORITIZATION ==================== */

export interface LearningSubjectOption {
  id: string;
  label: string;
  disciplineId: LearningDisciplineId;
  keywords: string[];
}

export const LEARNING_SUBJECT_CATALOG: LearningSubjectOption[] = [
  { id: 'philosophy', label: 'Philosophy', disciplineId: 'philosophy', keywords: ['philosophy', 'ethics', 'logic', 'metaphysics'] },
  { id: 'epistemology', label: 'Epistemology', disciplineId: 'philosophy', keywords: ['epistemology', 'truth', 'knowledge', 'logic', 'falsification'] },
  { id: 'stoicism', label: 'Stoicism', disciplineId: 'philosophy', keywords: ['stoicism', 'virtue', 'resilience', 'ethics', 'mindfulness'] },
  { id: 'maths_science', label: 'Maths & Science', disciplineId: 'maths_science', keywords: ['math', 'science', 'physics', 'calculus', 'probability', 'bayes'] },
  { id: 'systems_theory', label: 'Systems Theory', disciplineId: 'maths_science', keywords: ['systems', 'feedback', 'complexity', 'cybernetics', 'models'] },
  { id: 'health_psychology', label: 'Health & Psychology', disciplineId: 'health_psychology', keywords: ['health', 'psychology', 'sleep', 'cognitive', 'neuroscience', 'habits'] },
  { id: 'law_politics', label: 'Law & Politics', disciplineId: 'law_politics', keywords: ['law', 'politics', 'governance', 'constitution', 'deliberation', 'civic'] },
  { id: 'history_culture', label: 'History & Culture', disciplineId: 'history_culture', keywords: ['history', 'culture', 'civilization', 'printing', 'renaissance'] },
  { id: 'design_craft', label: 'Design & Craft', disciplineId: 'design_craft', keywords: ['craft', 'typography', 'bauhaus', 'interface', 'visual hierarchy', 'product design', 'industrial design'] },
];

export function resolveMatchingDisciplinesForSubjects(
  selectedSubjects: string[] = []
): Set<LearningDisciplineId> {
  const matched = new Set<LearningDisciplineId>();
  const selectedSet = new Set(selectedSubjects.map((s) => s.trim().toLowerCase()).filter(Boolean));
  for (const opt of LEARNING_SUBJECT_CATALOG) {
    const idLower = opt.id.toLowerCase();
    const labelLower = opt.label.toLowerCase();
    if (
      selectedSet.has(idLower) ||
      selectedSet.has(labelLower) ||
      opt.keywords.some((kw) => selectedSet.has(kw.toLowerCase()))
    ) {
      matched.add(opt.disciplineId);
    }
  }
  return matched;
}

export function prioritizeDisciplinesBySubjects(
  disciplines: LearningDiscipline[],
  selectedSubjects: string[] = []
): LearningDiscipline[] {
  if (!selectedSubjects || selectedSubjects.length === 0) return disciplines;
  const matched = resolveMatchingDisciplinesForSubjects(selectedSubjects);
  if (matched.size === 0) return disciplines;
  const prioritized: LearningDiscipline[] = [];
  const rest: LearningDiscipline[] = [];
  for (const d of disciplines) {
    if (matched.has(d.id)) prioritized.push(d);
    else rest.push(d);
  }
  return [...prioritized, ...rest];
}

export function doesArticleMatchSubjects(
  article: LearningArticle,
  selectedSubjects: string[] = []
): boolean {
  if (!selectedSubjects || selectedSubjects.length === 0) return false;
  const matchedDiscs = resolveMatchingDisciplinesForSubjects(selectedSubjects);
  if (matchedDiscs.has(article.disciplineId)) return true;

  const keywords: string[] = [];
  const normalizedSelected = selectedSubjects.map((s) => s.trim().toLowerCase()).filter(Boolean);
  const selectedSet = new Set(normalizedSelected);
  for (const opt of LEARNING_SUBJECT_CATALOG) {
    if (selectedSet.has(opt.id.toLowerCase()) || selectedSet.has(opt.label.toLowerCase())) {
      keywords.push(...opt.keywords);
    }
  }
  for (const raw of normalizedSelected) {
    keywords.push(raw);
  }
  const haystack = `${article.title} ${article.subtitle} ${article.summary} ${article.tags.join(' ')}`.toLowerCase();
  return keywords.some((kw) => haystack.includes(kw));
}

/* ==================== INCLUSIVE LEARNER METRICS, TAGS & NON-DISCRIMINATORY RANKING ==================== */

export const DEFAULT_LEARNER_METRICS: import('../types/social').LearnerProfileMetrics = {
  age: null,
  depth: 'any',
  sessionLength: 'any',
  format: 'all',
  paceStyle: 'balanced',
  strictFilter: false,
  autofilledFromAge: false,
};

export const SUGGESTED_LEARNING_TAGS: string[] = [
  'philosophy',
  'design',
  'logic',
  'psychology',
  'systems',
  'writing',
  'history',
  'democracy',
  'computer science',
  'architecture',
  'habits',
  'ethics',
  'physics',
  'stoicism',
  'mathematics',
];

export function normalizeLearningTag(raw: string): string {
  return raw.trim().replace(/^#+/, '').replace(/\s+/g, ' ').toLowerCase();
}

export function addLearningTag(tags: string[], raw: string): string[] {
  const clean = normalizeLearningTag(raw);
  if (!clean) return tags;
  if (tags.some((t) => normalizeLearningTag(t) === clean)) return tags;
  return [...tags, clean];
}

export function removeLearningTag(tags: string[], target: string): string[] {
  const clean = normalizeLearningTag(target);
  return tags.filter((t) => normalizeLearningTag(t) !== clean);
}

export function filterSuggestedLearningTags(
  catalog: string[],
  selectedTags: string[],
  query: string
): string[] {
  const selectedSet = new Set(selectedTags.map(normalizeLearningTag));
  const q = normalizeLearningTag(query);
  return catalog.filter((tag) => {
    const norm = normalizeLearningTag(tag);
    if (selectedSet.has(norm)) return false;
    if (!q) return true;
    return norm.includes(q);
  });
}

/**
 * Generates inclusive, non-patronizing starter suggestions from an optional age.
 * Never locks out or hides any topic (`strictFilter` always stays `false`).
 */
export function autofillLearnerMetricsFromAge(
  age: number | null | undefined,
  current?: Partial<import('../types/social').LearnerProfileMetrics>
): import('../types/social').LearnerProfileMetrics {
  const base = { ...DEFAULT_LEARNER_METRICS, ...(current || {}) };
  if (age === null || age === undefined || !Number.isFinite(age) || age < 5 || age > 120) {
    return {
      ...base,
      age: null,
      autofilledFromAge: false,
    };
  }

  const roundedAge = Math.round(age);
  if (roundedAge < 16) {
    return {
      ...base,
      age: roundedAge,
      depth: 'Foundational',
      sessionLength: 'quick',
      format: 'all',
      paceStyle: 'plain',
      strictFilter: false,
      autofilledFromAge: true,
    };
  }
  if (roundedAge <= 23) {
    return {
      ...base,
      age: roundedAge,
      depth: 'Foundational',
      sessionLength: 'focused',
      format: 'all',
      paceStyle: 'balanced',
      strictFilter: false,
      autofilledFromAge: true,
    };
  }
  return {
    ...base,
    age: roundedAge,
    depth: 'any',
    sessionLength: 'focused',
    format: 'all',
    paceStyle: 'balanced',
    strictFilter: false,
    autofilledFromAge: true,
  };
}

export function estimateArticleMinutes(article: LearningArticle): number {
  if (article.lessons && article.lessons.length > 0) {
    return article.lessons.reduce((sum, l) => sum + (l.estimatedMinutes || 10), 0);
  }
  const words = (article.markdownContent || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(6, Math.min(25, Math.round(words / 22)));
}

function matchesSessionLength(
  minutes: number,
  pref: import('../types/social').LearningSessionLength
): boolean {
  if (pref === 'any') return true;
  if (pref === 'quick') return minutes <= 16;
  if (pref === 'focused') return minutes >= 10 && minutes <= 28;
  return minutes >= 22;
}

export interface RankedLearningItem {
  item: LearningArticle;
  score: number;
  matchedTags: string[];
  estimatedMinutes: number;
  depthMatches: boolean;
  sessionMatches: boolean;
  formatMatches: boolean;
  fitLabel: string;
}

export function rankAndFilterLearningItems(
  items: LearningArticle[],
  opts: {
    selectedTags?: string[];
    metrics?: import('../types/social').LearnerProfileMetrics;
    query?: string;
  }
): RankedLearningItem[] {
  const selectedTags = (opts.selectedTags || []).map(normalizeLearningTag).filter(Boolean);
  const metrics = { ...DEFAULT_LEARNER_METRICS, ...(opts.metrics || {}) };
  const query = normalizeLearningTag(opts.query || '');

  const ranked: RankedLearningItem[] = [];

  for (const item of items) {
    const minutes = estimateArticleMinutes(item);
    const difficulty = item.difficulty || 'Foundational';
    const haystack =
      `${item.title} ${item.subtitle} ${item.summary} ${item.disciplineId.replace(/_/g, ' ')} ${item.tags.join(' ')}`.toLowerCase();

    if (query && !haystack.includes(query)) {
      continue;
    }

    const matchedTags: string[] = [];
    for (const tag of selectedTags) {
      if (doesArticleMatchSubjects(item, [tag]) || haystack.includes(tag)) {
        matchedTags.push(tag);
      }
    }

    const depthMatches = metrics.depth === 'any' || difficulty === metrics.depth;
    const sessionMatches = matchesSessionLength(minutes, metrics.sessionLength);
    const formatMatches = metrics.format === 'all' || item.kind === metrics.format;

    if (metrics.strictFilter) {
      if (selectedTags.length > 0 && matchedTags.length === 0) continue;
      if (!depthMatches || !sessionMatches || !formatMatches) continue;
    }

    let score = 0;
    score += matchedTags.length * 40;
    if (depthMatches && metrics.depth !== 'any') score += 22;
    if (sessionMatches && metrics.sessionLength !== 'any') score += 14;
    if (formatMatches && metrics.format !== 'all') score += 12;
    if (difficulty === 'Foundational') score += 4; // gentle approachable nudge on ties

    let fitLabel = 'Open to all levels';
    if (matchedTags.length > 0) {
      fitLabel = `Matches #${matchedTags[0]}`;
    } else if (depthMatches && metrics.depth === 'Foundational') {
      fitLabel = 'Friendly starting point';
    } else if (depthMatches && metrics.depth === 'Advanced') {
      fitLabel = 'Deep dive';
    } else if (sessionMatches && metrics.sessionLength === 'quick') {
      fitLabel = `Quick ${minutes}m read`;
    } else if (difficulty === 'Foundational') {
      fitLabel = 'Great starting point';
    } else if (difficulty === 'Intermediate') {
      fitLabel = 'Practical guide';
    } else {
      fitLabel = 'Deep exploration';
    }

    ranked.push({
      item,
      score,
      matchedTags,
      estimatedMinutes: minutes,
      depthMatches,
      sessionMatches,
      formatMatches,
      fitLabel,
    });
  }

  return ranked.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.estimatedMinutes - b.estimatedMinutes;
  });
}

export function reorderListItems<T>(list: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= list.length ||
    toIndex >= list.length ||
    fromIndex === toIndex
  ) {
    return list;
  }
  const next = [...list];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}



