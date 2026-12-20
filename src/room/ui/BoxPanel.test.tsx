// The unpacking box on screen (package P9, spec U2 to U7), used the way the owner does, with the real database.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionDb } from '../../data/db';
import { addItem } from '../../data/itemsRepo';
import { saveRooms } from '../../data/roomRepo';
import type { Item } from '../../domain/item';
import { DbContext } from '../../ui/DbContext';
import { BOX_ID, placeId, type RoomPart } from '../parts';
import { LibraryRoom } from './LibraryRoom';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`boxui-${crypto.randomUUID()}`);
});
afterEach(async () => {
  await db.delete();
});

const item = (id: string, volume: number): Item => ({ id, type: 'Manga', names: ['Berserk'], volume, creator: 'Kentaro Miura', status: 'Owned', createdAt: `2026-01-0${volume}`, updatedAt: '' });
const all = [item('b1', 1), item('b2', 2), item('b3', 3), item('b4', 4)];
const oak: RoomPart = { id: 'c1', kind: 'bookcase', room: 'lib', x: 0, name: 'Oak' };
const b1At: RoomPart = { id: placeId('b1'), kind: 'place', at: { room: 'lib', on: 'c1:s1', x: 0, pose: 'stand' } };

/** The Library with one book on a shelf and the others waiting in the box, as the app shows it. */
async function show({ items = all, parts = [oak, b1At], selectedId }: { items?: Item[]; parts?: RoomPart[]; selectedId?: string } = {}) {
  for (const i of items) await addItem(db, i);
  await saveRooms(db, [], parts);
  const calls = { onOpen: vi.fn(), onClose: vi.fn(), onItemsChanged: vi.fn() };
  render(
    <DbContext.Provider value={db}>
      <LibraryRoom items={items} selectedId={selectedId} {...calls} />
    </DbContext.Provider>,
  );
  await screen.findByRole('region', { name: 'The Library' });
  return calls;
}

const unpack = () => screen.getByRole('button', { name: /^Unpack / });
const panel = () => screen.getByRole('region', { name: 'Unpacking box' });
const list = () => within(panel()).getByRole('list', { name: 'Things in the box' });
const names = () => within(list()).queryAllByRole('button', { name: /, in the box$/ }).map((b) => b.getAttribute('aria-label')!.replace(', in the box', ''));
const thing = (n: number) => within(list()).getByRole('button', { name: `Berserk ${n}, in the box` });
const card = () => within(list()).getByRole('group', { name: /^Berserk \d$/ });
const inCard = (name: string) => within(card()).getByRole('button', { name });
const status = () => screen.getByRole('status');
const savedOrder = async () => (await db.roomParts.get(BOX_ID))?.order;

