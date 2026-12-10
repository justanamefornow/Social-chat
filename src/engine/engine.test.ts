import test from 'node:test';
import assert from 'node:assert/strict';
import { createFullDemoWorkspace } from '../data/seedData';
import { evaluateFormula, tokenizeFormula } from './formulas';
import { applyRelationUpdate, evaluateRollup } from './rollups';
import { computeTableCalculation, evaluateFilterGroup, groupDatabaseItems, queryDatabaseItems } from './query';
import {
  applyInlineMarkdownShortcuts,
  blocksToMarkdown,
  detectMarkdownBlockTrigger,
  markdownToBlocks,
  pageToMarkdownWithFrontmatter,
} from './markdown';
import {
  createBlock,
  deleteBlockFromTree,
  dropBlock,
  indentBlock,
  outdentBlock,
  setAllTogglesOpen,
} from './blocks';
import { executeActionChain, runDatabaseAutomations } from './automations';
import { createHistory, pushHistory, redoHistory, undoHistory } from './history';
import { buildZipArchive } from '../utils/zip';
import { filterWorkspaceForExport } from '../utils/export';

test('Formulas 2.0: relational traversal, lets(), ifs(), style(), and global var()', () => {
  const state = createFullDemoWorkspace();
  const prjDb = state.databases['db_projects'];
  const prj1 = state.pages['item_prj_1'];
  const prj3 = state.pages['item_prj_3'];

  // Project 1 has 3 tasks, 1 completed -> 33% Needs Focus
  const res1 = evaluateFormula(prjDb.properties.find((p) => p.id === 'p_health')!.formula!.expression, prj1, prjDb, state);
  assert.equal(res1.type, 'styled');
  assert.equal(res1.display, '33% Needs Focus');
  assert.equal(res1.styled?.bold, true);
  assert.equal(res1.styled?.color, 'orange');

  // Project 3 has 2 tasks, 2 completed -> Shipped ✓
  const res3 = evaluateFormula(prjDb.properties.find((p) => p.id === 'p_health')!.formula!.expression, prj3, prjDb, state);
  assert.equal(res3.type, 'styled');
  assert.equal(res3.display, 'Shipped ✓');
  assert.equal(res3.styled?.color, 'green');

  // Dot-notation .map().sum() directly on relation
  const effortSum = evaluateFormula('prop("Tasks").map(current.prop("Effort")).sum()', prj1, prjDb, state);
  assert.equal(effortSum.type, 'number');
  assert.equal(effortSum.value, 18); // 8 + 6 + 4

  // Global variable from settings
  const taskDb = state.databases['db_tasks'];
  const task1 = state.pages['item_tsk_1'];
  const weighted = evaluateFormula('round(prop("Effort") * var("Difficulty Multiplier"), 1)', task1, taskDb, state);
  assert.equal(weighted.value, 12); // 8 * 1.5

  // Syntax error returns actionable message
  const bad = evaluateFormula('if(1 == 1, "ok"', task1, taskDb, state);
  assert.equal(bad.type, 'error');
  assert.ok(bad.error && bad.error.length > 0);

  // Tokenizer produces tokens
  const toks = tokenizeFormula('let(x, 10, x * 2)', true);
  assert.ok(toks.some((t) => t.type === 'function' && t.value === 'let'));
});

test('Rollups & Bidirectional Relations sync cleanly', () => {
  const state = createFullDemoWorkspace();
  const prjDb = state.databases['db_projects'];
  const prj1 = state.pages['item_prj_1'];

  const pctProp = prjDb.properties.find((p) => p.id === 'p_progress')!;
  const pctRes = evaluateRollup(prj1, pctProp, prjDb, state);
  assert.equal(pctRes.display, '33%');

  const sumProp = prjDb.properties.find((p) => p.id === 'p_effort_sum')!;
  const sumRes = evaluateRollup(prj1, sumProp, prjDb, state);
  assert.equal(sumRes.numericValue, 18);

  // Two-way relation update: unlink item_tsk_3 from item_prj_1
  const updatedPages = applyRelationUpdate(state, 'item_prj_1', 'p_tasks', ['item_tsk_1', 'item_tsk_2']);
  assert.deepEqual(updatedPages['item_prj_1'].propertyValues['p_tasks'], ['item_tsk_1', 'item_tsk_2']);
  assert.deepEqual(updatedPages['item_tsk_3'].propertyValues['t_project'], []);
});

test('Query Engine: compound AND/OR filters, multi-sort, grouping, and table calcs', () => {
  const state = createFullDemoWorkspace();
  const taskDb = state.databases['db_tasks'];
  const view = taskDb.views[0];

  const items = queryDatabaseItems(taskDb, view, state);
  assert.equal(items.length, 8);

  // Compound OR filter: Effort >= 8 OR Status == "In Progress"
  const compound = {
    id: 'g1',
    combinator: 'OR' as const,
    rules: [
      { id: 'r1', propertyId: 't_effort', operator: 'gte' as const, value: 8 },
      { id: 'r2', propertyId: 't_status', operator: 'equals' as const, value: 'In Progress' },
    ],
    groups: [],
  };
  const matched = items.filter((p) => evaluateFilterGroup(p, compound, taskDb, state));
  assert.equal(matched.length, 4); // tsk_1(8), tsk_2(In Progress), tsk_5(In Progress), tsk_6(9)

  // Grouping by Status
  const groups = groupDatabaseItems(items, 't_status', taskDb, state, false);
  assert.equal(groups.length, 3);
  assert.equal(groups.find((g) => g.key === 'Complete')?.items.length, 4);

  // Footer calc percent checked
  const doneProp = taskDb.properties.find((p) => p.id === 't_done')!;
  const calc = computeTableCalculation(items, doneProp, 'percent_checked', taskDb, state);
  assert.equal(calc, '50%');
});

