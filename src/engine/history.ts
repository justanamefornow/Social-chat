export interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
  maxDepth: number;
}

export function createHistory<T>(initial: T, maxDepth = 80): HistoryState<T> {
  return {
    past: [],
    present: initial,
    future: [],
    maxDepth,
  };
}

export function pushHistory<T>(history: HistoryState<T>, next: T): HistoryState<T> {
  if (next === history.present) return history;
  const past = [...history.past, history.present];
  if (past.length > history.maxDepth) {
    past.splice(0, past.length - history.maxDepth);
  }
  return {
    past,
    present: next,
    future: [],
    maxDepth: history.maxDepth,
  };
}

export function replacePresent<T>(history: HistoryState<T>, next: T): HistoryState<T> {
  return {
    ...history,
    present: next,
  };
}

export function undoHistory<T>(history: HistoryState<T>): HistoryState<T> {
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1];
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future].slice(0, history.maxDepth),
    maxDepth: history.maxDepth,
  };
}

export function redoHistory<T>(history: HistoryState<T>): HistoryState<T> {
  if (history.future.length === 0) return history;
  const next = history.future[0];
  return {
    past: [...history.past, history.present].slice(-history.maxDepth),
    present: next,
    future: history.future.slice(1),
    maxDepth: history.maxDepth,
  };
}

export function canUndo<T>(history: HistoryState<T>): boolean {
  return history.past.length > 0;
}

export function canRedo<T>(history: HistoryState<T>): boolean {
  return history.future.length > 0;
}
