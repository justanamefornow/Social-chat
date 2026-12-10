import {
  Database,
  DatabaseProperty,
  DatabaseView,
  DateValue,
  FilterGroup,
  FilterRule,
  Page,
  SortRule,
  TableCalcType,
  WorkspaceState,
} from '../types/workspace';
import { evaluateFormula } from './formulas';
import { evaluateRollup, getRawPropertyValue } from './rollups';

export function resolveComputedValue(
  page: Page,
  prop: DatabaseProperty,
  db: Database,
  state: WorkspaceState
): any {
  if (prop.type === 'rollup') {
    return evaluateRollup(page, prop, db, state).raw;
  }
  if (prop.type === 'formula' && prop.formula) {
    return evaluateFormula(prop.formula.expression, page, db, state).value;
  }
  return getRawPropertyValue(page, prop, db);
}

function isEmpty(val: any): boolean {
  if (val === null || val === undefined || val === '') return true;
  if (Array.isArray(val)) return val.length === 0;
  if (typeof val === 'object' && 'start' in val) return !val.start;
  return false;
}

function asComparableString(val: any): string {
  if (val === null || val === undefined) return '';
  if (Array.isArray(val)) return val.join(', ').toLowerCase();
  if (typeof val === 'object' && 'start' in val) return String((val as DateValue).start || '').toLowerCase();
  return String(val).toLowerCase();
}

function asNumber(val: any): number {
  if (typeof val === 'number') return val;
  if (typeof val === 'boolean') return val ? 1 : 0;
  const n = Number(val);
  return Number.isFinite(n) ? n : NaN;
}

function asDateMs(val: any): number {
  if (!val) return NaN;
  if (typeof val === 'object' && 'start' in val) return Date.parse((val as DateValue).start || '');
  return Date.parse(String(val));
}

export function evaluateFilterRule(
  page: Page,
  rule: FilterRule,
  db: Database,
  state: WorkspaceState
): boolean {
  const prop = db.properties.find((p) => p.id === rule.propertyId);
  if (!prop) return true;
  const val = resolveComputedValue(page, prop, db, state);
  const target = rule.value;

  switch (rule.operator) {
    case 'is_empty':
      return isEmpty(val);
    case 'is_not_empty':
      return !isEmpty(val);
    case 'is_checked':
      return Boolean(val) === true;
    case 'is_unchecked':
      return Boolean(val) === false;
    case 'equals': {
      if (Array.isArray(val)) {
        return val.map((v) => String(v).toLowerCase()).includes(String(target ?? '').toLowerCase());
      }
      return asComparableString(val) === String(target ?? '').toLowerCase();
    }
    case 'not_equals': {
      if (Array.isArray(val)) {
        return !val.map((v) => String(v).toLowerCase()).includes(String(target ?? '').toLowerCase());
      }
      return asComparableString(val) !== String(target ?? '').toLowerCase();
    }
    case 'contains':
      return asComparableString(val).includes(String(target ?? '').toLowerCase());
    case 'not_contains':
      return !asComparableString(val).includes(String(target ?? '').toLowerCase());
    case 'gt':
      return asNumber(val) > asNumber(target);
    case 'gte':
      return asNumber(val) >= asNumber(target);
    case 'lt':
      return asNumber(val) < asNumber(target);
    case 'lte':
      return asNumber(val) <= asNumber(target);
    case 'before':
      return asDateMs(val) < asDateMs(target);
    case 'after':
      return asDateMs(val) > asDateMs(target);
    default:
      return true;
  }
}

export function evaluateFilterGroup(
  page: Page,
  group: FilterGroup | undefined,
  db: Database,
  state: WorkspaceState
): boolean {
  if (!group) return true;
  const hasRules = group.rules.length > 0;
  const hasGroups = group.groups.length > 0;
  if (!hasRules && !hasGroups) return true;

  const results: boolean[] = [
    ...group.rules.map((r) => evaluateFilterRule(page, r, db, state)),
    ...group.groups.map((g) => evaluateFilterGroup(page, g, db, state)),
  ];

  return group.combinator === 'OR' ? results.some(Boolean) : results.every(Boolean);
}

export function sortItems(
  items: Page[],
  sorts: SortRule[],
  db: Database,
  state: WorkspaceState
): Page[] {
  if (!sorts || sorts.length === 0) return items;
  return [...items].sort((a, b) => {
    for (const sort of sorts) {
      const prop = db.properties.find((p) => p.id === sort.propertyId);
      if (!prop) continue;
      const va = resolveComputedValue(a, prop, db, state);
      const vb = resolveComputedValue(b, prop, db, state);
      let cmp = 0;

      if (prop.type === 'number' || (typeof va === 'number' && typeof vb === 'number')) {
        const na = Number.isFinite(asNumber(va)) ? asNumber(va) : -Infinity;
        const nb = Number.isFinite(asNumber(vb)) ? asNumber(vb) : -Infinity;
        cmp = na - nb;
      } else if (prop.type === 'date' || prop.type === 'created_time' || prop.type === 'last_edited_time') {
        const da = Number.isFinite(asDateMs(va)) ? asDateMs(va) : 0;
        const dbMs = Number.isFinite(asDateMs(vb)) ? asDateMs(vb) : 0;
        cmp = da - dbMs;
      } else if (prop.type === 'checkbox') {
        cmp = Number(Boolean(va)) - Number(Boolean(vb));
      } else {
        cmp = asComparableString(va).localeCompare(asComparableString(vb));
      }

      if (cmp !== 0) {
        return sort.direction === 'asc' ? cmp : -cmp;
      }
    }
    return 0;
  });
}

