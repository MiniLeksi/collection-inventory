// The Library on screen, used the way the owner does (spec L3 to L9, package P5a).
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionDb } from '../../data/db';
import { saveRooms } from '../../data/roomRepo';
import type { Item } from '../../domain/item';
import { DbContext } from '../../ui/DbContext';
import { placeId, seriesLookId, type RoomPart } from '../parts';
import { LibraryRoom } from './LibraryRoom';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
});
afterEach(async () => {
  vi.restoreAllMocks();
  await db.delete();
});

const item = (id: string, patch: Partial<Item> = {}): Item => ({ id, type: 'Manga', names: ['Berserk'], status: 'Owned', createdAt: '', updatedAt: '', ...patch });
const two = [item('b1', { volume: 1 }), item('b2', { volume: 2 })];
const onOpen = vi.fn();
const onClose = vi.fn();
beforeEach(() => vi.clearAllMocks());

const room = (items: Item[], selectedId?: string) => (
  <DbContext.Provider value={db}>
    <LibraryRoom items={items} selectedId={selectedId} onOpen={onOpen} onClose={onClose} />
  </DbContext.Provider>
);
const show = (items: Item[], selectedId?: string) => render(room(items, selectedId));
const bookButton = (name: RegExp) => screen.findByRole('button', { name });
const books = () => screen.getAllByRole('button', { name: /shelf|sill|Chest|Floor/ });

const arranged: RoomPart[] = [
  { id: 'c1', kind: 'bookcase', room: 'lib', x: 0, name: 'Oak' },
  { id: placeId('b2'), kind: 'place', at: { room: 'lib', on: 'c1:s1', x: 0, pose: 'face' } },
  { id: placeId('b1'), kind: 'place', at: { room: 'lib', on: 'c1:s1', x: 200, pose: 'stand' } },
];

