// The look of several chosen books changed at once on screen (spec K13 to K16), with the real database: the panel turns
// to all of them, each change goes to all and is one Undo, and they stay chosen. The rules are looksTogether.test.ts.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionDb } from '../../data/db';
import { saveRooms } from '../../data/roomRepo';
import type { Item } from '../../domain/item';
import { DbContext } from '../../ui/DbContext';
import { lookId, placeId, type RoomPart } from '../parts';
import { LibraryRoom } from './LibraryRoom';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
});
afterEach(async () => {
  await db.delete();
});

const item = (id: string, patch: Partial<Item> = {}): Item => ({ id, type: 'Manga', names: ['Berserk'], status: 'Owned', createdAt: '', updatedAt: '', ...patch });
const five = [1, 2, 3, 4, 5].map((n) => item(`b${n}`, { volume: n }));
const show = (items: Item[] = five) =>
  render(
    <DbContext.Provider value={db}>
      <LibraryRoom items={items} onOpen={vi.fn()} onClose={vi.fn()} />
    </DbContext.Provider>,
  );
const book = (n: number) => screen.findByRole('button', { name: new RegExp(`^Berserk ${n},`) });
const choose = async (...ns: number[]) => {
  for (const n of ns) {
    const b = await book(n);
    fireEvent.pointerDown(b, { ctrlKey: true });
    fireEvent.click(b, { ctrlKey: true });
  }
};
const picked = () => document.querySelectorAll('[data-book][aria-pressed="true"]').length;
const panel = () => document.querySelector<HTMLElement>('.wood')!;
const inPanel = () => within(panel());
const heading = (name: string) => inPanel().getByRole('heading', { name, level: 2 });
const slider = (name: RegExp) => inPanel().getByRole<HTMLInputElement>('slider', { name });
const width = async (n: number) => (await book(n)).style.width;
const looks = async () => Object.fromEntries((await db.roomParts.toArray()).filter((p) => p.kind === 'look').map((p) => [p.id, p]));
const chosenButton = (n: number) => screen.getByRole('button', { name: `${n} chosen` });

async function openForAll(n: number) {
  const user = userEvent.setup();
  await user.click(chosenButton(n));
  await user.click(screen.getByRole('button', { name: 'Change their look' }));
  return user;
}

