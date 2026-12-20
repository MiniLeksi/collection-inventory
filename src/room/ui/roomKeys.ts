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
export type BookCommand = { kind: 'step'; d: 1 | -1 } | { kind: 'box' };

/** Ctrl Z takes back; Ctrl Y and Ctrl Shift Z bring back. Cmd on a Mac. Null for any other key. */
export function historyCommand(e: Press): 'undo' | 'redo' | null {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return null;
  const key = e.key.toLowerCase();
  if (key === 'z') return e.shiftKey ? 'redo' : 'undo';
  return key === 'y' ? 'redo' : null;
}

/** ← and → move the book a small step; Delete and Backspace put it in the box. Null for any other key, or with Ctrl, Alt or Cmd. */
export function bookCommand(e: Press): BookCommand | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') return { kind: 'step', d: e.key === 'ArrowRight' ? 1 : -1 };
  return e.key === 'Delete' || e.key === 'Backspace' ? { kind: 'box' } : null;
}

/** True while the owner types in a field: then the room's keys leave the press alone. */
export function typing(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') return true;
  return target.tagName === 'INPUT' && !/^(range|checkbox|color|radio|button)$/.test((target as HTMLInputElement).type);
}
