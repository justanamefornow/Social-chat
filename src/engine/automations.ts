import {
  AutomationAction,
  Block,
  Database,
  DatabaseAutomation,
  Page,
  WorkspaceState,
} from '../types/workspace';
import { cloneDeep, uid } from '../utils/id';
import { evaluateFormula } from './formulas';

export interface ActionExecutionResult {
  state: WorkspaceState;
  navigateToPageId?: string;
  openUrl?: string;
  confirmationNeeded?: {
    message: string;
    remainingActions: AutomationAction[];
  };
  logs: string[];
}

function resolveTemplateValue(
  raw: any,
  vars: Record<string, any>
): any {
  if (typeof raw !== 'string') return raw;
  return raw.replace(/\{\{([^}]+)\}\}/g, (_, key) => {
    const k = String(key).trim();
    return k in vars ? String(vars[k]) : `{{${k}}}`;
  });
}

function createNewDatabaseItem(
  state: WorkspaceState,
  db: Database,
  title: string,
  propertyValues: Record<string, any>
): { nextState: WorkspaceState; newPage: Page } {
  const now = new Date().toISOString();
  const uniqueNumber = db.nextUniqueNumber || 1;
  const pageId = uid('pg');

  const newPage: Page = {
    id: pageId,
    title: title || 'Untitled',
    icon: db.icon || '📄',
    cover: '',
    coverPosition: 50,
    parentId: db.id,
    databaseId: db.id,
    isFavorite: false,
    isTrashed: false,
    isPublic: true,
    style: { font: 'sans', smallText: false, fullWidth: false, locked: false },
    blocks: [
      {
        id: uid('blk'),
        type: 'paragraph',
        parentId: pageId,
        content: '',
        properties: {},
        children: [],
      },
    ],
    propertyValues: { ...propertyValues },
    uniqueNumber,
    createdAt: now,
    updatedAt: now,
  };

  return {
    newPage,
    nextState: {
      ...state,
      pages: { ...state.pages, [pageId]: newPage },
      databases: {
        ...state.databases,
        [db.id]: {
          ...db,
          nextUniqueNumber: uniqueNumber + 1,
        },
      },
    },
  };
}

function insertBlocksIntoPage(page: Page, blocksToInsert: Block[], afterBlockId?: string): Page {
  const cloned = blocksToInsert.map((b) => ({
    ...cloneDeep(b),
    id: uid('blk'),
    parentId: page.id,
  }));

  if (!afterBlockId) {
    return {
      ...page,
      blocks: [...page.blocks, ...cloned],
      updatedAt: new Date().toISOString(),
    };
  }

  const idx = page.blocks.findIndex((b) => b.id === afterBlockId);
  if (idx === -1) {
    return {
      ...page,
      blocks: [...page.blocks, ...cloned],
      updatedAt: new Date().toISOString(),
    };
  }

  const nextBlocks = [...page.blocks];
  nextBlocks.splice(idx + 1, 0, ...cloned);
  return {
    ...page,
    blocks: nextBlocks,
    updatedAt: new Date().toISOString(),
  };
}

