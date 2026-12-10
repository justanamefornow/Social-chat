import {
  BlockColor,
  Database,
  DatabaseProperty,
  DateValue,
  Page,
  WorkspaceState,
} from '../types/workspace';
import { evaluateRollup, getRawPropertyValue } from './rollups';

export interface StyledText {
  __styled: true;
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  code?: boolean;
  color?: BlockColor;
  bgColor?: BlockColor;
  href?: string;
}

export interface PageRefValue {
  __pageRef: true;
  id: string;
  title: string;
  icon: string;
  page: Page;
  db: Database;
}

export interface FormulaResult {
  value: any;
  display: string;
  type: 'number' | 'string' | 'boolean' | 'date' | 'list' | 'styled' | 'page_ref' | 'empty' | 'error';
  styled?: StyledText;
  pageRefs?: { id: string; title: string; icon: string }[];
  error?: string;
  errorPos?: number;
}

export interface FormulaToken {
  type:
    | 'number'
    | 'string'
    | 'boolean'
    | 'identifier'
    | 'function'
    | 'operator'
    | 'punctuation'
    | 'whitespace'
    | 'unknown';
  value: string;
  start: number;
  end: number;
}

const KNOWN_FUNCTIONS = new Set([
  'prop',
  'var',
  'setting',
  'let',
  'lets',
  'if',
  'ifs',
  'and',
  'or',
  'not',
  'empty',
  'coalesce',
  'concat',
  'upper',
  'lower',
  'trim',
  'replace',
  'replaceAll',
  'contains',
  'length',
  'slice',
  'split',
  'format',
  'style',
  'link',
  'round',
  'floor',
  'ceil',
  'abs',
  'min',
  'max',
  'pow',
  'sqrt',
  'clamp',
  'toNumber',
  'now',
  'today',
  'dateAdd',
  'dateSubtract',
  'dateBetween',
  'formatDate',
  'year',
  'month',
  'day',
  'timestamp',
  'parseDate',
  'filter',
  'map',
  'find',
  'some',
  'every',
  'first',
  'last',
  'at',
  'join',
  'sum',
  'mean',
  'unique',
  'flat',
  'sort',
  'reverse',
  'includes',
  'random',
]);

export const FORMULA_FUNCTION_DOCS: {
  name: string;
  signature: string;
  description: string;
  example: string;
}[] = [
  { name: 'prop', signature: 'prop("Name")', description: 'Reads a property value from the current item.', example: 'prop("Effort") * 2' },
  { name: 'var', signature: 'var("Setting")', description: 'Reads a live Global Variable from Workspace Settings.', example: 'prop("Effort") * var("Difficulty Multiplier")' },
  { name: 'let', signature: 'let(name, value, expr)', description: 'Binds a single local variable inside an expression.', example: 'let(done, prop("Tasks").filter(current.prop("Completed")).length(), done + " done")' },
  { name: 'lets', signature: 'lets(a, v1, b, v2, expr)', description: 'Binds multiple sequential local variables.', example: 'lets(total, prop("Tasks").length(), done, prop("Tasks").filter(current.prop("Completed")).length(), if(total == 0, 0, round(done / total * 100)))' },
  { name: 'if', signature: 'if(cond, thenVal, elseVal)', description: 'Returns thenVal when condition is true, otherwise elseVal.', example: 'if(prop("Budget") > 5000, "High", "Standard")' },
  { name: 'ifs', signature: 'ifs(c1, v1, c2, v2, default)', description: 'Evaluates chained conditions in order.', example: 'ifs(prop("Score") >= 80, "On Track", prop("Score") >= 50, "At Risk", "Blocked")' },
  { name: 'filter', signature: 'list.filter(current ...)', description: 'Filters a relation or list using current item reference.', example: 'prop("Tasks").filter(current.prop("Status") == "Complete").length()' },
  { name: 'map', signature: 'list.map(current ...)', description: 'Transforms every item in a relation or list.', example: 'prop("Tasks").map(current.prop("Effort")).sum()' },
  { name: 'style', signature: 'style(text, "bold", "green", "green_background")', description: 'Applies rich text formatting and colors to formula output.', example: 'style("On Track", "bold", "green", "green_background")' },
  { name: 'dateBetween', signature: 'dateBetween(date1, date2, "days")', description: 'Calculates time between two dates (days, hours, weeks, months).', example: 'dateBetween(prop("Due Date"), today(), "days")' },
  { name: 'dateAdd', signature: 'dateAdd(date, amount, "days")', description: 'Adds days, weeks, months, or hours to a date.', example: 'formatDate(dateAdd(today(), 7, "days"), "YYYY-MM-DD")' },
  { name: 'formatDate', signature: 'formatDate(date, "MMM D, YYYY")', description: 'Formats a date into human-readable text.', example: 'formatDate(prop("Due Date"), "MMM D, YYYY")' },
  { name: 'round', signature: 'round(num, decimals?)', description: 'Rounds a number to the nearest integer or decimal places.', example: 'round(prop("Budget") / 12, 2)' },
  { name: 'sum', signature: 'list.sum()', description: 'Sums all numeric values in a list.', example: 'prop("Tasks").map(current.prop("Effort")).sum()' },
  { name: 'length', signature: 'val.length()', description: 'Returns item count for lists or character count for strings.', example: 'prop("Tasks").length()' },
  { name: 'empty', signature: 'empty(val)', description: 'Returns true if a value, text, or list is empty.', example: 'if(empty(prop("Due Date")), "Unscheduled", "Scheduled")' },
  { name: 'concat', signature: 'concat(a, b, ...)', description: 'Concatenates strings or values together.', example: 'concat(prop("Title"), " (", prop("Status"), ")")' },
];

