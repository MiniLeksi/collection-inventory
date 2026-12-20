// Which key does what in the Library (package P6, docs/reference/keyboard-shortcuts.md, the prototype's keys.js).
// Pure: a key press in, a command out, so the keys can be tested without a screen.

/** The keys of a press that matter here. */
export interface Press {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

/** What a key does to the book that has the focus. */
export type BookCommand = { kind: 'step'; d: 1 | -1 } | { kind: 'box' } | { kind: 'look' };

/** Ctrl Z takes back; Ctrl Y and Ctrl Shift Z bring back. Cmd on a Mac. Null for any other key. */
export function historyCommand(e: Press): 'undo' | 'redo' | null {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return null;
  const key = e.key.toLowerCase();
  if (key === 'z') return e.shiftKey ? 'redo' : 'undo';
  return key === 'y' ? 'redo' : null;
}

/** ← and → move the book a small step; Delete and Backspace put it in the box; L changes its look. Null for any other key, or with Ctrl, Alt or Cmd. */
export function bookCommand(e: Press): BookCommand | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') return { kind: 'step', d: e.key === 'ArrowRight' ? 1 : -1 };
  if (e.key.toLowerCase() === 'l') return { kind: 'look' };
  return e.key === 'Delete' || e.key === 'Backspace' ? { kind: 'box' } : null;
}

/** What a key does to the bookcase plate or wall shelf that has the focus (package P7a, spec W7). */
export type WoodCommand = { kind: 'step'; dx: number; dy: number } | { kind: 'away' };

/** How far an arrow moves a bookcase or wall shelf; with Shift, a tiny step (the prototype's keys.js). */
export const WOOD_KEY_STEP = 6;
const ARROWS: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** The arrows move it (Shift: 1 unit, else 6), Delete and Backspace take it away. Null otherwise, or with Ctrl, Alt or Cmd. */
export function woodCommand(e: Press): WoodCommand | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  const a = ARROWS[e.key];
  const k = e.shiftKey ? 1 : WOOD_KEY_STEP;
  if (a) return { kind: 'step', dx: a[0] * k, dy: a[1] * k };
  return e.key === 'Delete' || e.key === 'Backspace' ? { kind: 'away' } : null;
}

/** True while the owner types in a field: then the room's keys leave the press alone. */
export function typing(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') return true;
  return target.tagName === 'INPUT' && !/^(range|checkbox|color|radio|button)$/.test((target as HTMLInputElement).type);
}
