// Undo and redo for the rooms (package P4c, decision 127). The room rules never change a room in place: each action
// gives a new value. So undo is a list of earlier values, and redo the values undone. The buttons and keys are P6;
// keeping the history across a reload is P6 too (the plan's section 4: the last 100 states saved with the room).

/** How many steps back undo can go (the plan's section 4). */
export const HISTORY_LIMIT = 100;

/** The earlier values (oldest first), the value now, and the values undone (the next one to redo first). */
export interface History<T> {
  past: readonly T[];
  now: T;
  future: readonly T[];
}

/** A history with nothing to undo or redo. */
export const started = <T>(now: T): History<T> => ({ past: [], now, future: [] });

/** After a change: `next` is now, the value before it can be undone (the oldest beyond 100 is forgotten), redo is gone. */
export function recorded<T>(history: History<T>, next: T): History<T> {
  if (next === history.now) return history;
  return { past: [...history.past, history.now].slice(-HISTORY_LIMIT), now: next, future: [] };
}

/** One step back; the same history when there is nothing to undo. */
export function undone<T>(history: History<T>): History<T> {
  const { past, now, future } = history;
  if (!past.length) return history;
  return { past: past.slice(0, -1), now: past[past.length - 1]!, future: [now, ...future] };
}

/** One step forward again; the same history when there is nothing to redo. */
export function redone<T>(history: History<T>): History<T> {
  const { past, now, future } = history;
  if (!future.length) return history;
  return { past: [...past, now].slice(-HISTORY_LIMIT), now: future[0]!, future: future.slice(1) };
}