describe('K13 the panel for all that are chosen', () => {
  it('Change their look is first in the list; the thickness goes to all of them, one Undo takes it back, and they stay chosen', async () => {
    show();
    await choose(1, 2, 4);
    const user = userEvent.setup();
    await user.click(chosenButton(3));
    const list = screen.getByRole('group', { name: '3 chosen' });
    expect(within(list).getAllByRole('button')[0]).toHaveTextContent('Change their look');
    await user.click(screen.getByRole('button', { name: 'Change their look' }));
    expect(heading('3 chosen')).toHaveFocus();
    expect(inPanel().getByText('What you change here changes all of them.')).toBeInTheDocument();
    const before = await width(3);
    fireEvent.change(slider(/Thickness/), { target: { value: '20' } });
    await waitFor(async () => expect([await width(1), await width(2), await width(4)]).toEqual(['20px', '20px', '20px']));
    expect(await width(3)).toBe(before);
    expect(screen.getByRole('status')).toHaveTextContent('All 3 are changed.');
    expect(picked()).toBe(3);
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(async () => expect([await width(1), await width(2), await width(4)]).toEqual([before, before, before]));
    expect(await db.changes.filter((c) => c.entity === undefined).count()).toBe(0); // K16: no item was written
  });

  it('as the owner found it: a panel open for one book turns to all of them once more are chosen, and back to one', async () => {
    show();
    const b5 = await book(5);
    b5.focus();
    await userEvent.setup().keyboard('l');
    expect(heading('Berserk 5')).toBeInTheDocument();
    await choose(5);
    expect(heading('Berserk 5')).toBeInTheDocument(); // one chosen is that book
    await choose(1, 2);
    expect(heading('3 chosen')).toBeInTheDocument();
    fireEvent.change(inPanel().getByLabelText('Book colour'), { target: { value: '#aa1122' } });
    await waitFor(async () => expect(Object.keys(await looks()).sort()).toEqual([lookId('b1'), lookId('b2'), lookId('b5')]));
    expect(new Set(Object.values(await looks()).map((p) => p.colour))).toEqual(new Set(['#aa1122']));
    await choose(1, 5); // these two are let go again
    expect(heading('Berserk 2')).toBeInTheDocument();
  });

  it('what is about one book is not there; sizes that differ are said', async () => {
    await saveRooms(db, [], [
      { id: 'c1', kind: 'bookcase', room: 'lib', x: 0, name: 'Oak' },
      ...[1, 2].map((n): RoomPart => ({ id: placeId(`b${n}`), kind: 'place', at: { room: 'lib', on: 'c1:s1', x: n * 40, pose: 'stand' } })),
      { id: lookId('b1'), kind: 'look', w: 20 },
    ]);
    show(five.slice(0, 2));
    await choose(1, 2);
    await openForAll(2);
    expect(slider(/Thickness/).closest('label')).toHaveTextContent('Not all the same');
    expect(slider(/Height/).closest('label')).toHaveTextContent('100%');
    for (const name of [/Tilt/, /Words on the spine/, /Number/, /Roman/, /Move it/]) expect(inPanel().queryByLabelText(name)).toBeNull();
    fireEvent.change(slider(/Thickness/), { target: { value: '35' } });
    await waitFor(() => expect(slider(/Thickness/).closest('label')).toHaveTextContent('125%'));
  });

  it('how they stand, upside down, and back to how they came', async () => {
    show();
    await choose(1, 2);
    const user = await openForAll(2);
    expect(inPanel().getByRole('button', { name: 'Upright' })).toHaveAttribute('aria-pressed', 'true');
    expect(inPanel().queryByRole('button', { name: 'Back to how they came' })).toBeNull();
    await user.click(inPanel().getByRole('button', { name: 'Cover out' }));
    await waitFor(() => expect(inPanel().getByRole('button', { name: 'Cover out' })).toHaveAttribute('aria-pressed', 'true'));
    expect(screen.getByRole('status')).toHaveTextContent('Both show their covers now.');
    expect(inPanel().queryByRole('slider', { name: /Thickness/ })).toBeNull(); // none stands upright
    await user.click(inPanel().getByRole('button', { name: 'Turn them upside down' }));
    await user.click(await screen.findByRole('button', { name: 'Turn them the right way up' }));
    fireEvent.change(slider(/Height/), { target: { value: '120' } });
    await user.click(await screen.findByRole('button', { name: 'Back to how they came' }));
    await waitFor(async () => expect(await looks()).toEqual({}));
  });

  it('figures among them keep their own look and are counted out; with only figures there is nothing to change', async () => {
    const at = (id: string, x: number): RoomPart => ({ id: placeId(id), kind: 'place', at: { room: 'lib', on: 'c1:s1', x, pose: 'stand' } });
    await saveRooms(db, [], [{ id: 'c1', kind: 'bookcase', room: 'lib', x: 0, name: 'Oak' }, at('b1', 0), at('b2', 40), at('f1', 100), at('f2', 200)]);
    show([...five.slice(0, 2), item('f1', { type: 'Figure', names: ['Guts'] }), item('f2', { type: 'Figure', names: ['Casca'] })]);
    const press = async (name: RegExp) => fireEvent.click(await screen.findByRole('button', { name }), { ctrlKey: true });
    await press(/^Guts,/);
    await press(/^Casca,/);
    const user = userEvent.setup();
    await user.click(chosenButton(2));
    expect(screen.queryByRole('button', { name: 'Change their look' })).toBeNull();
    await user.keyboard('{Escape}');
    await choose(1, 2);
    await openForAll(4);
    expect(heading('4 chosen')).toBeInTheDocument();
    expect(inPanel().getByText('The 2 figures and Pops you chose keep their own look.')).toBeInTheDocument();
  });

  it('a book let go again while only a figure stays chosen: its look is not offered, and its open panel shuts', async () => {
    const at = (id: string, x: number): RoomPart => ({ id: placeId(id), kind: 'place', at: { room: 'lib', on: 'c1:s1', x, pose: 'stand' } });
    await saveRooms(db, [], [{ id: 'c1', kind: 'bookcase', room: 'lib', x: 0, name: 'Oak' }, at('b1', 0), at('f1', 100)]);
    show([five[0]!, item('f1', { type: 'Figure', names: ['Guts'] })]);
    fireEvent.click(await screen.findByRole('button', { name: /^Guts,/ }), { ctrlKey: true });
    await choose(1);
    const user = await openForAll(2);
    expect(heading('Berserk 1')).toBeInTheDocument(); // the only one with a look to change
    await choose(1); // let go: only the figure is chosen now
    expect(panel()).toBeNull();
    await user.click(chosenButton(1));
    expect(screen.queryByRole('button', { name: /Change (its|their) look/ })).toBeNull();
  });

  it('Close gives the focus back to the button above the room, with all still chosen', async () => {
    show();
    await choose(1, 2);
    const user = await openForAll(2);
    await user.click(inPanel().getByRole('button', { name: 'Close' }));
    expect(panel()).toBeNull();
    expect(chosenButton(2)).toHaveFocus();
    expect(picked()).toBe(2);
  });

  it('those in the unpacking box are changed too', async () => {
    await saveRooms(db, [], [{ id: 'c1', kind: 'bookcase', room: 'lib', x: 0, name: 'Oak' }, { id: placeId('b1'), kind: 'place', at: { room: 'lib', on: 'c1:s1', x: 0, pose: 'stand' } }]);
    show(five.slice(0, 2));
    await choose(1);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Unpack 1' }));
    const waiting = await waitFor(() => {
      const el = document.querySelector<HTMLElement>('[data-box="b2"]');
      if (!el) throw new Error('not shown yet');
      return el;
    });
    fireEvent.click(waiting, { ctrlKey: true });
    await openForAll(2);
    fireEvent.change(slider(/Height/), { target: { value: '120' } });
    await waitFor(async () => expect(await looks()).toMatchObject({ [lookId('b1')]: { h: 120 }, [lookId('b2')]: { h: 120 } }));
  });
});