export function queryDatabaseItems(
  db: Database,
  view: DatabaseView,
  state: WorkspaceState,
  searchQuery = ''
): Page[] {
  const allItems = Object.values(state.pages).filter(
    (p) => p.databaseId === db.id && !p.isTrashed
  );

  const q = searchQuery.trim().toLowerCase();
  const filtered = allItems.filter((page) => {
    if (!evaluateFilterGroup(page, view.filters, db, state)) return false;
    if (!q) return true;
    if (page.title.toLowerCase().includes(q)) return true;
    return db.properties.some((prop) => {
      const val = resolveComputedValue(page, prop, db, state);
      return asComparableString(val).includes(q);
    });
  });

  return sortItems(filtered, view.sorts, db, state);
}

export interface GroupedItems {
  key: string;
  label: string;
  color?: string;
  items: Page[];
}

export function groupDatabaseItems(
  items: Page[],
  groupByPropertyId: string | undefined,
  db: Database,
  state: WorkspaceState,
  hideEmpty = false
): GroupedItems[] {
  if (!groupByPropertyId) {
    return [{ key: 'all', label: 'All Items', items }];
  }

  const prop = db.properties.find((p) => p.id === groupByPropertyId);
  if (!prop) {
    return [{ key: 'all', label: 'All Items', items }];
  }

  const groupsMap = new Map<string, GroupedItems>();

  if ((prop.type === 'status' || prop.type === 'select' || prop.type === 'multi_select') && prop.options) {
    for (const opt of prop.options) {
      groupsMap.set(opt.name, { key: opt.name, label: opt.name, color: opt.color, items: [] });
    }
  } else if (prop.type === 'checkbox') {
    groupsMap.set('Checked', { key: 'Checked', label: 'Checked', color: 'green', items: [] });
    groupsMap.set('Unchecked', { key: 'Unchecked', label: 'Unchecked', color: 'gray', items: [] });
  }

  for (const item of items) {
    const val = resolveComputedValue(item, prop, db, state);
    if (prop.type === 'checkbox') {
      const k = val ? 'Checked' : 'Unchecked';
      groupsMap.get(k)?.items.push(item);
      continue;
    }
    if (Array.isArray(val) && val.length > 0) {
      for (const entry of val) {
        const k = String(entry);
        if (!groupsMap.has(k)) {
          groupsMap.set(k, { key: k, label: k, color: 'gray', items: [] });
        }
        groupsMap.get(k)!.items.push(item);
      }
      continue;
    }
    const label = isEmpty(val) ? 'No Value' : String(typeof val === 'object' && 'start' in val ? val.start : val);
    if (!groupsMap.has(label)) {
      groupsMap.set(label, { key: label, label, color: 'gray', items: [] });
    }
    groupsMap.get(label)!.items.push(item);
  }

  const list = Array.from(groupsMap.values());
  return hideEmpty ? list.filter((g) => g.items.length > 0) : list;
}

export function computeTableCalculation(
  items: Page[],
  prop: DatabaseProperty,
  calc: TableCalcType,
  db: Database,
  state: WorkspaceState
): string {
  if (!calc || calc === 'none') return '';
  const values = items.map((item) => resolveComputedValue(item, prop, db, state));

  switch (calc) {
    case 'count_all':
      return `${items.length}`;
    case 'count_values':
      return `${values.filter((v) => !isEmpty(v)).length}`;
    case 'count_empty':
      return `${values.filter((v) => isEmpty(v)).length}`;
    case 'count_checked':
      return `${values.filter((v) => v === true).length}`;
    case 'percent_checked': {
      if (items.length === 0) return '0%';
      const checked = values.filter((v) => v === true).length;
      return `${Math.round((checked / items.length) * 100)}%`;
    }
    case 'sum': {
      const nums = values.map(asNumber).filter((n) => Number.isFinite(n));
      const sum = nums.reduce((a, b) => a + b, 0);
      return formatCalcNum(sum, prop);
    }
    case 'average': {
      const nums = values.filter((v) => !isEmpty(v)).map(asNumber).filter((n) => Number.isFinite(n));
      if (nums.length === 0) return '0';
      return formatCalcNum(nums.reduce((a, b) => a + b, 0) / nums.length, prop);
    }
    case 'min': {
      const nums = values.filter((v) => !isEmpty(v)).map(asNumber).filter((n) => Number.isFinite(n));
      if (nums.length === 0) return '—';
      return formatCalcNum(Math.min(...nums), prop);
    }
    case 'max': {
      const nums = values.filter((v) => !isEmpty(v)).map(asNumber).filter((n) => Number.isFinite(n));
      if (nums.length === 0) return '—';
      return formatCalcNum(Math.max(...nums), prop);
    }
    case 'range': {
      const nums = values.filter((v) => !isEmpty(v)).map(asNumber).filter((n) => Number.isFinite(n));
      if (nums.length === 0) return '—';
      return formatCalcNum(Math.max(...nums) - Math.min(...nums), prop);
    }
  }
}

function formatCalcNum(n: number, prop: DatabaseProperty): string {
  const rounded = Number.isInteger(n) ? String(n) : Number(n.toFixed(2)).toString();
  if (prop.numberFormat === 'currency') {
    return `${prop.currencySymbol || '$'}${Number(n).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
  }
  if (prop.numberFormat === 'percent') {
    return `${rounded}%`;
  }
  return rounded;
}
