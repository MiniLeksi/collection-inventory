// Dragging a decoration (spec DD7) with the real database. jsdom lays nothing out, so the wall is given a size here (one
// screen pixel per room unit), as in LibraryDrag.test.tsx; e2e/decorations-figures.spec.ts drags in a real browser.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionDb } from '../../data/db';
import { saveRooms } from '../../data/roomRepo';
import type { Item } from '../../domain/item';
import { DbContext } from '../../ui/DbContext';
import { placeId, type RoomPart } from '../parts';
import { HOLD_MS } from './gesture';
import { LibraryRoom } from './LibraryRoom';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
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

const book: Item = { id: 'b1', type: 'Manga', names: ['Berserk'], volume: 1, status: 'Owned', createdAt: '', updatedAt: '' };
const at = (id: string, x: number, pose = 'stand'): RoomPart => ({ id: placeId(id), kind: 'place', at: { room: 'lib', on: 'c1:s1', x, pose } });
const oak: RoomPart = { id: 'c1', kind: 'bookcase', room: 'lib', x: 0, name: 'Oak', width: 720 };
const raven: RoomPart = { id: 'deco-r', kind: 'decoration', shape: 'raven' };
const skull: RoomPart = { id: 'deco-s', kind: 'decoration', shape: 'skull' };

async function show(parts: RoomPart[]) {
  await saveRooms(db, [], [oak, ...parts]);
  render(
    <DbContext.Provider value={db}>
      <LibraryRoom items={[book]} onOpen={vi.fn()} onClose={vi.fn()} />
    </DbContext.Provider>,
  );
  return screen.findByRole('button', { name: /^Raven,/ });
}

/** A pointer event as the browser sends it (jsdom has no PointerEvent). */
function pointer(target: EventTarget, type: string, { x, y, touch = false }: { x: number; y: number; touch?: boolean }) {
  const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, buttons: type === 'pointerup' ? 0 : 1 });
  Object.assign(e, { pointerId: 1, pointerType: touch ? 'touch' : 'mouse' });
  act(() => void target.dispatchEvent(e));
}
const px = (v: string) => parseFloat(v);
const middle = (b: HTMLElement) => ({ x: px(b.style.left) + px(b.style.width) / 2, y: px(b.style.top) + px(b.style.height) / 2 });
const carried = () => document.querySelector('.drag__carried');
const placeOf = async (id: string) => (await db.roomParts.get(placeId(id)))?.at as { on: string; x: number } | undefined;
const status = () => within(document.querySelector<HTMLElement>('.library')!).getByRole('status');
const ravenNow = () => screen.getByRole('button', { name: /^Raven,/ });

