export interface HistoryEntry<T> {
  snapshot: T;
  label: string;
  timestamp: number;
  coalesceKey?: string;
}

export interface HistoryState<T> {
  past: HistoryEntry<T>[];
  future: HistoryEntry<T>[];
  maxDepth: number;
}

export function createHistoryState<T>(maxDepth = 80): HistoryState<T> {
  return {
    past: [],
    future: [],
    maxDepth: Math.max(5, maxDepth),
  };
}

/**
 * Records a previous snapshot before applying a state change.
 * Supports optional `coalesceKey` + time window so continuous drags/typing collapse into one undo step.
 */
export function pushHistorySnapshot<T>(
  state: HistoryState<T>,
  snapshot: T,
  label = 'Canvas Edit',
  options?: { coalesceKey?: string; coalesceWindowMs?: number; now?: number }
): HistoryState<T> {
  const now = options?.now ?? Date.now();
  const windowMs = options?.coalesceWindowMs ?? 450;
  const coalesceKey = options?.coalesceKey;
  const top = state.past[state.past.length - 1];

  if (
    coalesceKey &&
    top &&
    top.coalesceKey === coalesceKey &&
    now - top.timestamp <= windowMs
  ) {
    return {
      ...state,
      future: [],
    };
  }

  const nextPast = [
    ...state.past,
    { snapshot, label, timestamp: now, coalesceKey },
  ];
  if (nextPast.length > state.maxDepth) {
    nextPast.splice(0, nextPast.length - state.maxDepth);
  }

  return {
    ...state,
    past: nextPast,
    future: [],
  };
}

export function undoHistory<T>(
  state: HistoryState<T>,
  current: T
): { state: HistoryState<T>; snapshot: T | null; label: string | null } {
  if (state.past.length === 0) {
    return { state, snapshot: null, label: null };
  }
  const previous = state.past[state.past.length - 1];
  const nextPast = state.past.slice(0, -1);
  const nextFuture = [
    { snapshot: current, label: previous.label, timestamp: Date.now() },
    ...state.future,
  ].slice(0, state.maxDepth);

  return {
    state: { ...state, past: nextPast, future: nextFuture },
    snapshot: previous.snapshot,
    label: previous.label,
  };
}

export function redoHistory<T>(
  state: HistoryState<T>,
  current: T
): { state: HistoryState<T>; snapshot: T | null; label: string | null } {
  if (state.future.length === 0) {
    return { state, snapshot: null, label: null };
  }
  const next = state.future[0];
  const nextFuture = state.future.slice(1);
  const nextPast = [
    ...state.past,
    { snapshot: current, label: next.label, timestamp: Date.now() },
  ].slice(-state.maxDepth);

  return {
    state: { ...state, past: nextPast, future: nextFuture },
    snapshot: next.snapshot,
    label: next.label,
  };
}
