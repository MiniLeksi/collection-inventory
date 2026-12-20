// Which key does what in the Library (package P6, spec M1, M4 and M5).
import { describe, expect, it } from 'vitest';
import { bookCommand, historyCommand, typing, woodCommand, type Press } from './roomKeys';

const press = (key: string, mods: Partial<Press> = {}): Press => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...mods });

describe('the Library keys', () => {
  it('M5: Ctrl Z undoes; Ctrl Y and Ctrl Shift Z redo; Cmd as Ctrl on a Mac; nothing with Alt or without Ctrl', () => {
    expect(historyCommand(press('z', { ctrlKey: true }))).toBe('undo');
    expect(historyCommand(press('Z', { ctrlKey: true, shiftKey: true }))).toBe('redo');
    expect(historyCommand(press('y', { ctrlKey: true }))).toBe('redo');
    expect(historyCommand(press('z', { metaKey: true }))).toBe('undo');
    expect(historyCommand(press('z', { ctrlKey: true, altKey: true }))).toBeNull();
    expect(historyCommand(press('z'))).toBeNull();
    expect(historyCommand(press('x', { ctrlKey: true }))).toBeNull();
  });

  it('M1, M4: the arrows move, Delete and Backspace put in the box; not with Ctrl, Alt or Cmd, and nothing else', () => {
    expect(bookCommand(press('ArrowRight'))).toEqual({ kind: 'step', d: 1 });
    expect(bookCommand(press('ArrowLeft', { shiftKey: true }))).toEqual({ kind: 'step', d: -1 });
    expect(bookCommand(press('Delete'))).toEqual({ kind: 'box' });
    expect(bookCommand(press('Backspace'))).toEqual({ kind: 'box' });
    for (const mods of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }]) expect(bookCommand(press('ArrowRight', mods))).toBeNull();
    for (const key of ['ArrowUp', 'ArrowDown', 'Enter', ' ', 'a']) expect(bookCommand(press(key))).toBeNull();
  });

  it('K1: L opens the book’s panel, also with Shift; not with Ctrl, Alt or Cmd', () => {
    expect(bookCommand(press('l'))).toEqual({ kind: 'look' });
    expect(bookCommand(press('L', { shiftKey: true }))).toEqual({ kind: 'look' });
    for (const mods of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }]) expect(bookCommand(press('l', mods))).toBeNull();
  });

  it('W7: on a bookcase or wall shelf the arrows move 6 units, with Shift 1; Delete and Backspace take it away', () => {
    expect(woodCommand(press('ArrowRight'))).toEqual({ kind: 'step', dx: 6, dy: 0 });
    expect(woodCommand(press('ArrowLeft', { shiftKey: true }))).toEqual({ kind: 'step', dx: -1, dy: 0 });
    expect(woodCommand(press('ArrowUp'))).toEqual({ kind: 'step', dx: 0, dy: -6 });
    expect(woodCommand(press('ArrowDown', { shiftKey: true }))).toEqual({ kind: 'step', dx: 0, dy: 1 });
    expect(woodCommand(press('Delete'))).toEqual({ kind: 'away' });
    expect(woodCommand(press('Backspace'))).toEqual({ kind: 'away' });
    for (const mods of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }]) expect(woodCommand(press('ArrowRight', mods))).toBeNull();
    for (const key of ['Enter', ' ', 'a', 'Escape']) expect(woodCommand(press(key))).toBeNull();
  });

  it('knows when the owner is typing: text fields and areas, but not a checkbox or a button', () => {
    const el = (html: string) => {
      const box = document.createElement('div');
      box.innerHTML = html;
      return box.firstElementChild;
    };
    expect(typing(el('<input type="text">'))).toBe(true);
    expect(typing(el('<input>'))).toBe(true);
    expect(typing(el('<textarea></textarea>'))).toBe(true);
    expect(typing(el('<select></select>'))).toBe(true);
    expect(typing(el('<input type="checkbox">'))).toBe(false);
    expect(typing(el('<button></button>'))).toBe(false);
    expect(typing(null)).toBe(false);
    expect(typing(window)).toBe(false);
  });
});
