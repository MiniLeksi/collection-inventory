// Dragging in the Library (spec M9, M11 and M12, package P6 stage 2) with the real database. jsdom lays nothing out,
// so the wall is given a size here (one screen pixel per room unit); the browser tests (e2e/p6-dragging.spec.ts) drag
// in a real browser. These try what a browser test cannot make happen on cue: a sync arriving mid-drag, a second finger.
import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionDb } from '../../data/db';
import type { Item } from '../../domain/item';
import { DbContext } from '../../ui/DbContext';
import { HOLD_MS } from './gesture';
import { LibraryRoom } from './LibraryRoom';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
  // The wall 1,000 pixels wide at its own size: a pixel on the screen is a unit of the room.
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.classList.contains('room__wall') ? 1000 : 0;
  });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return { left: 0, top: 0, right: 1000, bottom: 900, width: this.classList.contains('room__wall') ? 1000 : 0, height: 900, x: 0, y: 0, toJSON: () => ({}) };
  });
});
afterEach(async () => {
  vi.restoreAllMocks();
  await db.delete();
});

const item = (id: string, volume: number): Item => ({ id, type: 'Manga', names: ['Berserk'], volume, status: 'Owned', createdAt: '', updatedAt: '' });
const three = [item('b1', 1), item('b2', 2), item('b3', 3)];
const room = (items: Item[]) => (
  <DbContext.Provider value={db}>
    <LibraryRoom items={items} onOpen={vi.fn()} onClose={vi.fn()} />
  </DbContext.Provider>
);

/** A pointer event as the browser sends it (jsdom has no PointerEvent). */
function pointer(target: EventTarget, type: string, { x, y, id = 1, touch = false }: { x: number; y: number; id?: number; touch?: boolean }) {
  const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, buttons: type === 'pointerup' ? 0 : 1 });
  Object.assign(e, { pointerId: id, pointerType: touch ? 'touch' : 'mouse' });
  act(() => void target.dispatchEvent(e));
}

/** Where a book is on the screen: the middle of its button. */
async function middleOf(n: number) {
  const b = await screen.findByRole('button', { name: new RegExp(`^Berserk ${n},`) });
  return { b, x: parseFloat(b.style.left) + parseFloat(b.style.width) / 2, y: parseFloat(b.style.top) + parseFloat(b.style.height) / 2 };
}

const carried = () => document.querySelector('.drag__carried');

describe('M12 a drag that is stopped', () => {
  it('a sync (or any change of the room) arriving while a book is carried puts it back; letting go then saves nothing', async () => {
    const view = render(room(three));
    const { b, x, y } = await middleOf(2);
    pointer(b, 'pointerdown', { x, y });
    pointer(b, 'pointermove', { x: x + 40, y: y + 120 });
    expect(carried()).not.toBeNull();
    view.rerender(room([...three, item('b4', 4)])); // new books came in by sync
    await waitFor(() => expect(carried()).toBeNull());
    expect(screen.getByRole('status')).toHaveTextContent('Nothing moved.');
    pointer(window, 'pointerup', { x: x + 40, y: y + 120 });
    await new Promise((r) => setTimeout(r, 50));
    expect(await db.changes.count()).toBe(0);
  });

  it('a second finger puts the book back', async () => {
    render(room(three));
    const { b, x, y } = await middleOf(2);
    pointer(b, 'pointerdown', { x, y, touch: true });
    await act(() => new Promise((r) => setTimeout(r, HOLD_MS + 20)));
    expect(carried()).not.toBeNull();
    pointer(b, 'pointerdown', { x: x + 100, y, id: 2, touch: true });
    expect(carried()).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('Nothing moved.');
    pointer(window, 'pointerup', { x, y });
    expect(await db.changes.count()).toBe(0);
  });
});

describe('M11 a finger', () => {
  it('moving before it has rested walks the wall: the book is not picked up', async () => {
    render(room(three));
    const { b, x, y } = await middleOf(2);
    pointer(b, 'pointerdown', { x, y, touch: true });
    pointer(b, 'pointermove', { x: x - 30, y, touch: true });
    await act(() => new Promise((r) => setTimeout(r, HOLD_MS + 20)));
    expect(carried()).toBeNull();
    pointer(window, 'pointerup', { x: x - 30, y });
    expect(await db.changes.count()).toBe(0);
  });

  it('resting on a book picks it up; carried and let go, it lands and is saved', async () => {
    render(room(three));
    const { b, x, y } = await middleOf(3);
    const was = parseFloat(b.style.left);
    pointer(b, 'pointerdown', { x, y, touch: true });
    await act(() => new Promise((r) => setTimeout(r, HOLD_MS + 20)));
    expect(carried()).not.toBeNull();
    pointer(window, 'pointermove', { x: x + 60, y, touch: true });
    expect(document.querySelector('.drag__outline')).not.toBeNull();
    pointer(window, 'pointerup', { x: x + 60, y, touch: true });
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Moved.'));
    expect(parseFloat(screen.getByRole('button', { name: /^Berserk 3,/ }).style.left)).toBeCloseTo(was + 60, 0);
  });
});
