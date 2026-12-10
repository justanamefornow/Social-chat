import {
  Database,
  DatabaseProperty,
  DateValue,
  Page,
  RollupAggregation,
  WorkspaceState,
} from '../types/workspace';

export interface RollupResult {
  raw: any;
  display: string;
  numericValue?: number;
  isPercent?: boolean;
  pageRefs?: { id: string; title: string; icon: string }[];
}

export function getRawPropertyValue(
  page: Page,
  prop: DatabaseProperty,
  db: Database
): any {
  switch (prop.type) {
    case 'title':
      return page.title;
    case 'created_time':
      return page.createdAt;
    case 'last_edited_time':
      return page.updatedAt;
    case 'created_by':
      return page.createdBy || 'You';
    case 'last_edited_by':
      return page.lastEditedBy || 'You';
    case 'unique_id':
      return `${prop.uniqueIdPrefix || 'ID'}-${page.uniqueNumber ?? 1}`;
    default:
      return page.propertyValues?.[prop.id];
  }
}

function isEmptyValue(val: any): boolean {
  if (val === null || val === undefined || val === '') return true;
  if (Array.isArray(val)) return val.length === 0;
  if (typeof val === 'object' && 'start' in val) {
    return !val.start;
  }
  return false;
}

function extractDateMs(val: any): number | null {
  if (!val) return null;
  if (typeof val === 'string') {
    const t = Date.parse(val);
    return Number.isNaN(t) ? null : t;
  }
  if (typeof val === 'object' && typeof (val as DateValue).start === 'string') {
    const t = Date.parse((val as DateValue).start);
    return Number.isNaN(t) ? null : t;
  }
  return null;
}

function formatDateShort(ms: number): string {
  const d = new Date(ms);
  return d.toISOString().slice(0, 10);
}

export function evaluateRollup(
  page: Page,
  rollupProp: DatabaseProperty,
  db: Database,
  state: WorkspaceState,
  depth = 0
): RollupResult {
  if (depth > 4 || !rollupProp.rollup) {
    return { raw: null, display: '—' };
  }

  const { relationPropertyId, targetPropertyId, aggregation } = rollupProp.rollup;
  const relProp = db.properties.find((p) => p.id === relationPropertyId && p.type === 'relation');
  if (!relProp || !relProp.relation) {
    return { raw: null, display: 'Configure relation' };
  }

  const targetDb = state.databases[relProp.relation.targetDatabaseId];
  if (!targetDb) {
    return { raw: null, display: 'Missing target DB' };
  }

  const targetProp = targetDb.properties.find((p) => p.id === targetPropertyId);
  if (!targetProp) {
    return { raw: null, display: 'Select property' };
  }

  const linkedIds: string[] = Array.isArray(page.propertyValues?.[relProp.id])
    ? page.propertyValues[relProp.id]
    : [];

  const linkedPages: Page[] = linkedIds
    .map((id) => state.pages[id])
    .filter((p): p is Page => Boolean(p && !p.isTrashed));

  const values = linkedPages.map((lp) => {
    if (targetProp.type === 'rollup') {
      return evaluateRollup(lp, targetProp, targetDb, state, depth + 1).raw;
    }
    return getRawPropertyValue(lp, targetProp, targetDb);
  });

  return aggregateValues(values, linkedPages, targetProp, aggregation);
}