export function executeActionChain(
  initialState: WorkspaceState,
  actions: AutomationAction[],
  context: {
    pageId?: string;
    databaseId?: string;
    afterBlockId?: string;
    skipConfirmations?: boolean;
  } = {}
): ActionExecutionResult {
  let state = initialState;
  const vars: Record<string, any> = {
    today: new Date().toISOString().slice(0, 10),
    now: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
  const logs: string[] = [];
  let navigateToPageId: string | undefined;
  let openUrl: string | undefined;

  for (let i = 0; i < actions.length; i++) {
    const action = actions[i];

    if (action.type === 'show_confirmation' && !context.skipConfirmations) {
      return {
        state,
        navigateToPageId,
        openUrl,
        confirmationNeeded: {
          message: resolveTemplateValue(action.message, vars),
          remainingActions: actions.slice(i + 1),
        },
        logs,
      };
    }

    switch (action.type) {
      case 'define_variable': {
        if (action.mode === 'random_choice') {
          const choices = action.expression
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
          vars[action.variableName] =
            choices.length > 0 ? choices[Math.floor(Math.random() * choices.length)] : '';
          logs.push(`Variable ${action.variableName} = "${vars[action.variableName]}"`);
        } else {
          const page = context.pageId ? state.pages[context.pageId] : undefined;
          const dbId = context.databaseId || page?.databaseId;
          const db = dbId ? state.databases[dbId] : Object.values(state.databases)[0];
          if (page && db) {
            const res = evaluateFormula(action.expression, page, db, state);
            vars[action.variableName] = res.error ? action.expression : res.value;
          } else {
            vars[action.variableName] = action.expression;
          }
          logs.push(`Variable ${action.variableName} = "${vars[action.variableName]}"`);
        }
        break;
      }

      case 'insert_blocks': {
        const targetPageId = context.pageId || state.activePageId;
        const targetPage = state.pages[targetPageId];
        if (targetPage && action.blocks.length > 0) {
          const resolvedBlocks = action.blocks.map((b) => ({
            ...cloneDeep(b),
            content: resolveTemplateValue(b.content, vars),
          }));
          state = {
            ...state,
            pages: {
              ...state.pages,
              [targetPageId]: insertBlocksIntoPage(targetPage, resolvedBlocks, context.afterBlockId),
            },
          };
          logs.push(`Inserted ${resolvedBlocks.length} block(s) into "${targetPage.title}"`);
        }
        break;
      }

      case 'add_page_to_db': {
        const db = state.databases[action.databaseId];
        if (db) {
          const resolvedTitle = resolveTemplateValue(action.title, vars);
          const resolvedProps: Record<string, any> = {};
          for (const [k, v] of Object.entries(action.propertyValues || {})) {
            resolvedProps[k] = resolveTemplateValue(v, vars);
          }
          const created = createNewDatabaseItem(state, db, resolvedTitle, resolvedProps);
          state = created.nextState;
          vars.lastCreatedPageId = created.newPage.id;
          logs.push(`Added "${created.newPage.title}" to ${db.name}`);
        }
        break;
      }

      case 'edit_property': {
        const targetPageId = context.pageId;
        if (targetPageId && state.pages[targetPageId]) {
          const page = state.pages[targetPageId];
          const val = resolveTemplateValue(action.value, vars);
          state = {
            ...state,
            pages: {
              ...state.pages,
              [targetPageId]: {
                ...page,
                propertyValues: {
                  ...page.propertyValues,
                  [action.propertyId]: val,
                },
                updatedAt: new Date().toISOString(),
              },
            },
          };
          logs.push(`Updated property on "${page.title}"`);
        }
        break;
      }

      case 'edit_pages_in_db': {
        const db = state.databases[action.databaseId];
        if (db) {
          const nextPages = { ...state.pages };
          let count = 0;
          for (const page of Object.values(state.pages)) {
            if (page.databaseId !== db.id || page.isTrashed) continue;
            if (action.filterPropertyId && action.filterValue !== undefined && action.filterValue !== '') {
              const currentVal = page.propertyValues[action.filterPropertyId];
              if (String(currentVal ?? '').toLowerCase() !== String(action.filterValue).toLowerCase()) {
                continue;
              }
            }
            const resolvedVal = resolveTemplateValue(action.newValue, vars);
            nextPages[page.id] = {
              ...page,
              propertyValues: {
                ...page.propertyValues,
                [action.targetPropertyId]: resolvedVal,
              },
              updatedAt: new Date().toISOString(),
            };
            count++;
          }
          state = { ...state, pages: nextPages };
          logs.push(`Updated ${count} item(s) in ${db.name}`);
        }
        break;
      }

      case 'open_page': {
        if (action.pageId && state.pages[action.pageId]) {
          navigateToPageId = action.pageId;
        } else if (action.pageId === '__last_created__' && vars.lastCreatedPageId) {
          navigateToPageId = vars.lastCreatedPageId;
        } else if (action.url) {
          openUrl = resolveTemplateValue(action.url, vars);
        }
        break;
      }
    }
  }

  return { state, navigateToPageId, openUrl, logs };
}

export function runDatabaseAutomations(
  state: WorkspaceState,
  databaseId: string,
  event:
    | { type: 'page_added'; pageId: string }
    | { type: 'property_edited'; pageId: string; propertyId: string; newValue: any }
): WorkspaceState {
  const db = state.databases[databaseId];
  if (!db || !db.automations || db.automations.length === 0) return state;

  let nextState = state;
  for (const auto of db.automations) {
    if (!auto.enabled) continue;
    let matches = false;

    if (event.type === 'page_added' && auto.trigger.type === 'page_added') {
      matches = true;
    } else if (
      event.type === 'property_edited' &&
      auto.trigger.type === 'property_edited' &&
      auto.trigger.propertyId === event.propertyId
    ) {
      if (!auto.trigger.matchValue) {
        matches = true;
      } else {
        matches =
          String(event.newValue ?? '').toLowerCase() ===
          String(auto.trigger.matchValue).toLowerCase();
      }
    }

    if (matches) {
      const res = executeActionChain(nextState, auto.actions, {
        pageId: event.pageId,
        databaseId,
        skipConfirmations: true,
      });
      nextState = res.state;
    }
  }

  return nextState;
}

export function evaluateRecurringAutomations(
  state: WorkspaceState,
  nowMs = Date.now()
): WorkspaceState {
  let nextState = state;

  for (const db of Object.values(state.databases)) {
    if (!db.automations?.length) continue;
    let dbChanged = false;
    const updatedAutomations: DatabaseAutomation[] = db.automations.map((auto) => {
      if (!auto.enabled || auto.trigger.type !== 'recurring') return auto;
      const lastMs = auto.trigger.lastRunAt ? Date.parse(auto.trigger.lastRunAt) : 0;
      const intervalMs = Math.max(1, auto.trigger.intervalMinutes) * 60 * 1000;
      if (nowMs - lastMs >= intervalMs) {
        const res = executeActionChain(nextState, auto.actions, {
          databaseId: db.id,
          skipConfirmations: true,
        });
        nextState = res.state;
        dbChanged = true;
        return {
          ...auto,
          trigger: {
            ...auto.trigger,
            lastRunAt: new Date(nowMs).toISOString(),
          },
        };
      }
      return auto;
    });

    if (dbChanged) {
      const latestDb = nextState.databases[db.id];
      nextState = {
        ...nextState,
        databases: {
          ...nextState.databases,
          [db.id]: {
            ...latestDb,
            automations: updatedAutomations,
          },
        },
      };
    }
  }

  return nextState;
}