describe('DD7 dragging a decoration', () => {
  it('follows the pointer with its own drawing and an outline, lands on the shelf below, is saved, and Undo puts it back', async () => {
    const b = await show([raven, at('deco-r', 100)]);
    const { x, y } = middle(b);
    const label = b.getAttribute('aria-label');
    pointer(b, 'pointerdown', { x, y });
    pointer(b, 'pointermove', { x: x + 60, y: y + 200 });
    expect(carried()!.querySelector('svg.deco__art')).not.toBeNull();
    expect(document.querySelector('.drag__outline')).not.toBeNull();
    expect(b).toHaveClass('deco--held');
    pointer(window, 'pointerup', { x: x + 60, y: y + 200 });
    await waitFor(async () => expect((await placeOf('deco-r'))!.on).toBe('c1:s2'));
    await waitFor(() => expect(status()).toHaveTextContent('Moved.'));
    expect(ravenNow().getAttribute('aria-label')).not.toBe(label);
    expect((await placeOf('deco-r'))!.x).toBeCloseTo(160, 0);
    expect(carried()).toBeNull();
    pointer(screen.getByRole('button', { name: 'Undo' }), 'pointerdown', { x: 0, y: 0 }); // a press of its own, not the click that ends the drop
    pointer(window, 'pointerup', { x: 0, y: 0 });
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(async () => expect(await placeOf('deco-r')).toMatchObject({ on: 'c1:s1', x: 100 }));
  });

  it('goes onto what lies flat, and what stands on it comes along', async () => {
    const b = await show([raven, skull, at('b1', 400, 'flat'), at('deco-r', 100), at('deco-s', 250)]);
    const s = screen.getByRole('button', { name: /^Skull,/ });
    const lying = await screen.findByRole('button', { name: /^Berserk 1,/ });
    const [from, to] = [middle(s), middle(lying)];
    pointer(s, 'pointerdown', from);
    pointer(s, 'pointermove', { x: to.x, y: to.y - 40 });
    pointer(window, 'pointerup', { x: to.x, y: to.y - 40 });
    await waitFor(async () => expect((await placeOf('deco-s'))!.on).toBe('b1'));
    // The book is carried now: the skull on it is drawn with it.
    const book = middle(await screen.findByRole('button', { name: /^Berserk 1,/ }));
    pointer(screen.getByRole('button', { name: /^Berserk 1,/ }), 'pointerdown', book);
    pointer(window, 'pointermove', { x: book.x, y: book.y + 220 });
    expect(carried()!.querySelectorAll('.drag__book')).toHaveLength(2);
    expect(carried()!.querySelector('svg.deco__art')).not.toBeNull();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(carried()).toBeNull();
    expect(b).toBeInTheDocument();
  });

  it('let go outside the room it goes back and the room says so; nothing is saved', async () => {
    const b = await show([raven, at('deco-r', 100)]);
    const { x, y } = middle(b);
    const changes = await db.changes.count();
    pointer(b, 'pointerdown', { x, y });
    pointer(b, 'pointermove', { x: 500, y: 980 });
    expect(document.querySelector('.dragghost svg.deco__art')).not.toBeNull(); // still in the hand
    pointer(window, 'pointerup', { x: 500, y: 980 });
    await waitFor(() => expect(status()).toHaveTextContent('Nothing moved.'));
    expect(await placeOf('deco-r')).toMatchObject({ on: 'c1:s1', x: 100 });
    expect(await db.changes.count()).toBe(changes);
  });

  it('a press without moving still chooses it, and a drag does not open Decorate', async () => {
    const b = await show([raven, at('deco-r', 100)]);
    const { x, y } = middle(b);
    pointer(b, 'pointerdown', { x, y });
    pointer(b, 'pointermove', { x: x + 40, y });
    pointer(b, 'pointerup', { x: x + 40, y });
    fireEvent.click(b); // the browser's click after a drop
    await waitFor(() => expect(status()).toHaveTextContent('Moved.'));
    expect(screen.queryByRole('complementary', { name: 'Decorate' })).toBeNull();
    pointer(ravenNow(), 'pointerdown', middle(ravenNow()));
    pointer(ravenNow(), 'pointerup', middle(ravenNow()));
    fireEvent.click(ravenNow());
    expect(await screen.findByRole('complementary', { name: 'Decorate' })).toBeInTheDocument();
    expect(ravenNow()).toHaveAttribute('aria-pressed', 'true');
  });

  it('with Decorate open for another one, the one dragged is the one chosen', async () => {
    await show([raven, skull, at('deco-r', 100), at('deco-s', 300)]);
    fireEvent.click(screen.getByRole('button', { name: /^Skull,/ }));
    const b = ravenNow();
    const { x, y } = middle(b);
    pointer(b, 'pointerdown', { x, y });
    pointer(b, 'pointermove', { x: x + 40, y });
    pointer(window, 'pointerup', { x: x + 40, y });
    await waitFor(() => expect(within(screen.getByRole('complementary', { name: 'Decorate' })).getByRole('heading', { name: 'Raven' })).toBeInTheDocument());
  });

  it('a finger that rests on it picks it up; one that moves at once walks the wall', async () => {
    const b = await show([raven, at('deco-r', 100)]);
    const { x, y } = middle(b);
    pointer(b, 'pointerdown', { x, y, touch: true });
    pointer(b, 'pointermove', { x: x - 30, y, touch: true });
    await act(() => new Promise((r) => setTimeout(r, HOLD_MS + 20)));
    expect(carried()).toBeNull();
    pointer(window, 'pointerup', { x: x - 30, y, touch: true });
    pointer(b, 'pointerdown', { x, y, touch: true });
    await act(() => new Promise((r) => setTimeout(r, HOLD_MS + 20)));
    expect(carried()).not.toBeNull();
    pointer(window, 'pointerup', { x, y, touch: true });
  });

  it('while several are being chosen, a press on a decoration does not choose it with them', async () => {
    const b = await show([raven, at('b1', 400), at('deco-r', 100)]);
    fireEvent.click(await screen.findByRole('button', { name: /^Berserk 1,/ }), { ctrlKey: true });
    fireEvent.click(b, { ctrlKey: true });
    expect(screen.getByRole('button', { name: '1 chosen' })).toBeInTheDocument();
  });
});