export function tokenizeFormula(input: string, includeWhitespace = false): FormulaToken[] {
  const tokens: FormulaToken[] = [];
  let i = 0;
  const len = input.length;

  while (i < len) {
    const ch = input[i];

    // Whitespace
    if (/\s/.test(ch)) {
      const start = i;
      while (i < len && /\s/.test(input[i])) i++;
      if (includeWhitespace) {
        tokens.push({ type: 'whitespace', value: input.slice(start, i), start, end: i });
      }
      continue;
    }

    // String literal
    if (ch === '"' || ch === "'") {
      const quote = ch;
      const start = i;
      i++;
      let str = '';
      while (i < len && input[i] !== quote) {
        if (input[i] === '\\' && i + 1 < len) {
          i++;
          const esc = input[i];
          str += esc === 'n' ? '\n' : esc === 't' ? '\t' : esc;
        } else {
          str += input[i];
        }
        i++;
      }
      if (i < len && input[i] === quote) i++;
      tokens.push({
        type: 'string',
        value: includeWhitespace ? input.slice(start, i) : str,
        start,
        end: i,
      });
      continue;
    }

    // Number literal
    if (/[0-9]/.test(ch) || (ch === '.' && i + 1 < len && /[0-9]/.test(input[i + 1]))) {
      const start = i;
      let hasDot = ch === '.';
      i++;
      while (i < len && (/[0-9]/.test(input[i]) || (!hasDot && input[i] === '.'))) {
        if (input[i] === '.') hasDot = true;
        i++;
      }
      tokens.push({ type: 'number', value: input.slice(start, i), start, end: i });
      continue;
    }

    // Multi-char operators
    const two = input.slice(i, i + 2);
    if (['==', '!=', '<=', '>=', '&&', '||'].includes(two)) {
      tokens.push({ type: 'operator', value: two, start: i, end: i + 2 });
      i += 2;
      continue;
    }

    // Single-char operators
    if ('+-*/%^<>!?=:'.includes(ch)) {
      tokens.push({ type: 'operator', value: ch, start: i, end: i + 1 });
      i++;
      continue;
    }

    // Punctuation
    if ('(),.[]'.includes(ch)) {
      tokens.push({ type: 'punctuation', value: ch, start: i, end: i + 1 });
      i++;
      continue;
    }

    // Identifier / boolean / function
    if (/[a-zA-Z_$]/.test(ch)) {
      const start = i;
      i++;
      while (i < len && /[a-zA-Z0-9_$]/.test(input[i])) i++;
      const word = input.slice(start, i);
      if (word === 'true' || word === 'false') {
        tokens.push({ type: 'boolean', value: word, start, end: i });
      } else if (word === 'and' || word === 'or' || word === 'not') {
        tokens.push({ type: 'operator', value: word, start, end: i });
      } else {
        const nextNonSpace = input.slice(i).match(/^\s*\(/);
        tokens.push({
          type: KNOWN_FUNCTIONS.has(word) || nextNonSpace ? 'function' : 'identifier',
          value: word,
          start,
          end: i,
        });
      }
      continue;
    }

    tokens.push({ type: 'unknown', value: ch, start: i, end: i + 1 });
    i++;
  }

  return tokens;
}

// AST Node types
type ASTNode =
  | { kind: 'number'; value: number; pos: number }
  | { kind: 'string'; value: string; pos: number }
  | { kind: 'boolean'; value: boolean; pos: number }
  | { kind: 'identifier'; name: string; pos: number }
  | { kind: 'list'; items: ASTNode[]; pos: number }
  | { kind: 'unary'; op: string; operand: ASTNode; pos: number }
  | { kind: 'binary'; op: string; left: ASTNode; right: ASTNode; pos: number }
  | { kind: 'ternary'; cond: ASTNode; thenBranch: ASTNode; elseBranch: ASTNode; pos: number }
  | { kind: 'call'; name: string; args: ASTNode[]; pos: number }
  | { kind: 'method'; target: ASTNode; name: string; args: ASTNode[]; pos: number }
  | { kind: 'member'; target: ASTNode; name: string; pos: number };

class FormulaParseError extends Error {
  pos: number;
  constructor(message: string, pos: number) {
    super(message);
    this.pos = pos;
  }
}

class Parser {
  private tokens: FormulaToken[];
  private pos = 0;

  constructor(tokens: FormulaToken[]) {
    this.tokens = tokens;
  }

  private peek(): FormulaToken | undefined {
    return this.tokens[this.pos];
  }

  private consume(): FormulaToken {
    return this.tokens[this.pos++];
  }

  private match(type: FormulaToken['type'], value?: string): boolean {
    const t = this.peek();
    if (!t || t.type !== type) return false;
    if (value !== undefined && t.value !== value) return false;
    this.pos++;
    return true;
  }

  parse(): ASTNode {
    const node = this.parseTernary();
    if (this.pos < this.tokens.length) {
      const extra = this.tokens[this.pos];
      throw new FormulaParseError(`Unexpected token "${extra.value}"`, extra.start);
    }
    return node;
  }

  private parseTernary(): ASTNode {
    const expr = this.parseOr();
    if (this.match('operator', '?')) {
      const thenBranch = this.parseTernary();
      if (!this.match('operator', ':')) {
        const t = this.peek();
        throw new FormulaParseError('Expected ":" in conditional expression', t?.start ?? 0);
      }
      const elseBranch = this.parseTernary();
      return { kind: 'ternary', cond: expr, thenBranch, elseBranch, pos: expr.pos };
    }
    return expr;
  }

  private parseOr(): ASTNode {
    let left = this.parseAnd();
    while (this.peek()?.type === 'operator' && (this.peek()!.value === '||' || this.peek()!.value === 'or')) {
      const op = this.consume();
      const right = this.parseAnd();
      left = { kind: 'binary', op: '||', left, right, pos: op.start };
    }
    return left;
  }

  private parseAnd(): ASTNode {
    let left = this.parseEquality();
    while (this.peek()?.type === 'operator' && (this.peek()!.value === '&&' || this.peek()!.value === 'and')) {
      const op = this.consume();
      const right = this.parseEquality();
      left = { kind: 'binary', op: '&&', left, right, pos: op.start };
    }
    return left;
  }

  private parseEquality(): ASTNode {
    let left = this.parseComparison();
    while (this.peek()?.type === 'operator' && (this.peek()!.value === '==' || this.peek()!.value === '!=' || this.peek()!.value === '=')) {
      const op = this.consume();
      const right = this.parseComparison();
      left = { kind: 'binary', op: op.value === '=' ? '==' : op.value, left, right, pos: op.start };
    }
    return left;
  }

  private parseComparison(): ASTNode {
    let left = this.parseAdditive();
    while (this.peek()?.type === 'operator' && ['<', '<=', '>', '>='].includes(this.peek()!.value)) {
      const op = this.consume();
      const right = this.parseAdditive();
      left = { kind: 'binary', op: op.value, left, right, pos: op.start };
    }
    return left;
  }

  private parseAdditive(): ASTNode {
    let left = this.parseMultiplicative();
    while (this.peek()?.type === 'operator' && (this.peek()!.value === '+' || this.peek()!.value === '-')) {
      const op = this.consume();
      const right = this.parseMultiplicative();
      left = { kind: 'binary', op: op.value, left, right, pos: op.start };
    }
    return left;
  }

  private parseMultiplicative(): ASTNode {
    let left = this.parsePower();
    while (this.peek()?.type === 'operator' && ['*', '/', '%'].includes(this.peek()!.value)) {
      const op = this.consume();
      const right = this.parsePower();
      left = { kind: 'binary', op: op.value, left, right, pos: op.start };
    }
    return left;
  }

  private parsePower(): ASTNode {
    let left = this.parseUnary();
    while (this.peek()?.type === 'operator' && this.peek()!.value === '^') {
      const op = this.consume();
      const right = this.parseUnary();
      left = { kind: 'binary', op: '^', left, right, pos: op.start };
    }
    return left;
  }

  private parseUnary(): ASTNode {
    const t = this.peek();
    if (t && t.type === 'operator' && (t.value === '-' || t.value === '+' || t.value === '!' || t.value === 'not')) {
      this.consume();
      const operand = this.parseUnary();
      return { kind: 'unary', op: t.value === 'not' ? '!' : t.value, operand, pos: t.start };
    }
    return this.parsePostfix();
  }

  private parsePostfix(): ASTNode {
    let node = this.parsePrimary();
    while (this.match('punctuation', '.')) {
      const member = this.peek();
      if (!member || (member.type !== 'identifier' && member.type !== 'function')) {
        throw new FormulaParseError('Expected method or property name after "."', member?.start ?? node.pos);
      }
      this.consume();
      if (this.match('punctuation', '(')) {
        const args = this.parseArgList();
        node = { kind: 'method', target: node, name: member.value, args, pos: member.start };
      } else {
        node = { kind: 'member', target: node, name: member.value, pos: member.start };
      }
    }
    return node;
  }

  private parseArgList(): ASTNode[] {
    const args: ASTNode[] = [];
    if (this.match('punctuation', ')')) return args;
    while (true) {
      args.push(this.parseTernary());
      if (this.match('punctuation', ',')) {
        if (this.match('punctuation', ')')) break;
        continue;
      }
      if (!this.match('punctuation', ')')) {
        const t = this.peek();
        throw new FormulaParseError('Expected ")" to close function call', t?.start ?? 0);
      }
      break;
    }
    return args;
  }

  private parsePrimary(): ASTNode {
    const t = this.peek();
    if (!t) {
      throw new FormulaParseError('Unexpected end of formula', 0);
    }

    if (t.type === 'number') {
      this.consume();
      return { kind: 'number', value: Number(t.value), pos: t.start };
    }

    if (t.type === 'string') {
      this.consume();
      return { kind: 'string', value: t.value, pos: t.start };
    }

    if (t.type === 'boolean') {
      this.consume();
      return { kind: 'boolean', value: t.value === 'true', pos: t.start };
    }

    if (t.type === 'punctuation' && t.value === '(') {
      this.consume();
      const expr = this.parseTernary();
      if (!this.match('punctuation', ')')) {
        throw new FormulaParseError('Missing closing parenthesis ")"', t.start);
      }
      return expr;
    }

    if (t.type === 'punctuation' && t.value === '[') {
      this.consume();
      const items: ASTNode[] = [];
      if (!this.match('punctuation', ']')) {
        while (true) {
          items.push(this.parseTernary());
          if (this.match('punctuation', ',')) {
            if (this.match('punctuation', ']')) break;
            continue;
          }
          if (!this.match('punctuation', ']')) {
            throw new FormulaParseError('Missing closing bracket "]"', t.start);
          }
          break;
        }
      }
      return { kind: 'list', items, pos: t.start };
    }

    if (t.type === 'function' || t.type === 'identifier') {
      this.consume();
      if (this.match('punctuation', '(')) {
        const args = this.parseArgList();
        return { kind: 'call', name: t.value, args, pos: t.start };
      }
      return { kind: 'identifier', name: t.value, pos: t.start };
    }

    throw new FormulaParseError(`Unexpected "${t.value}"`, t.start);
  }
}

interface EvalContext {
  page: Page;
  db: Database;
  state: WorkspaceState;
  locals: Record<string, any>;
  depth: number;
}

function isPageRef(val: any): val is PageRefValue {
  return Boolean(val && typeof val === 'object' && val.__pageRef === true);
}

function isStyledText(val: any): val is StyledText {
  return Boolean(val && typeof val === 'object' && val.__styled === true);
}

function toTruthy(val: any): boolean {
  if (val === null || val === undefined || val === false || val === 0 || val === '') return false;
  if (Array.isArray(val)) return val.length > 0;
  return true;
}

function toStringValue(val: any): string {
  if (val === null || val === undefined) return '';
  if (isStyledText(val)) return val.text;
  if (isPageRef(val)) return val.title;
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  if (Array.isArray(val)) return val.map(toStringValue).join(', ');
  if (typeof val === 'object' && 'start' in val) {
    return val.end ? `${val.start} → ${val.end}` : val.start || '';
  }
  return String(val);
}

function toNumberValue(val: any): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val === 'boolean') return val ? 1 : 0;
  if (isStyledText(val)) return Number(val.text) || 0;
  if (val instanceof Date) return val.getTime();
  if (typeof val === 'string') {
    const n = Number(val.trim());
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function toDateValue(val: any): Date | null {
  if (val instanceof Date) return Number.isNaN(val.getTime()) ? null : val;
  if (typeof val === 'number') {
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof val === 'string' && val.trim()) {
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(val.trim()) ? `${val.trim()}T00:00:00` : val.trim();
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (val && typeof val === 'object' && typeof (val as DateValue).start === 'string') {
    return toDateValue((val as DateValue).start);
  }
  return null;
}

function readPropertyForFormula(
  nameOrId: string,
  page: Page,
  db: Database,
  state: WorkspaceState,
  depth: number
): any {
  const lower = nameOrId.toLowerCase();
  const prop =
    db.properties.find((p) => p.name.toLowerCase() === lower) ||
    db.properties.find((p) => p.id === nameOrId);

  if (!prop) {
    throw new FormulaParseError(`Property "${nameOrId}" not found in "${db.name}"`, 0);
  }

  if (prop.type === 'relation' && prop.relation) {
    const targetDb = state.databases[prop.relation.targetDatabaseId];
    const ids: string[] = Array.isArray(page.propertyValues?.[prop.id])
      ? page.propertyValues[prop.id]
      : [];
    if (!targetDb) return [];
    return ids
      .map((id) => state.pages[id])
      .filter((p): p is Page => Boolean(p && !p.isTrashed))
      .map<PageRefValue>((p) => ({
        __pageRef: true,
        id: p.id,
        title: p.title || 'Untitled',
        icon: p.icon,
        page: p,
        db: targetDb,
      }));
  }

  if (prop.type === 'rollup') {
    return evaluateRollup(page, prop, db, state, depth + 1).raw;
  }

  if (prop.type === 'formula' && prop.formula) {
    if (depth > 5) return null;
    const res = evaluateFormula(prop.formula.expression, page, db, state, depth + 1);
    return res.error ? null : res.value;
  }

  const raw = getRawPropertyValue(page, prop, db);
  if (prop.type === 'date' && raw) {
    return toDateValue(raw);
  }
  if (prop.type === 'checkbox') {
    return Boolean(raw);
  }
  if (prop.type === 'number') {
    return raw === undefined || raw === null || raw === '' ? 0 : Number(raw);
  }
  return raw ?? '';
}

function readGlobalSetting(name: string, state: WorkspaceState): any {
  const lower = name.toLowerCase();
  const found = state.settings.globalVariables.find((v) => v.name.toLowerCase() === lower);
  if (!found) return null;
  if (found.type === 'number') return Number(found.value) || 0;
  if (found.type === 'boolean') return found.value === 'true';
  return found.value;
}

function evalNode(node: ASTNode, ctx: EvalContext): any {
  switch (node.kind) {
    case 'number':
      return node.value;
    case 'string':
      return node.value;
    case 'boolean':
      return node.value;
    case 'list':
      return node.items.map((item) => evalNode(item, ctx));
    case 'identifier': {
      if (node.name in ctx.locals) {
        return ctx.locals[node.name];
      }
      // Allow bare property name lookup if it matches a property in the DB
      const matchingProp = ctx.db.properties.find(
        (p) => p.name.toLowerCase() === node.name.toLowerCase()
      );
      if (matchingProp) {
        return readPropertyForFormula(matchingProp.name, ctx.page, ctx.db, ctx.state, ctx.depth);
      }
      // Also allow direct lookup of global variable
      const gVal = readGlobalSetting(node.name, ctx.state);
      if (gVal !== null) return gVal;
      throw new FormulaParseError(`Unknown identifier "${node.name}"`, node.pos);
    }
    case 'unary': {
      const val = evalNode(node.operand, ctx);
      if (node.op === '-') return -toNumberValue(val);
      if (node.op === '+') return +toNumberValue(val);
      if (node.op === '!') return !toTruthy(val);
      return val;
    }
    case 'ternary': {
      return toTruthy(evalNode(node.cond, ctx))
        ? evalNode(node.thenBranch, ctx)
        : evalNode(node.elseBranch, ctx);
    }
    case 'binary': {
      if (node.op === '&&') {
        return toTruthy(evalNode(node.left, ctx)) ? evalNode(node.right, ctx) : false;
      }
      if (node.op === '||') {
        const l = evalNode(node.left, ctx);
        return toTruthy(l) ? l : evalNode(node.right, ctx);
      }
      const l = evalNode(node.left, ctx);
      const r = evalNode(node.right, ctx);
      switch (node.op) {
        case '+':
          if (typeof l === 'string' || typeof r === 'string' || isStyledText(l) || isStyledText(r)) {
            return toStringValue(l) + toStringValue(r);
          }
          return toNumberValue(l) + toNumberValue(r);
        case '-':
          return toNumberValue(l) - toNumberValue(r);
        case '*':
          return toNumberValue(l) * toNumberValue(r);
        case '/': {
          const denom = toNumberValue(r);
          if (denom === 0) return 0;
          return toNumberValue(l) / denom;
        }
        case '%': {
          const denom = toNumberValue(r);
          return denom === 0 ? 0 : toNumberValue(l) % denom;
        }
        case '^':
          return Math.pow(toNumberValue(l), toNumberValue(r));
        case '==':
          return compareValues(l, r) === 0;
        case '!=':
          return compareValues(l, r) !== 0;
        case '<':
          return compareValues(l, r) < 0;
        case '<=':
          return compareValues(l, r) <= 0;
        case '>':
          return compareValues(l, r) > 0;
        case '>=':
          return compareValues(l, r) >= 0;
      }
      return null;
    }
    case 'member': {
      const target = evalNode(node.target, ctx);
      if (isPageRef(target)) {
        return readPropertyForFormula(node.name, target.page, target.db, ctx.state, ctx.depth + 1);
      }
      if (node.name === 'length') {
        return Array.isArray(target) || typeof target === 'string' ? target.length : 0;
      }
      throw new FormulaParseError(`Cannot access ".${node.name}" on value`, node.pos);
    }
    case 'call':
      return evalCall(node.name, node.args, null, ctx, node.pos);
    case 'method': {
      const target = evalNode(node.target, ctx);
      return evalCall(node.name, node.args, target, ctx, node.pos);
    }
  }
}

function compareValues(a: any, b: any): number {
  if (a instanceof Date || b instanceof Date) {
    const da = toDateValue(a)?.getTime() ?? 0;
    const db = toDateValue(b)?.getTime() ?? 0;
    return da - db;
  }
  if (typeof a === 'number' && typeof b === 'number') {
    return a - b;
  }
  if (typeof a === 'boolean' && typeof b === 'boolean') {
    return Number(a) - Number(b);
  }
  const sa = toStringValue(a);
  const sb = toStringValue(b);
  if (sa === sb) return 0;
  return sa < sb ? -1 : 1;
}

function evalCall(
  name: string,
  argNodes: ASTNode[],
  target: any,
  ctx: EvalContext,
  pos: number
): any {
  // Special forms that control evaluation (lazy args / scoped bindings)
  if (name === 'let') {
    if (argNodes.length !== 3) {
      throw new FormulaParseError('let(name, value, expr) requires exactly 3 arguments', pos);
    }
    const varNode = argNodes[0];
    if (varNode.kind !== 'identifier') {
      throw new FormulaParseError('First argument of let() must be a variable name', varNode.pos);
    }
    const val = evalNode(argNodes[1], ctx);
    return evalNode(argNodes[2], {
      ...ctx,
      locals: { ...ctx.locals, [varNode.name]: val },
    });
  }

  if (name === 'lets') {
    if (argNodes.length < 3 || argNodes.length % 2 === 0) {
      throw new FormulaParseError('lets(v1, val1, ..., expr) requires pairs plus a final expression', pos);
    }
    const nextLocals = { ...ctx.locals };
    for (let i = 0; i < argNodes.length - 1; i += 2) {
      const varNode = argNodes[i];
      if (varNode.kind !== 'identifier') {
        throw new FormulaParseError('Variable name expected in lets()', varNode.pos);
      }
      nextLocals[varNode.name] = evalNode(argNodes[i + 1], { ...ctx, locals: nextLocals });
    }
    return evalNode(argNodes[argNodes.length - 1], { ...ctx, locals: nextLocals });
  }

  if (name === 'if') {
    if (argNodes.length < 2 || argNodes.length > 3) {
      throw new FormulaParseError('if(condition, thenVal, elseVal) requires 2 or 3 arguments', pos);
    }
    if (toTruthy(evalNode(argNodes[0], ctx))) {
      return evalNode(argNodes[1], ctx);
    }
    return argNodes[2] ? evalNode(argNodes[2], ctx) : '';
  }

  if (name === 'ifs') {
    if (argNodes.length < 3) {
      throw new FormulaParseError('ifs(cond1, val1, ..., defaultVal) requires at least 3 arguments', pos);
    }
    let i = 0;
    while (i + 1 < argNodes.length) {
      if (toTruthy(evalNode(argNodes[i], ctx))) {
        return evalNode(argNodes[i + 1], ctx);
      }
      i += 2;
    }
    return i < argNodes.length ? evalNode(argNodes[i], ctx) : '';
  }

  // Higher-order list methods with `current` binding
  if (['filter', 'map', 'find', 'some', 'every'].includes(name)) {
    const listVal = target !== null ? target : evalNode(argNodes[0], ctx);
    const exprNode = target !== null ? argNodes[0] : argNodes[1];
    if (!exprNode) {
      throw new FormulaParseError(`${name}() requires an expression argument`, pos);
    }
    const arr = Array.isArray(listVal) ? listVal : listVal ? [listVal] : [];
    const evalItem = (item: any, index: number) =>
      evalNode(exprNode, {
        ...ctx,
        locals: { ...ctx.locals, current: item, index },
      });

    if (name === 'filter') return arr.filter((item, idx) => toTruthy(evalItem(item, idx)));
    if (name === 'map') return arr.map((item, idx) => evalItem(item, idx));
    if (name === 'find') return arr.find((item, idx) => toTruthy(evalItem(item, idx))) ?? null;
    if (name === 'some') return arr.some((item, idx) => toTruthy(evalItem(item, idx)));
    if (name === 'every') return arr.every((item, idx) => toTruthy(evalItem(item, idx)));
  }

  // Eagerly evaluate remaining args
  const args = argNodes.map((a) => evalNode(a, ctx));
  const allArgs = target !== null ? [target, ...args] : args;

  switch (name) {
    case 'prop': {
      const propName = toStringValue(target !== null ? args[0] : args[0]);
      if (target !== null && isPageRef(target)) {
        return readPropertyForFormula(propName, target.page, target.db, ctx.state, ctx.depth + 1);
      }
      return readPropertyForFormula(propName, ctx.page, ctx.db, ctx.state, ctx.depth + 1);
    }
    case 'var':
    case 'setting': {
      const varName = toStringValue(args[0]);
      const val = readGlobalSetting(varName, ctx.state);
      return val !== null ? val : 0;
    }
    case 'and':
      return allArgs.every(toTruthy);
    case 'or':
      return allArgs.some(toTruthy);
    case 'not':
      return !toTruthy(allArgs[0]);
    case 'empty': {
      const v = allArgs[0];
      if (v === null || v === undefined || v === '') return true;
      if (Array.isArray(v)) return v.length === 0;
      return false;
    }
    case 'coalesce':
      return allArgs.find((v) => v !== null && v !== undefined && v !== '') ?? '';
    case 'length': {
      const v = allArgs[0];
      if (Array.isArray(v)) return v.length;
      return toStringValue(v).length;
    }
    case 'first': {
      const arr = Array.isArray(allArgs[0]) ? allArgs[0] : [];
      return arr[0] ?? null;
    }
    case 'last': {
      const arr = Array.isArray(allArgs[0]) ? allArgs[0] : [];
      return arr[arr.length - 1] ?? null;
    }
    case 'at': {
      const arr = Array.isArray(allArgs[0]) ? allArgs[0] : [];
      const idx = toNumberValue(allArgs[1]);
      return idx < 0 ? arr[arr.length + idx] ?? null : arr[idx] ?? null;
    }
    case 'join': {
      const arr = Array.isArray(allArgs[0]) ? allArgs[0] : [allArgs[0]];
      const sep = allArgs[1] !== undefined ? toStringValue(allArgs[1]) : ', ';
      return arr.map(toStringValue).join(sep);
    }
    case 'sum': {
      const list = Array.isArray(allArgs[0]) ? allArgs[0] : allArgs;
      return list.reduce((acc: number, v: any) => acc + toNumberValue(v), 0);
    }
    case 'mean': {
      const list = Array.isArray(allArgs[0]) ? allArgs[0] : allArgs;
      if (list.length === 0) return 0;
      return list.reduce((acc: number, v: any) => acc + toNumberValue(v), 0) / list.length;
    }
    case 'min': {
      const list = Array.isArray(allArgs[0]) ? allArgs[0] : allArgs;
      if (list.length === 0) return 0;
      return Math.min(...list.map(toNumberValue));
    }
    case 'max': {
      const list = Array.isArray(allArgs[0]) ? allArgs[0] : allArgs;
      if (list.length === 0) return 0;
      return Math.max(...list.map(toNumberValue));
    }
    case 'unique': {
      const arr = Array.isArray(allArgs[0]) ? allArgs[0] : [];
      const seen = new Set<string>();
      return arr.filter((item) => {
        const key = isPageRef(item) ? item.id : toStringValue(item);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }
    case 'flat': {
      const arr = Array.isArray(allArgs[0]) ? allArgs[0] : [];
      return arr.flat();
    }
    case 'sort': {
      const arr = Array.isArray(allArgs[0]) ? [...allArgs[0]] : [];
      return arr.sort(compareValues);
    }
    case 'reverse': {
      const arr = Array.isArray(allArgs[0]) ? [...allArgs[0]] : [];
      return arr.reverse();
    }
    case 'includes': {
      const source = allArgs[0];
      const needle = allArgs[1];
      if (Array.isArray(source)) {
        return source.some((x) => compareValues(x, needle) === 0);
      }
      return toStringValue(source).toLowerCase().includes(toStringValue(needle).toLowerCase());
    }
    // String functions
    case 'concat':
      return allArgs.map(toStringValue).join('');
    case 'format':
      return toStringValue(allArgs[0]);
    case 'upper':
      return toStringValue(allArgs[0]).toUpperCase();
    case 'lower':
      return toStringValue(allArgs[0]).toLowerCase();
    case 'trim':
      return toStringValue(allArgs[0]).trim();
    case 'contains':
      return toStringValue(allArgs[0]).toLowerCase().includes(toStringValue(allArgs[1]).toLowerCase());
    case 'replace':
      return toStringValue(allArgs[0]).replace(toStringValue(allArgs[1]), toStringValue(allArgs[2]));
    case 'replaceAll':
      return toStringValue(allArgs[0]).split(toStringValue(allArgs[1])).join(toStringValue(allArgs[2]));
    case 'slice':
      return toStringValue(allArgs[0]).slice(
        toNumberValue(allArgs[1]),
        allArgs[2] !== undefined ? toNumberValue(allArgs[2]) : undefined
      );
    case 'split':
      return toStringValue(allArgs[0]).split(toStringValue(allArgs[1] ?? ','));
    case 'style': {
      const baseText = toStringValue(allArgs[0]);
      const styled: StyledText = isStyledText(allArgs[0])
        ? { ...allArgs[0] }
        : { __styled: true, text: baseText };
      for (let i = 1; i < allArgs.length; i++) {
        const s = toStringValue(allArgs[i]).toLowerCase().trim();
        if (s === 'b' || s === 'bold') styled.bold = true;
        else if (s === 'i' || s === 'italic') styled.italic = true;
        else if (s === 'u' || s === 'underline') styled.underline = true;
        else if (s === 's' || s === 'strikethrough') styled.strikethrough = true;
        else if (s === 'c' || s === 'code') styled.code = true;
        else if (s.endsWith('_background')) {
          styled.bgColor = s.replace('_background', '') as BlockColor;
        } else {
          styled.color = s as BlockColor;
        }
      }
      return styled;
    }
    case 'link': {
      return {
        __styled: true,
        text: toStringValue(allArgs[0]),
        href: toStringValue(allArgs[1]),
        underline: true,
        color: 'blue',
      } as StyledText;
    }
    // Math functions
    case 'round': {
      const num = toNumberValue(allArgs[0]);
      const dec = allArgs[1] !== undefined ? Math.max(0, Math.floor(toNumberValue(allArgs[1]))) : 0;
      const factor = Math.pow(10, dec);
      return Math.round(num * factor) / factor;
    }
    case 'floor':
      return Math.floor(toNumberValue(allArgs[0]));
    case 'ceil':
      return Math.ceil(toNumberValue(allArgs[0]));
    case 'abs':
      return Math.abs(toNumberValue(allArgs[0]));
    case 'pow':
      return Math.pow(toNumberValue(allArgs[0]), toNumberValue(allArgs[1]));
    case 'sqrt':
      return Math.sqrt(Math.max(0, toNumberValue(allArgs[0])));
    case 'clamp':
      return Math.min(Math.max(toNumberValue(allArgs[0]), toNumberValue(allArgs[1])), toNumberValue(allArgs[2]));
    case 'toNumber':
      return toNumberValue(allArgs[0]);
    case 'random':
      return Math.random();
    // Date functions
    case 'now':
      return new Date();
    case 'today': {
      const d = new Date();
      return new Date(d.getFullYear(), d.getMonth(), d.getDate());
    }
    case 'parseDate':
      return toDateValue(allArgs[0]);
    case 'year':
      return toDateValue(allArgs[0])?.getFullYear() ?? 0;
    case 'month':
      return (toDateValue(allArgs[0])?.getMonth() ?? -1) + 1;
    case 'day':
      return toDateValue(allArgs[0])?.getDate() ?? 0;
    case 'timestamp':
      return toDateValue(allArgs[0])?.getTime() ?? 0;
    case 'dateAdd':
    case 'dateSubtract': {
      const d = toDateValue(allArgs[0]);
      if (!d) return null;
      const delta = toNumberValue(allArgs[1]) * (name === 'dateSubtract' ? -1 : 1);
      const unit = toStringValue(allArgs[2] || 'days').toLowerCase();
      const copy = new Date(d.getTime());
      if (unit.startsWith('day')) copy.setDate(copy.getDate() + delta);
      else if (unit.startsWith('week')) copy.setDate(copy.getDate() + delta * 7);
      else if (unit.startsWith('month')) copy.setMonth(copy.getMonth() + delta);
      else if (unit.startsWith('year')) copy.setFullYear(copy.getFullYear() + delta);
      else if (unit.startsWith('hour')) copy.setHours(copy.getHours() + delta);
      else if (unit.startsWith('min')) copy.setMinutes(copy.getMinutes() + delta);
      return copy;
    }
    case 'dateBetween': {
      const d1 = toDateValue(allArgs[0]);
      const d2 = toDateValue(allArgs[1]);
      if (!d1 || !d2) return 0;
      const diffMs = d1.getTime() - d2.getTime();
      const unit = toStringValue(allArgs[2] || 'days').toLowerCase();
      if (unit.startsWith('hour')) return Math.round(diffMs / 3600000);
      if (unit.startsWith('week')) return Math.round(diffMs / (86400000 * 7));
      if (unit.startsWith('month')) return Math.round(diffMs / (86400000 * 30.4375));
      if (unit.startsWith('year')) return Math.round(diffMs / (86400000 * 365.25));
      return Math.round(diffMs / 86400000);
    }
    case 'formatDate': {
      const d = toDateValue(allArgs[0]);
      if (!d) return '';
      const fmt = toStringValue(allArgs[1] || 'YYYY-MM-DD');
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const fullMonths = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December',
      ];
      return fmt
        .replace(/YYYY/g, String(d.getFullYear()))
        .replace(/MMMM/g, fullMonths[d.getMonth()])
        .replace(/MMM/g, months[d.getMonth()])
        .replace(/MM/g, String(d.getMonth() + 1).padStart(2, '0'))
        .replace(/DD/g, String(d.getDate()).padStart(2, '0'))
        .replace(/\bD\b/g, String(d.getDate()));
    }
    default:
      throw new FormulaParseError(`Unknown function "${name}()"`, pos);
  }
}

export function evaluateFormula(
  expression: string,
  page: Page,
  db: Database,
  state: WorkspaceState,
  depth = 0
): FormulaResult {
  const trimmed = (expression || '').trim();
  if (!trimmed) {
    return { value: '', display: '', type: 'empty' };
  }
  try {
    const tokens = tokenizeFormula(trimmed, false);
    const parser = new Parser(tokens);
    const ast = parser.parse();
    const raw = evalNode(ast, { page, db, state, locals: {}, depth });
    return formatFormulaResult(raw);
  } catch (err: any) {
    return {
      value: null,
      display: 'Error',
      type: 'error',
      error: err?.message || 'Formula evaluation error',
      errorPos: typeof err?.pos === 'number' ? err.pos : undefined,
    };
  }
}

function formatFormulaResult(raw: any): FormulaResult {
  if (raw === null || raw === undefined || raw === '') {
    return { value: '', display: '', type: 'empty' };
  }
  if (isStyledText(raw)) {
    return { value: raw.text, display: raw.text, type: 'styled', styled: raw };
  }
  if (isPageRef(raw)) {
    return {
      value: raw.title,
      display: raw.title,
      type: 'page_ref',
      pageRefs: [{ id: raw.id, title: raw.title, icon: raw.icon }],
    };
  }
  if (typeof raw === 'boolean') {
    return { value: raw, display: raw ? 'True' : 'False', type: 'boolean' };
  }
  if (typeof raw === 'number') {
    const display = Number.isInteger(raw) ? String(raw) : Number(raw.toFixed(2)).toString();
    return { value: raw, display, type: 'number' };
  }
  if (raw instanceof Date) {
    const iso = raw.toISOString().slice(0, 10);
    return { value: iso, display: iso, type: 'date' };
  }
  if (Array.isArray(raw)) {
    const pageRefs = raw
      .filter(isPageRef)
      .map((r) => ({ id: r.id, title: r.title, icon: r.icon }));
    if (pageRefs.length > 0) {
      return {
        value: pageRefs.map((r) => r.title),
        display: pageRefs.map((r) => r.title).join(', '),
        type: 'page_ref',
        pageRefs,
      };
    }
    const display = raw.map(toStringValue).join(', ');
    return { value: raw, display, type: 'list' };
  }
  return { value: String(raw), display: String(raw), type: 'string' };
}

export interface FormulaSuggestion {
  label: string;
  insertText: string;
  kind: 'property' | 'function' | 'variable';
  detail: string;
}

export function getFormulaCompletions(
  query: string,
  db: Database,
  state: WorkspaceState
): FormulaSuggestion[] {
  const q = query.trim().toLowerCase();
  const suggestions: FormulaSuggestion[] = [];

  for (const prop of db.properties) {
    suggestions.push({
      label: prop.name,
      insertText: `prop("${prop.name}")`,
      kind: 'property',
      detail: `Property (${prop.type})`,
    });
  }

  for (const v of state.settings.globalVariables) {
    suggestions.push({
      label: v.name,
      insertText: `var("${v.name}")`,
      kind: 'variable',
      detail: `Global setting (${v.value})`,
    });
  }

  for (const fn of FORMULA_FUNCTION_DOCS) {
    suggestions.push({
      label: fn.name,
      insertText: `${fn.name}(`,
      kind: 'function',
      detail: fn.signature,
    });
  }

  if (!q) return suggestions.slice(0, 14);
  return suggestions
    .filter((s) => s.label.toLowerCase().includes(q) || s.detail.toLowerCase().includes(q))
    .slice(0, 12);
}