describe('the Library on screen', () => {
  it('L6: every book is a button that says its name, volume and shelf, in reading order', async () => {
    show(two);
    await bookButton(/Berserk 1,/);
    expect(books().map((b) => b.getAttribute('aria-label'))).toEqual(['Berserk 1, By the window, top shelf', 'Berserk 2, By the window, top shelf']);
    expect(screen.getByText('2 books on the shelves')).toBeInTheDocument();
  });

  it('L6, W1, CH1: Tab goes through the rooms, Unpack and Carpentry to the bookcase’s plate, then from one book to the next, and Enter opens it', async () => {
    const user = userEvent.setup();
    show(two);
    const first = await bookButton(/Berserk 1,/);
    const rooms = within(screen.getByRole('navigation', { name: 'Rooms' }));
    for (const name of ['The Library', 'The Crypt', 'The Choir', 'The Summoning']) {
      await user.tab();
      expect(rooms.getByRole('button', { name })).toHaveFocus();
    }
    expect(rooms.getByRole('button', { name: 'The Library' })).toHaveAttribute('aria-current', 'page');
    await user.tab();
    expect(screen.getByRole('button', { name: 'This book' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Select several' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: /^Unpack / })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Carpentry' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Decorate' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'By the window, bookcase. Change it' })).toHaveFocus();
    await user.tab();
    expect(first).toHaveFocus();
    await user.tab();
    expect(await bookButton(/Berserk 2,/)).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onOpen).toHaveBeenCalledExactlyOnceWith(two[1]);
  });

  it('L6: Esc on a book closes the open details, and closing them puts the focus back on that book', async () => {
    const user = userEvent.setup();
    const view = show(two);
    await user.click(await bookButton(/Berserk 2,/));
    view.rerender(room(two, 'b2'));
    expect(await bookButton(/Berserk 2,/)).toHaveAttribute('aria-current', 'true');
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledOnce();
    document.body.focus();
    (document.activeElement as HTMLElement).blur(); // the panel had the focus and is gone
    view.rerender(room(two, undefined));
    await waitFor(async () => expect(await bookButton(/Berserk 2,/)).toHaveFocus());
  });

  it('L6: the spoken name holds the words written on the spine, in full and with a Roman numeral where set', async () => {
    const long = 'The Extraordinarily Long Name That No Spine Could Ever Hold';
    await saveRooms(db, [], [{ id: seriesLookId('Berserk'), kind: 'series', name: 'Berserk', roman: true }]);
    show([item('b3', { volume: 3 }), item('b9', { names: [long], type: 'Book' })]);
    await bookButton(/^Berserk III, /);
    await bookButton(new RegExp(`^${long}, `));
  });

  it('L4: a spine shows the name and the number', async () => {
    show(two);
    const spine = await bookButton(/Berserk 2,/);
    expect(spine).toHaveTextContent('2');
    expect(spine).toHaveTextContent('Berserk');
  });

  it('L5: a book facing out shows its picture, and without one the name and number', async () => {
    await db.photos.put({ hash: 'h1', type: 'image/png', data: new ArrayBuffer(4) });
    await saveRooms(db, [], arranged);
    const view = show([two[0]!, { ...two[1]!, photos: ['h1'] }]);
    await waitFor(async () => expect((await bookButton(/Berserk 2,/)).querySelector('img')).not.toBeNull());
    expect((await bookButton(/Berserk 1,/)).querySelector('img')).toBeNull();
    view.unmount();
    show(two);
    const cover = await bookButton(/Berserk 2,/);
    expect(cover.querySelector('img')).toBeNull();
    expect(cover).toHaveTextContent('Berserk');
    expect(cover.querySelector('.book__cover')).not.toBeNull();
  });

  it('L3: stands the books where they were saved, and says how many wait in the box', async () => {
    await saveRooms(db, [], arranged);
    show([...two, item('b3', { volume: 3 })]);
    await bookButton(/Berserk 1, Oak, top shelf/);
    expect(books().map((b) => b.getAttribute('aria-label'))).toEqual(['Berserk 2, Oak, top shelf', 'Berserk 1, Oak, top shelf']);
    expect(screen.getByText('2 books on the shelves')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Unpack 1' })).toBeInTheDocument(); // AB4: said there, and only there
    expect(screen.getByRole('button', { name: 'Unpacking box, 1 waiting' })).toBeInTheDocument();
  });

  it('L3: a wishlist book in a kept place says it is on the wishlist', async () => {
    await saveRooms(db, [], arranged);
    show([two[0]!, { ...two[1]!, status: 'Wishlist' }]);
    const wished = await bookButton(/Berserk 2, Oak, top shelf, on your wishlist/);
    expect(wished).toHaveClass('book--wished');
    expect(await bookButton(/Berserk 1,/)).not.toHaveClass('book--wished');
  });

  it('L3: a room that arrives by sync shows when the list is read again', async () => {
    const view = show(two);
    await bookButton(/Berserk 1, By the window/);
    await saveRooms(db, [], arranged);
    view.rerender(room([...two]));
    await bookButton(/Berserk 1, Oak/);
  });

  it('L7, CR1: the door stands at the end and walks to the Crypt, where its door walks back; the books are still where they were', async () => {
    const user = userEvent.setup();
    show([...two, item('f1', { type: 'Figure', names: ['Gojo'] })]);
    await user.click(await screen.findByRole('button', { name: 'Door to the Crypt' }));
    expect(await screen.findByRole('region', { name: 'The Crypt' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /Gojo, Behind glass/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Berserk/ })).not.toBeInTheDocument();
    expect(screen.getByText('1 figure or Pop on the shelves')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Door to the Library' }));
    expect(await screen.findByRole('region', { name: 'The Library' })).toBeInTheDocument();
    expect(await bookButton(/Berserk 1,/)).toBeInTheDocument();
    expect(screen.queryByText(/Crypt comes later/)).not.toBeInTheDocument();
  });

  it('CR5: Take to the Crypt puts the chosen book in the box, walks through the door and says so; there it can be put on a shelf, and it stays there', async () => {
    const user = userEvent.setup();
    show([...two, item('f1', { type: 'Figure', names: ['Gojo'] })]);
    await user.click(await bookButton(/Berserk 1,/));
    await user.click(screen.getByRole('button', { name: 'This book' }));
    await user.click(screen.getByRole('button', { name: 'Take to the Crypt' }));
    await user.click(within(await screen.findByRole('alertdialog', { name: 'Put Berserk 1 in the unpacking box?' })).getByRole('button', { name: 'Put it in' }));
    expect(await screen.findByRole('region', { name: 'The Crypt' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('It is in the unpacking box. Drag it to a place here.'));
    expect(screen.getByRole('button', { name: 'Unpack 1' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Unpack 1' }));
    await user.click(within(await screen.findByRole('list', { name: 'Things in the box' })).getByRole('button'));
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Put it on' }), 'k0:s1');
    await user.click(screen.getByRole('button', { name: 'Put it there' }));
    expect(await screen.findByRole('button', { name: /Berserk 1, Behind glass/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Unpack 0' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Door to the Library' }));
    await screen.findByRole('region', { name: 'The Library' });
    expect(await bookButton(/Berserk 2,/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Berserk 1,/ })).not.toBeInTheDocument();
  });

  it('CR5: from the Crypt a figure is taken to the Library the same way, and the button names the other room', async () => {
    const user = userEvent.setup();
    show([...two, item('f1', { type: 'Figure', names: ['Gojo'] })]);
    await user.click(await screen.findByRole('button', { name: 'Door to the Crypt' }));
    await user.click(await screen.findByRole('button', { name: /Gojo, / }));
    await user.click(screen.getByRole('button', { name: 'This figure' }));
    await user.click(screen.getByRole('button', { name: 'Take to the Library' }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Put it in' }));
    expect(await screen.findByRole('region', { name: 'The Library' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('It is in the unpacking box. Drag it to a place here.'));
    expect(screen.getByRole('button', { name: 'Unpack 1' })).toBeInTheDocument();
  });

  it('CR5: answering No to the question stays in the room with the book where it was', async () => {
    const user = userEvent.setup();
    show(two);
    await user.click(await bookButton(/Berserk 1,/));
    await user.click(screen.getByRole('button', { name: 'This book' }));
    await user.click(screen.getByRole('button', { name: 'Take to the Crypt' }));
    const asked = await screen.findByRole('alertdialog', { name: 'Put Berserk 1 in the unpacking box?' });
    await user.keyboard('{Escape}');
    await waitFor(() => expect(asked).not.toBeInTheDocument());
    expect(screen.getByRole('region', { name: 'The Library' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Berserk 1,/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Unpack 0' })).toBeInTheDocument();
  });

  it('CR5: with nothing chosen there is nothing to take', async () => {
    show(two);
    await screen.findByRole('button', { name: 'Door to the Crypt' });
    fireEvent.click(screen.getByRole('button', { name: 'This book' }));
    expect(screen.queryByRole('button', { name: 'Take to the Crypt' })).not.toBeInTheDocument();
  });

  it('CR9: a figure and a Pop are drawn as themselves, with no spine lettering, and with a photo the photo is shown', async () => {
    const user = userEvent.setup();
    await db.photos.put({ hash: 'h1', type: 'image/png', data: new ArrayBuffer(4) });
    show([item('f1', { type: 'Figure', names: ['Gojo'], photos: ['h1'] }), item('p1', { type: 'Funko Pop', names: ['Ryuk'], series: 'Death Note' }), item('f2', { type: 'Figure', names: ['Nue'] })]);
    await user.click(await screen.findByRole('button', { name: 'Door to the Crypt' }));
    const gojo = await screen.findByRole('button', { name: /Gojo, / });
    await waitFor(() => expect(gojo.querySelector('img.figure__photo')).not.toBeNull());
    const ryuk = screen.getByRole('button', { name: /Ryuk, / });
    expect(ryuk.querySelector('svg.figure__drawing--box')).not.toBeNull(); // in its box, as it came (FP4)
    expect(screen.getByRole('button', { name: /Nue, / }).querySelector('svg.figure__drawing--figure')).not.toBeNull();
    for (const b of [gojo, ryuk]) {
      expect(b.querySelector('.spine, .book__cover')).toBeNull();
      expect(b.querySelector('.book__body')).toHaveClass('book__body--figure');
    }
  });

  it('CR10: the Crypt has its rose window and tomb where the Library has its window, and each room only its own', async () => {
    const user = userEvent.setup();
    const view = show([item('f1', { type: 'Figure', names: ['Gojo'] })]);
    await bookButton(/Berserk|Door to the Crypt/);
    expect(view.container.querySelector('.room__window')).not.toBeNull();
    expect(view.container.querySelector('.room__tomb')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Door to the Crypt' }));
    await screen.findByRole('region', { name: 'The Crypt' });
    expect(view.container.querySelector('.room__tomb')).not.toBeNull();
    expect(view.container.querySelector('.room__window')).toBeNull();
  });

  it('L8: looking, opening, Tab, Enter and the door save nothing', async () => {
    const user = userEvent.setup();
    show(two);
    await user.click(await bookButton(/Berserk 1,/));
    await user.keyboard('{Tab}{Enter}{Shift>}{Tab}{/Shift}{ArrowUp}{ArrowDown}{Escape}');
    await user.click(screen.getByRole('button', { name: 'Door to the Crypt' }));
    await screen.findByRole('region', { name: 'The Crypt' });
    await user.click(await screen.findByRole('button', { name: 'Door to the Library' }));
    await screen.findByRole('region', { name: 'The Library' });
    expect(await db.changes.count()).toBe(0);
    expect(await db.roomParts.count()).toBe(0);
  });

  it('L12: only what is near the window is drawn and has its picture read; the rest are buttons, in order, until walked to', async () => {
    const user = userEvent.setup();
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000); // the window: 1,000 units of wall
    await db.photos.put({ hash: 'h1', type: 'image/png', data: new ArrayBuffer(4) });
    await saveRooms(db, [], [
      ...arranged,
      { id: 'far', kind: 'bookcase', room: 'lib', x: 6000, name: 'Far away' },
      { id: placeId('b3'), kind: 'place', at: { room: 'lib', on: 'far:s1', x: 0, pose: 'face' } },
    ]);
    show([...two, item('b3', { volume: 3, photos: ['h1'] })]);
    const [near, far] = [await bookButton(/Berserk 1,/), await bookButton(/Berserk 3, Far away/)];
    expect(books().map((b) => b.getAttribute('aria-label'))).toEqual(['Berserk 2, Oak, top shelf', 'Berserk 1, Oak, top shelf', 'Berserk 3, Far away, top shelf']);
    expect(near.querySelector('.book__body')).not.toBeNull();
    expect(far.querySelector('.book__body')).toBeNull();
    const drawnCases = () => [...document.querySelectorAll<HTMLElement>('.room__case')].map((c) => c.style.left);
    expect(drawnCases()).not.toContain('6000px');
    expect(screen.getByRole('button', { name: 'Far away, bookcase. Change it' })).toBeInTheDocument(); // W1: its plate is a button all the same
    for (const _ of ['The Library', 'The Crypt', 'The Choir', 'The Summoning', 'This book', 'Select several', 'Unpack', 'Carpentry', 'Decorate', 'Oak', 'Berserk 2', 'Berserk 1', 'Far away', 'Berserk 3']) await user.tab();
    expect(far).toHaveFocus();
    const room = screen.getByRole('region', { name: 'The Library' });
    room.scrollLeft = 6000;
    fireEvent.scroll(room);
    await waitFor(() => expect(far.querySelector('img')).not.toBeNull());
    expect(drawnCases()).toContain('6000px');
    expect(near.querySelector('.book__body')).toBeNull();
  });

  it('L9: with no books the room shows and says they will stand here', async () => {
    show([item('cd', { type: 'CD' })]);
    expect(await screen.findByText('Your manga and books will stand here.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Door to the Crypt' })).toBeInTheDocument();
  });

  it('L9: says when the rooms cannot be read, and Retry reads them again', async () => {
    const user = userEvent.setup();
    vi.spyOn(db.roomParts, 'toArray').mockRejectedValueOnce(new Error('broken'));
    show(two);
    expect(await screen.findByRole('alert')).toHaveTextContent('The Library could not be opened. Nothing was lost.');
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    await bookButton(/Berserk 1,/);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('moving books with the keys (P6)', () => {
  const left = (b: HTMLElement) => parseFloat(b.style.left);
  const three = [...two, item('b3', { volume: 3 })];

  it('M1: → moves the book that has the focus a small step, saves it, says so, and keeps the focus on it', async () => {
    const user = userEvent.setup();
    show(three);
    const b3 = await bookButton(/Berserk 3,/);
    const x = left(b3);
    b3.focus();
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(left(screen.getByRole('button', { name: /Berserk 3,/ }))).toBe(x + 4));
    expect(screen.getByRole('status')).toHaveTextContent('Moved.');
    expect(screen.getByRole('button', { name: /Berserk 3,/ })).toHaveFocus();
    expect(await db.roomParts.where('kind').equals('bookcase').count()).toBe(3); // the first arrangement is saved with it
    await user.keyboard('{ArrowLeft}');
    await waitFor(() => expect(left(screen.getByRole('button', { name: /Berserk 3,/ }))).toBe(x));
  });

  it('M1: a book pressed past its neighbour keeps the focus, though its button moves on in the page', async () => {
    const user = userEvent.setup();
    show(three);
    (await bookButton(/Berserk 1,/)).focus();
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Press again to go past.'));
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(books()[2]).toHaveAccessibleName(/Berserk 1,/)); // past Berserk 2 and 3, into the next gap
    expect(screen.getByRole('button', { name: /Berserk 1,/ })).toHaveFocus();
  });

  it('M1: a book that cannot go further says why, and nothing is saved', async () => {
    const user = userEvent.setup();
    show(three);
    (await bookButton(/Berserk 1,/)).focus();
    await user.keyboard('{ArrowLeft}');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('That is the end of the shelf.'));
    expect(await db.changes.count()).toBe(0);
  });

  it('M4, M15: Delete asks first, in the room’s own question; no leaves the book, yes puts it in the unpacking box', async () => {
    const user = userEvent.setup();
    show(three);
    (await bookButton(/Berserk 2,/)).focus();
    await user.keyboard('{Delete}');
    const asked = await screen.findByRole('alertdialog', { name: 'Put Berserk 2 in the unpacking box?' });
    await user.click(within(asked).getByRole('button', { name: 'Keep it here' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(await db.changes.count()).toBe(0);
    await user.keyboard('{Backspace}');
    await user.click(await screen.findByRole('button', { name: 'Put it in' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: /Berserk 2,/ })).not.toBeInTheDocument());
    expect(screen.getByText(/^2 books on the shelves ·$/)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('It is in the unpacking box.');
  });

  it('M5: Ctrl Z puts back, Ctrl Y and Ctrl Shift Z do it again, from anywhere on the page, but not while typing', async () => {
    const user = userEvent.setup();
    const view = render(
      <>
        <input aria-label="Search" />
        {room(three)}
      </>,
    );
    const b3 = await bookButton(/Berserk 3,/);
    const x = left(b3);
    b3.focus();
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(left(screen.getByRole('button', { name: /Berserk 3,/ }))).toBe(x + 4));
    await user.click(screen.getByRole('textbox', { name: 'Search' }));
    await user.keyboard('{Control>}z{/Control}');
    expect(left(screen.getByRole('button', { name: /Berserk 3,/ }))).toBe(x + 4);
    (document.activeElement as HTMLElement).blur();
    await user.keyboard('{Control>}z{/Control}');
    await waitFor(() => expect(left(screen.getByRole('button', { name: /Berserk 3,/ }))).toBe(x));
    expect(screen.getByRole('status')).toHaveTextContent('Put back as it was.');
    await user.keyboard('{Control>}y{/Control}');
    await waitFor(() => expect(left(screen.getByRole('button', { name: /Berserk 3,/ }))).toBe(x + 4));
    // One at a time, each waited for by the book's place: "Done again." is still on screen from the redo before.
    await user.keyboard('{Control>}z{/Control}');
    await waitFor(() => expect(left(screen.getByRole('button', { name: /Berserk 3,/ }))).toBe(x));
    await user.keyboard('{Control>}{Shift>}z{/Shift}{/Control}');
    await waitFor(() => expect(left(screen.getByRole('button', { name: /Berserk 3,/ }))).toBe(x + 4));
    expect(screen.getByRole('status')).toHaveTextContent('Done again.');
    view.unmount();
  });

  it('M3: a change that cannot be saved is said in plain words, and the book stays where it is stored', async () => {
    const user = userEvent.setup();
    show(three);
    const b3 = await bookButton(/Berserk 3,/);
    const x = left(b3);
    vi.spyOn(db.roomParts, 'bulkPut').mockRejectedValue(new Error('QuotaExceededError'));
    b3.focus();
    await user.keyboard('{ArrowRight}');
    expect(await screen.findByRole('alert')).toHaveTextContent('That change could not be saved, so it was not made. Nothing was lost. Please try again.');
    expect(left(screen.getByRole('button', { name: /Berserk 3,/ }))).toBe(x);
    expect(await db.changes.count()).toBe(0);
  });
});