describe('U2 opening the box', () => {
  it('opens from Unpack with the focus on its heading, lists what waits, and Close gives the focus back', async () => {
    const user = userEvent.setup();
    await show();
    expect(unpack()).toHaveTextContent('Unpack 3');
    expect(unpack()).toHaveAttribute('aria-expanded', 'false');
    await user.click(unpack());
    expect(screen.getByRole('heading', { name: 'Unpacking box' })).toHaveFocus();
    expect(names()).toEqual(['Berserk 2', 'Berserk 3', 'Berserk 4']);
    expect(unpack()).toHaveAttribute('aria-expanded', 'true');
    await user.click(within(panel()).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('region', { name: 'Unpacking box' })).not.toBeInTheDocument();
    expect(unpack()).toHaveFocus();
  });

  it('opens from the chest in the room too, and Esc shuts it, giving the focus back to the chest', async () => {
    const user = userEvent.setup();
    await show();
    const chest = screen.getByRole('button', { name: 'Unpacking box, 3 waiting' });
    await user.click(chest);
    expect(panel()).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('region', { name: 'Unpacking box' })).not.toBeInTheDocument();
    expect(chest).toHaveFocus();
  });

  it('says when nothing is waiting, and counts the saved pieces it cannot read', async () => {
    const user = userEvent.setup();
    await show({ items: [all[0]!], parts: [oak, b1At, { id: 'c9', kind: 'bookcase', room: 'lib', x: 'far', name: 'Odd' }] });
    await user.click(unpack());
    expect(panel()).toHaveTextContent('Nothing is waiting.');
    expect(panel()).toHaveTextContent('1 saved piece cannot be read by this version. It is left out of the room and kept as it is.');
    expect(within(panel()).queryByRole('button', { name: /^Put/ })).not.toBeInTheDocument();
  });

  it('is the only panel: it shuts Carpentry and the details, and Carpentry shuts it', async () => {
    const user = userEvent.setup();
    const { onClose } = await show({ selectedId: 'b1' });
    await user.click(screen.getByRole('button', { name: 'Carpentry' }));
    await user.click(unpack());
    expect(onClose).toHaveBeenCalled();
    expect(screen.queryByRole('region', { name: 'Carpentry' })).not.toBeInTheDocument();
    expect(panel()).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Carpentry' }));
    expect(screen.queryByRole('region', { name: 'Unpacking box' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Carpentry' }));
    expect(screen.queryByRole('region', { name: 'Unpacking box' })).not.toBeInTheDocument(); // it stays shut
  });
});

describe('U3, U4 the card and the order', () => {
  it('pressing a thing shows its card: name, maker, place; Close and Esc shut the card, not the box', async () => {
    const user = userEvent.setup();
    await show();
    await user.click(unpack());
    await user.click(thing(3));
    expect(card()).toHaveTextContent('Berserk 3');
    expect(card()).toHaveTextContent('Kentaro Miura');
    expect(card()).toHaveTextContent('Number 2 of 3 in the box');
    expect(thing(3)).toHaveAttribute('aria-expanded', 'true');
    await user.click(inCard('Close'));
    expect(within(list()).queryByRole('group')).not.toBeInTheDocument();
    expect(thing(3)).toHaveFocus();
    await user.click(thing(2));
    await user.keyboard('{Escape}');
    expect(within(list()).queryByRole('group')).not.toBeInTheDocument();
    expect(panel()).toBeInTheDocument();
  });

  it('One place later and earlier move it and keep the focus on the button; at an end nothing changes', async () => {
    const user = userEvent.setup();
    await show();
    await user.click(unpack());
    await user.click(thing(2));
    expect(inCard('One place earlier')).toHaveAttribute('aria-disabled', 'true');
    await user.click(inCard('One place earlier'));
    expect(await savedOrder()).toBeUndefined();
    await user.click(inCard('One place later'));
    await waitFor(() => expect(names()).toEqual(['Berserk 3', 'Berserk 2', 'Berserk 4']));
    expect(await savedOrder()).toEqual(['b3', 'b2', 'b4']);
    expect(status()).toHaveTextContent('Moved in the box.');
    await waitFor(() => expect(inCard('One place later')).toHaveFocus());
    await user.click(inCard('One place earlier'));
    await waitFor(() => expect(names()).toEqual(['Berserk 2', 'Berserk 3', 'Berserk 4']));
  });

  it('← and → on a thing move it, the focus stays, and Ctrl Z takes it back', async () => {
    const user = userEvent.setup();
    await show();
    await user.click(unpack());
    thing(4).focus();
    await user.keyboard('{ArrowLeft}');
    await waitFor(() => expect(names()).toEqual(['Berserk 2', 'Berserk 4', 'Berserk 3']));
    await waitFor(() => expect(thing(4)).toHaveFocus());
    await user.keyboard('{Control>}z{/Control}');
    await waitFor(() => expect(names()).toEqual(['Berserk 2', 'Berserk 3', 'Berserk 4']));
  });
});

describe('U5 out into the room, without dragging', () => {
  it('Put it on a shelf: it leaves the box, and the focus goes to the next thing', async () => {
    const user = userEvent.setup();
    await show();
    await user.click(unpack());
    await user.click(thing(3));
    await user.selectOptions(within(card()).getByRole('combobox', { name: 'Put it on' }), 'c1:s2');
    await user.click(inCard('Put it there'));
    await waitFor(() => expect(names()).toEqual(['Berserk 2', 'Berserk 4']));
    expect(status()).toHaveTextContent('It is on: Oak, second shelf.');
    expect(screen.getByRole('button', { name: 'Berserk 3, Oak, second shelf' })).toBeInTheDocument();
    await waitFor(() => expect(thing(4)).toHaveFocus());
  });

  it('Put all on a shelf, and the box is empty', async () => {
    const user = userEvent.setup();
    await show();
    await user.click(unpack());
    await user.selectOptions(within(panel()).getByRole('combobox', { name: 'Put all 3 on' }), 'c1:s2');
    await user.click(within(panel()).getByRole('button', { name: 'Put them there' }));
    await waitFor(() => expect(names()).toEqual([]));
    expect(status()).toHaveTextContent('3 books are on: Oak, second shelf.');
    expect(panel()).toHaveTextContent('Nothing is waiting.');
    expect(unpack()).toHaveTextContent('Unpack 0');
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Unpacking box' })).toHaveFocus());
  });
});

describe('U6 delete', () => {
  it('Delete it asks with the focus on Keep it, and Keep it changes nothing', async () => {
    const user = userEvent.setup();
    const { onItemsChanged } = await show();
    await user.click(unpack());
    await user.click(thing(3));
    const before = await db.changes.count();
    await user.click(inCard('Delete it'));
    const asked = screen.getByRole('alertdialog', { name: 'Delete Berserk 3? It leaves your collection.' });
    expect(within(asked).getByRole('button', { name: 'Keep it' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(await db.items.count()).toBe(4);
    expect(await db.changes.count()).toBe(before);
    expect(onItemsChanged).not.toHaveBeenCalled();
  });

  it('Delete on a thing, then Delete: gone from the box and the collection; Undo brings both back', async () => {
    const user = userEvent.setup();
    const { onItemsChanged } = await show();
    await user.click(unpack());
    thing(3).focus();
    await user.keyboard('{Delete}');
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(names()).toEqual(['Berserk 2', 'Berserk 4']));
    expect(status()).toHaveTextContent('Berserk 3 is deleted.');
    expect((await db.items.toArray()).map((i) => i.id).sort()).toEqual(['b1', 'b2', 'b4']);
    expect(onItemsChanged).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(thing(4)).toHaveFocus());
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(names()).toEqual(['Berserk 2', 'Berserk 3', 'Berserk 4']));
    expect(await db.items.count()).toBe(4);
    expect(onItemsChanged).toHaveBeenCalledTimes(2);
  });

  it('Backspace asks too; a held Delete key asks only once', async () => {
    const user = userEvent.setup();
    await show();
    await user.click(unpack());
    thing(2).focus();
    fireEvent.keyDown(thing(2), { key: 'Delete', repeat: true });
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    await user.keyboard('{Backspace}');
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Delete Berserk 2?');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(panel()).toBeInTheDocument(); // Esc answered the question; it did not shut the box
    expect(await db.items.count()).toBe(4);
  });

  it('Delete on a book on a shelf still only puts it in the box', async () => {
    const user = userEvent.setup();
    await show();
    screen.getByRole('button', { name: 'Berserk 1, Oak, top shelf' }).focus();
    await user.keyboard('{Delete}');
    await user.click(screen.getByRole('button', { name: 'Put it in' }));
    await waitFor(() => expect(unpack()).toHaveTextContent('Unpack 4'));
    expect(await db.items.count()).toBe(4);
  });
});
