// W16: the glass doors on screen, used the way the owner does: closed until something inside is chosen, the box is
// opened or a thing is carried, and never in the way of a press.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionDb } from '../../data/db';
import { saveRooms } from '../../data/roomRepo';
import type { Item } from '../../domain/item';
import { DbContext } from '../../ui/DbContext';
import { placeId, type RoomPart } from '../parts';
import { libraryOf } from '../library';
import { DragStore, type DragShow } from './dragShow';
import { GlassDoors } from './GlassDoors';
import { LibraryRoom } from './LibraryRoom';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
});
afterEach(async () => {
  await db.delete();
});

const item = (id: string, volume: number): Item => ({ id, type: 'Manga', names: ['Berserk'], volume, status: 'Owned', createdAt: '', updatedAt: '' });
const at = (id: string, on: string): RoomPart => ({ id: placeId(id), kind: 'place', at: { room: 'lib', on, x: 40, pose: 'stand' } });
const PARTS: RoomPart[] = [
  { id: 'c1', kind: 'bookcase', room: 'lib', x: 0, name: 'Glass one', shape: 'glass' },
  { id: 'c2', kind: 'bookcase', room: 'lib', x: 2400, name: 'Glass two', shape: 'glass' },
  { id: 'c3', kind: 'bookcase', room: 'lib', x: 3400, name: 'Plain' },
  at('b1', 'c1:s1'),
  at('b2', 'c2:s1'),
  at('b3', 'c3:s1'),
];

async function show() {
  await saveRooms(db, [], PARTS);
  render(
    <DbContext.Provider value={db}>
      <LibraryRoom items={[item('b1', 1), item('b2', 2), item('b3', 3)]} onOpen={vi.fn()} onClose={vi.fn()} />
    </DbContext.Provider>,
  );
  await screen.findByRole('region', { name: 'The Library' });
}
/** The glass bookcases whose doors stand open. */
const open = () => [...document.querySelectorAll<HTMLElement>('[data-doors]')].filter((d) => d.classList.contains('doors--open')).map((d) => d.dataset.doors);
const book = (id: string) => document.querySelector<HTMLElement>(`.room [data-book="${id}"]`)!;

describe('W16 glass doors', () => {
  it('only glass bookcases have them, closed at first, and nothing about them is read out', async () => {
    await show();
    const doors = [...document.querySelectorAll<HTMLElement>('[data-doors]')];
    expect(doors.map((d) => d.dataset.doors)).toEqual(['c1', 'c2']);
    for (const d of doors) expect([d.getAttribute('aria-hidden'), d.querySelectorAll('.doors__pane').length]).toEqual(['true', 2]);
    expect(open()).toEqual([]);
  });

  it('open for the bookcase of the thing chosen, and only that one', async () => {
    await show();
    book('b1').focus();
    await waitFor(() => expect(open()).toEqual(['c1']));
    book('b2').focus();
    await waitFor(() => expect(open()).toEqual(['c2']));
    book('b3').focus();
    await waitFor(() => expect(open()).toEqual([]));
  });

  it('open while the bookcase, or a row of it, is chosen for the Carpentry', async () => {
    const user = userEvent.setup();
    await show();
    await user.click(screen.getByRole('button', { name: 'Glass two, bookcase. Change it' }));
    expect(open()).toEqual(['c2']);
    await user.click(screen.getByRole('button', { name: /^Second shelf/ }));
    expect(open()).toEqual(['c2']);
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(open()).toEqual([]);
  });

  it('all open while the unpacking box is, to see where things can go', async () => {
    const user = userEvent.setup();
    await show();
    const unpack = document.querySelector<HTMLElement>('[data-unpack]')!;
    await user.click(unpack);
    expect(open()).toEqual(['c1', 'c2']);
    await user.click(unpack);
    expect(open()).toEqual([]);
  });

  it('all open while something is carried, and closed again when it is let go', () => {
    const drag = new DragStore();
    render(<GlassDoors library={libraryOf([item('b1', 1)], PARTS)} viewTop={0} chosen={[]} wood={null} boxOpen={false} drag={drag} />);
    expect(open()).toEqual([]);
    act(() => drag.set({} as DragShow)); // what is carried does not matter
    expect(open()).toEqual(['c1', 'c2']);
    act(() => drag.set(null));
    expect(open()).toEqual([]);
  });

  it('open for a chosen decoration inside', () => {
    const candle: RoomPart[] = [{ id: 'd1', kind: 'decoration', shape: 'candle' }, at('d1', 'c2:s2')];
    render(<GlassDoors library={libraryOf([], [...PARTS, ...candle])} viewTop={0} chosen={[undefined, 'd1']} wood={null} boxOpen={false} drag={new DragStore()} />);
    expect(open()).toEqual(['c2']);
  });

  it('gone when the bookcase is made of something else', async () => {
    const user = userEvent.setup();
    await show();
    await user.click(screen.getByRole('button', { name: 'Glass two, bookcase. Change it' }));
    fireEvent.click(screen.getByRole('button', { name: 'Stone' }));
    await waitFor(() => expect([...document.querySelectorAll<HTMLElement>('[data-doors]')].map((d) => d.dataset.doors)).toEqual(['c1']));
  });
});