export function aggregateValues(
  values: any[],
  linkedPages: Page[],
  targetProp: DatabaseProperty,
  aggregation: RollupAggregation
): RollupResult {
  const flatDisplay = (v: any): string => {
    if (v === null || v === undefined) return '';
    if (typeof v === 'boolean') return v ? 'Checked' : 'Unchecked';
    if (Array.isArray(v)) return v.join(', ');
    if (typeof v === 'object' && 'start' in v) {
      return v.end ? `${v.start} → ${v.end}` : v.start || '';
    }
    return String(v);
  };

  switch (aggregation) {
    case 'show_original': {
      if (targetProp.type === 'title') {
        const refs = linkedPages.map((p) => ({ id: p.id, title: p.title || 'Untitled', icon: p.icon }));
        return {
          raw: refs.map((r) => r.title),
          display: refs.map((r) => r.title).join(', ') || '—',
          pageRefs: refs,
        };
      }
      const nonEmpty = values.filter((v) => !isEmptyValue(v)).map(flatDisplay);
      return { raw: nonEmpty, display: nonEmpty.join(', ') || '—' };
    }
    case 'show_unique': {
      const unique = Array.from(new Set(values.filter((v) => !isEmptyValue(v)).map(flatDisplay)));
      return { raw: unique, display: unique.join(', ') || '—' };
    }
    case 'count_all': {
      return { raw: linkedPages.length, display: String(linkedPages.length), numericValue: linkedPages.length };
    }
    case 'count_values': {
      const count = values.filter((v) => !isEmptyValue(v)).length;
      return { raw: count, display: String(count), numericValue: count };
    }
    case 'count_empty': {
      const count = values.filter((v) => isEmptyValue(v)).length;
      return { raw: count, display: String(count), numericValue: count };
    }
    case 'count_checked': {
      const count = values.filter((v) => v === true).length;
      return { raw: count, display: String(count), numericValue: count };
    }
    case 'percent_checked': {
      if (values.length === 0) {
        return { raw: 0, display: '0%', numericValue: 0, isPercent: true };
      }
      const checked = values.filter((v) => v === true).length;
      const pct = Math.round((checked / values.length) * 100);
      return { raw: pct, display: `${pct}%`, numericValue: pct, isPercent: true };
    }
    case 'sum': {
      const nums = values.map((v) => Number(v)).filter((n) => !Number.isNaN(n) && vIsNumeric(n));
      const sum = nums.reduce((acc, n) => acc + n, 0);
      return { raw: sum, display: formatNum(sum), numericValue: sum };
    }
    case 'average': {
      const nums = values
        .filter((v) => !isEmptyValue(v))
        .map((v) => Number(v))
        .filter((n) => !Number.isNaN(n));
      if (nums.length === 0) return { raw: 0, display: '0', numericValue: 0 };
      const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
      return { raw: avg, display: formatNum(avg), numericValue: avg };
    }
    case 'min': {
      const nums = values
        .filter((v) => !isEmptyValue(v))
        .map((v) => Number(v))
        .filter((n) => !Number.isNaN(n));
      if (nums.length === 0) return { raw: null, display: '—' };
      const min = Math.min(...nums);
      return { raw: min, display: formatNum(min), numericValue: min };
    }
    case 'max': {
      const nums = values
        .filter((v) => !isEmptyValue(v))
        .map((v) => Number(v))
        .filter((n) => !Number.isNaN(n));
      if (nums.length === 0) return { raw: null, display: '—' };
      const max = Math.max(...nums);
      return { raw: max, display: formatNum(max), numericValue: max };
    }
    case 'earliest_date': {
      const dates = values.map(extractDateMs).filter((d): d is number => d !== null);
      if (dates.length === 0) return { raw: null, display: '—' };
      const min = Math.min(...dates);
      const iso = formatDateShort(min);
      return { raw: iso, display: iso };
    }
    case 'latest_date': {
      const dates = values.map(extractDateMs).filter((d): d is number => d !== null);
      if (dates.length === 0) return { raw: null, display: '—' };
      const max = Math.max(...dates);
      const iso = formatDateShort(max);
      return { raw: iso, display: iso };
    }
  }
}

function vIsNumeric(n: number): boolean {
  return Number.isFinite(n);
}

function formatNum(n: number): string {
  if (Number.isInteger(n)) return String(n);
  return Number(n.toFixed(2)).toString();
}

/**
 * Pure helper to synchronize a relation change on a page, updating two-way back-relations
 * and enforcing single-item limits on both sides.
 */
export function applyRelationUpdate(
  state: WorkspaceState,
  pageId: string,
  propertyId: string,
  nextLinkedIds: string[]
): Record<string, Page> {
  const page = state.pages[pageId];
  if (!page || !page.databaseId) return state.pages;
  const db = state.databases[page.databaseId];
  if (!db) return state.pages;
  const prop = db.properties.find((p) => p.id === propertyId && p.type === 'relation');
  if (!prop || !prop.relation) return state.pages;

  const deduped = Array.from(new Set(nextLinkedIds.filter((id) => Boolean(state.pages[id]))));
  const clamped = prop.relation.limit === 'single' ? deduped.slice(-1) : deduped;

  const prevIds: string[] = Array.isArray(page.propertyValues[propertyId])
    ? page.propertyValues[propertyId]
    : [];

  const updatedPages: Record<string, Page> = {
    ...state.pages,
    [pageId]: {
      ...page,
      propertyValues: {
        ...page.propertyValues,
        [propertyId]: clamped,
      },
      updatedAt: new Date().toISOString(),
    },
  };

  if (prop.relation.twoWay && prop.relation.syncedPropertyId) {
    const syncedPropId = prop.relation.syncedPropertyId;
    const targetDb = state.databases[prop.relation.targetDatabaseId];
    const targetProp = targetDb?.properties.find((p) => p.id === syncedPropId);
    const targetLimit = targetProp?.relation?.limit || 'unlimited';

    const added = clamped.filter((id) => !prevIds.includes(id));
    const removed = prevIds.filter((id) => !clamped.includes(id));

    for (const targetId of removed) {
      const targetPage = updatedPages[targetId];
      if (!targetPage) continue;
      const existing: string[] = Array.isArray(targetPage.propertyValues[syncedPropId])
        ? targetPage.propertyValues[syncedPropId]
        : [];
      updatedPages[targetId] = {
        ...targetPage,
        propertyValues: {
          ...targetPage.propertyValues,
          [syncedPropId]: existing.filter((x) => x !== pageId),
        },
      };
    }

    for (const targetId of added) {
      const targetPage = updatedPages[targetId];
      if (!targetPage) continue;
      const existing: string[] = Array.isArray(targetPage.propertyValues[syncedPropId])
        ? targetPage.propertyValues[syncedPropId]
        : [];
      const merged = existing.includes(pageId) ? existing : [...existing, pageId];
      const targetClamped = targetLimit === 'single' ? [pageId] : merged;
      updatedPages[targetId] = {
        ...targetPage,
        propertyValues: {
          ...targetPage.propertyValues,
          [syncedPropId]: targetClamped,
        },
      };
    }
  }

  return updatedPages;
}