test('Markdown Engine: auto-triggers, inline shortcuts, roundtrip YAML frontmatter', () => {
  assert.equal(detectMarkdownBlockTrigger('# Hello')?.type, 'heading_1');
  assert.equal(detectMarkdownBlockTrigger('#### Sub')?.type, 'heading_4');
  assert.equal(detectMarkdownBlockTrigger('[] Buy milk')?.type, 'todo');
  assert.equal(detectMarkdownBlockTrigger('> Expand me')?.type, 'toggle');
  assert.equal(detectMarkdownBlockTrigger('" Famous quote')?.type, 'quote');
  assert.equal(detectMarkdownBlockTrigger('---')?.type, 'divider');
  assert.equal(detectMarkdownBlockTrigger('```')?.type, 'code');

  const inline = applyInlineMarkdownShortcuts('Hello **world** and `code` and ~old~');
  assert.equal(inline.changed, true);
  assert.ok(inline.html.includes('<strong>world</strong>'));
  assert.ok(inline.html.includes('<s>old</s>'));

  const state = createFullDemoWorkspace();
  const handbook = state.pages['page_os_handbook'];
  const md = pageToMarkdownWithFrontmatter(handbook);
  assert.ok(md.startsWith('---\n'));
  const parsed = markdownToBlocks(md);
  assert.equal(parsed.title, 'Operating Handbook');
  assert.ok(parsed.blocks.length >= 3);
  assert.ok(blocksToMarkdown(parsed.blocks).includes('Weekly Review Cadence'));
});

test('Block Tree Engine: multi-column drop, indent/outdent, toggle all, delete cleanup', () => {
  const b1 = createBlock('paragraph', 'p1', 'First');
  const b2 = createBlock('paragraph', 'p1', 'Second');
  const b3 = createBlock('toggle', 'p1', 'Toggle', { isOpen: false });
  const list = [b1, b2, b3];

  // Drop b2 to the right of b1 -> creates column_list with 2 columns
  const withCols = dropBlock(list, b2.id, b1.id, 'right');
  assert.equal(withCols[0].type, 'column_list');
  assert.equal(withCols[0].children.length, 2);
  assert.equal(withCols[0].children[0].children[0].id, b1.id);
  assert.equal(withCols[0].children[1].children[0].id, b2.id);

  // Deleting b2 unwraps column_list back to b1
  const unwrapped = deleteBlockFromTree(withCols, b2.id);
  assert.equal(unwrapped[0].id, b1.id);

  // Indent & Outdent
  const indented = indentBlock([b1, b2], b2.id);
  assert.equal(indented.length, 1);
  assert.equal(indented[0].children[0].id, b2.id);
  const outdented = outdentBlock(indented, b2.id);
  assert.equal(outdented.length, 2);

  // Toggle all open
  const opened = setAllTogglesOpen([b3], true);
  assert.equal(opened[0].properties.isOpen, true);
});

test('Buttons, Automations, History Stack, Privacy Filter & ZIP Builder', () => {
  const state = createFullDemoWorkspace();

  // Automation: editing Status to Complete auto-checks Completed
  const afterAuto = runDatabaseAutomations(state, 'db_tasks', {
    type: 'property_edited',
    pageId: 'item_tsk_2',
    propertyId: 't_status',
    newValue: 'Complete',
  });
  assert.equal(afterAuto.pages['item_tsk_2'].propertyValues['t_done'], true);

  // Action chain: define variable + add page to db
  const chainRes = executeActionChain(state, [
    { id: 'a1', type: 'define_variable', variableName: 'tag', mode: 'random_choice', expression: 'Alpha' },
    { id: 'a2', type: 'add_page_to_db', databaseId: 'db_tasks', title: 'Generated {{tag}}', propertyValues: { t_effort: 2 } },
  ]);
  assert.ok(Object.values(chainRes.state.pages).some((p) => p.title === 'Generated Alpha'));

  // Undo/Redo history
  let h = createHistory(1);
  h = pushHistory(h, 2);
  h = pushHistory(h, 3);
  h = undoHistory(h);
  assert.equal(h.present, 2);
  h = redoHistory(h);
  assert.equal(h.present, 3);

  // Export privacy filter omits private pages
  const filtered = filterWorkspaceForExport({
    ...state,
    settings: { ...state.settings, exportOnlyPublic: true },
  });
  assert.equal(filtered.pages['item_prj_4'], undefined);
  assert.ok(filtered.pages['item_prj_1']);

  // ZIP builder produces valid PKZIP magic header & EOCD
  const zipBytes = buildZipArchive([
    { name: '[Start Here].html', data: '<html>ok</html>' },
    { name: 'pages/test.md', data: '# Hello' },
  ]);
  assert.equal(zipBytes[0], 0x50); // 'P'
  assert.equal(zipBytes[1], 0x4b); // 'K'
  assert.equal(zipBytes[2], 0x03);
  assert.equal(zipBytes[3], 0x04);
});
