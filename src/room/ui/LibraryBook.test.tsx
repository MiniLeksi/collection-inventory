// The book panel, used the way the owner does, with the real database (package P8, spec K1 to K9): opening it from the
// bar or with L, how the book stands, its thickness and height, colours with the warning, words and number, Roman
// numerals for the whole series, a photo of its spine, back to how it came, and the focus where the owner left it.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionDb } from '../../data/db';
import { saveRooms } from '../../data/roomRepo';
import type { Item } from '../../domain/item';
import { DbContext } from '../../ui/DbContext';
import { lookId, placeId, type RoomPart } from '../parts';
import { LibraryRoom } from './LibraryRoom';

let db: CollectionDb;
const onOpen = vi.fn();
const onClose = vi.fn();
beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
  vi.clearAllMocks();
});
afterEach(async () => {
  vi.restoreAllMocks();
  await db.delete();
});

const item = (id: string, patch: Partial<Item> = {}): Item => ({ id, type: 'Manga', names: ['Berserk'], status: 'Owned', createdAt: '', updatedAt: '', ...patch });
const three = [item('b1', { volume: 1 }), item('b2', { volume: 2 }), item('b3', { volume: 3 })];
const room = (items: Item[], selectedId?: string) => (
  <DbContext.Provider value={db}>
    <LibraryRoom items={items} selectedId={selectedId} onOpen={onOpen} onClose={onClose} />
  </DbContext.Provider>
);
const show = (items: Item[] = three, selectedId?: string) => render(room(items, selectedId));
const book = (name: RegExp) => screen.findByRole('button', { name });
const panel = () => document.querySelector<HTMLElement>('.wood')!;
const inPanel = () => within(panel());
/** The button whose list has Change its look (spec AB2). */
const thisBook = () => screen.getByRole('button', { name: 'This book' });
async function changeItsLook(user: ReturnType<typeof userEvent.setup>): Promise<void> {
  await user.click(thisBook());
  await user.click(screen.getByRole('button', { name: 'Change its look' }));
}
const status = () => screen.getByRole('status');
const look = async (id: string) => (await db.roomParts.toArray()).find((p) => p.id === lookId(id));
const heading = (name: string) => inPanel().getByRole('heading', { name, level: 2 });
const slider = (name: RegExp) => inPanel().getByRole<HTMLInputElement>('slider', { name });
const pressed = (name: string) => inPanel().getByRole('button', { name }).getAttribute('aria-pressed');

/** Chooses a book and opens its panel from the bar. */
async function opened(name: RegExp = /^Berserk 3,/) {
  const user = userEvent.setup();
  fireEvent.pointerDown(await book(name));
  await changeItsLook(user);
  return user;
}

describe('K1 opening the panel', () => {
  it('the button on the bar opens it with the focus on its title; Close gives the focus back to the button', async () => {
    show();
    const user = await opened();
    expect(heading('Berserk 3')).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Change its look' })).toBeNull(); // AB3: the list is gone
    expect(inPanel().getByText('By the window, top shelf.')).toBeInTheDocument();
    await user.click(inPanel().getByRole('button', { name: 'Close' }));
    expect(panel()).toBeNull();
    expect(thisBook()).toHaveFocus();
    expect(await db.changes.count()).toBe(0); // looking saves nothing
  });

  it('L on a book opens it, Esc shuts it and gives the focus back to that book', async () => {
    show();
    const user = userEvent.setup();
    const b2 = await book(/^Berserk 2,/);
    act(() => b2.focus());
    await user.keyboard('l');
    expect(heading('Berserk 2')).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(panel()).toBeNull();
    expect(b2).toHaveFocus();
  });

  it('another book pressed while it is open shows that one, and its details do not open', async () => {
    show();
    const user = await opened();
    await user.click(await book(/^Berserk 1,/));
    expect(heading('Berserk 1')).toBeInTheDocument();
    expect(onOpen).not.toHaveBeenCalled();
    await user.click(inPanel().getByRole('button', { name: 'Close' }));
    await user.click(await book(/^Berserk 1,/));
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it('open details are closed to make room', async () => {
    show(three, 'b3');
    await opened();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('only one panel: Carpentry closes it, and it closes Carpentry', async () => {
    show();
    const user = await opened();
    await user.click(screen.getByRole('button', { name: 'Carpentry' }));
    expect(document.querySelectorAll('.wood')).toHaveLength(1);
    expect(heading('Carpentry')).toBeInTheDocument();
    await changeItsLook(user);
    expect(document.querySelectorAll('.wood')).toHaveLength(1);
    expect(heading('Berserk 3')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'By the door, bookcase. Change it' }));
    expect(heading('Bookcase')).toBeInTheDocument();
    await user.click(inPanel().getByRole('button', { name: 'Close' }));
    expect(panel()).toBeNull(); // the book panel does not come back by itself
  });

  it('FP1: L on a figure opens its own panel, also of a wished one, and changes nothing by itself', async () => {
    await saveRooms(db, [], [{ id: 'c1', kind: 'bookcase', room: 'lib', x: 0, name: 'Oak' }, { id: placeId('f1'), kind: 'place', at: { room: 'lib', on: 'c1:s1', x: 0, pose: 'stand' } }]);
    show([item('f1', { type: 'Figure', names: ['Guts'], status: 'Wishlist' })]);
    const figure = await book(/^Guts,/);
    act(() => figure.focus());
    const changes = await db.changes.count();
    await userEvent.setup().keyboard('l');
    expect(heading('Guts')).toHaveFocus();
    expect(inPanel().getByText('It is on your wishlist, so it stays pale until you own it.')).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 100));
    expect(screen.queryByRole('alertdialog')).toBeNull(); // no question about the box
    expect(await db.changes.count()).toBe(changes);
    expect(figure).toBeInTheDocument();
  });

  it('Esc from a book shuts it and leaves the focus where it is', async () => {
    show();
    const user = await opened();
    const b1 = await book(/^Berserk 1,/);
    act(() => b1.focus());
    await user.keyboard('{Escape}');
    expect(panel()).toBeNull();
    expect(b1).toHaveFocus();
  });

  it('a button that goes away once used leaves the focus on the panel’s title, not nowhere', async () => {
    await saveRooms(db, [], [{ id: lookId('b3'), kind: 'look', colour: '#112233' }]);
    show();
    const user = await opened();
    const back = inPanel().getByRole('button', { name: 'Back to how it came' });
    act(() => back.focus());
    await user.keyboard('{Enter}');
    await waitFor(() => expect(inPanel().queryByRole('button', { name: 'Back to how it came' })).toBeNull());
    await waitFor(() => expect(heading('Berserk 3')).toHaveFocus());
  });

  it('FP1: a figure has that button too, and nothing about spines in its panel', async () => {
    await saveRooms(db, [], [{ id: 'c1', kind: 'bookcase', room: 'lib', x: 0, name: 'Oak' }, { id: placeId('f1'), kind: 'place', at: { room: 'lib', on: 'c1:s1', x: 0, pose: 'stand' } }]);
    show([item('f1', { type: 'Figure', names: ['Guts'] })]);
    fireEvent.pointerDown(await book(/^Guts,/));
    fireEvent.click(screen.getByRole('button', { name: 'This figure' }));
    expect(screen.getByRole('button', { name: 'Move left' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Change its look' }));
    expect(heading('Guts')).toBeInTheDocument();
    expect(inPanel().getByRole('slider', { name: /^Size/ })).toBeInTheDocument();
    for (const name of [/Thickness/, /Tilt/]) expect(inPanel().queryByRole('slider', { name })).toBeNull();
  });
});

describe('K2 how it stands', () => {
  it('shows which way it stands, turns it upside down and back, and undo does too', async () => {
    show();
    const user = await opened();
    expect([pressed('Upright'), pressed('Lay flat'), pressed('Cover out')]).toEqual(['true', 'false', 'false']);
    await user.click(inPanel().getByRole('button', { name: 'Turn it upside down' }));
    expect(await inPanel().findByRole('button', { name: 'Turn it the right way up' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(await inPanel().findByRole('button', { name: 'Turn it upside down' })).toBeInTheDocument();
  });

  it('Move it to puts it on the shelf chosen, and only when Move it is pressed', async () => {
    show();
    const user = await opened();
    const select = inPanel().getByRole('combobox', { name: 'Move it to' });
    expect(within(select).queryByRole('option', { name: 'By the window, top shelf' })).toBeNull(); // where it stands
    await user.selectOptions(select, 'Late nights, top shelf');
    expect(await db.changes.count()).toBe(0);
    await user.click(inPanel().getByRole('button', { name: 'Move it' }));
    await waitFor(() => expect(inPanel().getByText('Late nights, top shelf.')).toBeInTheDocument());
    expect(status()).toHaveTextContent('It is on: Late nights, top shelf.');
  });

  it('cover out has no thickness, and lying flat no tilt', async () => {
    show();
    const user = await opened();
    await user.selectOptions(inPanel().getByRole('combobox', { name: 'Move it to' }), 'Late nights, top shelf');
    await user.click(inPanel().getByRole('button', { name: 'Move it' }));
    await inPanel().findByText('Late nights, top shelf.');
    await user.click(inPanel().getByRole('button', { name: 'Cover out' }));
    await waitFor(() => expect(pressed('Cover out')).toBe('true'));
    expect(inPanel().queryByRole('slider', { name: /Thickness/ })).toBeNull();
    expect(inPanel().getByText('It stands cover out now. Turn it upright to change its thickness.')).toBeInTheDocument();
    await user.click(inPanel().getByRole('button', { name: 'Lay flat' }));
    await waitFor(() => expect(pressed('Lay flat')).toBe('true'));
    expect(inPanel().queryByRole('slider', { name: /Tilt/ })).toBeNull();
    expect(slider(/Thickness/)).toBeInTheDocument();
  });

  it('the tilt slider leans it', async () => {
    show();
    await opened();
    fireEvent.change(slider(/Tilt/), { target: { value: '-8' } });
    await waitFor(() => expect(inPanel().getByText('8 degrees left')).toBeInTheDocument());
    await waitFor(async () => expect((await db.roomParts.toArray()).find((p) => p.id === placeId('b3'))?.at).toMatchObject({ angle: -8 }));
  });
});

describe('K3 thickness and height', () => {
  it('shown as a share of the first size, saved when let go; with no room, said, and a gap offered', async () => {
    show();
    const user = await opened(/^Berserk 1,/);
    const thickness = slider(/Thickness/);
    expect(thickness).toHaveValue('28');
    fireEvent.input(thickness, { target: { value: '42' } });
    expect(inPanel().getByText('150%')).toBeInTheDocument();
    expect(await db.changes.count()).toBe(0);
    fireEvent.change(thickness, { target: { value: '42' } });
    await waitFor(() => expect(status()).toHaveTextContent('No room beside it to grow. Make a gap first.'));
    await waitFor(() => expect(slider(/Thickness/)).toHaveValue('28')); // back to what it is
    expect(slider(/Thickness/)).toHaveAccessibleName('Thickness100%');
    await user.click(inPanel().getByRole('button', { name: 'Make a gap after it' }));
    await waitFor(() => expect(status()).not.toHaveTextContent('No room'));
    fireEvent.change(slider(/Thickness/), { target: { value: '42' } });
    await waitFor(async () => expect((await look('b1'))?.w).toBe(42));
  });

  it('a change of height keeps the keyboard on the slider', async () => {
    show();
    await opened();
    const height = slider(/Height/);
    act(() => height.focus());
    fireEvent.change(height, { target: { value: '147' } });
    await waitFor(async () => expect((await look('b3'))?.h).toBe(147));
    await waitFor(() => expect(slider(/Height/)).toHaveFocus());
    expect(slider(/Height/)).toHaveValue('147');
  });
});

describe('K4 colours', () => {
  const colour = (name: string) => inPanel().getByLabelText<HTMLInputElement>(name);
  const warning = () => inPanel().queryByText('That text is hard to read on that colour.');

  it('warns as soon as the two are hard to read together, and Fix the text picks a readable one', async () => {
    show();
    const user = await opened();
    expect(warning()).toBeNull();
    fireEvent.input(colour('Book colour'), { target: { value: '#8a8a8a' } }); // while picking: unlike the text, still too near
    expect(warning()).toBeInTheDocument();
    expect(await db.changes.count()).toBe(0);
    fireEvent.input(colour('Book colour'), { target: { value: '#202020' } });
    expect(warning()).toBeNull();
    fireEvent.change(colour('Book colour'), { target: { value: '#cfc5b0' } });
    await waitFor(async () => expect((await look('b3'))?.colour).toBe('#cfc5b0'));
    await user.click(inPanel().getByRole('button', { name: 'Fix the text' }));
    await waitFor(async () => expect((await look('b3'))?.ink).toBe('#16110d'));
    await waitFor(() => expect(warning()).toBeNull());
    expect(colour('Text colour')).toHaveValue('#16110d');
  });

  it('the text colour is saved too, and undo shows the old one in the panel', async () => {
    show();
    const user = await opened();
    const was = colour('Text colour').value;
    fireEvent.change(colour('Text colour'), { target: { value: '#ffffff' } });
    await waitFor(async () => expect((await look('b3'))?.ink).toBe('#ffffff'));
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(colour('Text colour')).toHaveValue(was));
  });
});

describe('K5 words and number', () => {
  const words = () => inPanel().getByRole<HTMLInputElement>('textbox', { name: 'Words on the spine' });
  const number = () => inPanel().getByRole<HTMLInputElement>('textbox', { name: 'Number' });

  it('saved with Enter, called aloud by them, and emptied it follows the item again', async () => {
    show();
    const user = await opened();
    expect([words().value, number().value]).toEqual(['Berserk', '3']);
    expect([words().maxLength, number().maxLength]).toEqual([34, 5]);
    await user.clear(words());
    await user.type(words(), 'Guts{Enter}');
    expect(await book(/^Guts 3,/)).toBeInTheDocument();
    expect(words()).toHaveFocus();
    await user.clear(number());
    await user.type(number(), '12');
    await user.tab();
    expect(await book(/^Guts 12,/)).toBeInTheDocument();
    await user.clear(words());
    await user.tab();
    await waitFor(() => expect(words()).toHaveValue('Berserk'));
    expect(await look('b3')).toEqual({ id: lookId('b3'), kind: 'look', number: '12' });
  });

  it('emptied with nothing to take away, the field shows the item’s again and nothing is saved', async () => {
    show();
    const user = await opened();
    await user.clear(words());
    await user.tab();
    await waitFor(() => expect(words()).toHaveValue('Berserk'));
    expect(await db.changes.count()).toBe(0);
  });

  it('words typed and left unsaved go to the book they were typed for when the panel moves to another', async () => {
    show();
    const user = await opened();
    await user.clear(words());
    await user.type(words(), 'Guts');
    fireEvent.pointerDown(await book(/^Berserk 1,/)); // the panel shows book 1 before the field is left
    await waitFor(() => expect(heading('Berserk 1')).toBeInTheDocument());
    await waitFor(async () => expect((await look('b3'))?.title).toBe('Guts'));
    expect(await look('b1')).toBeUndefined();
    expect(words()).toHaveValue('Berserk');
  });
});

describe('K6 Roman numerals for the whole series', () => {
  it('one tick changes every volume, without touching an item, and unticking brings plain numbers back', async () => {
    show();
    const user = await opened();
    const tick = () => inPanel().getByRole('checkbox', { name: 'Roman numerals on all of Berserk' });
    expect(tick()).not.toBeChecked();
    await user.click(tick());
    expect(await book(/^Berserk I,/)).toBeInTheDocument();
    expect(await book(/^Berserk III,/)).toBeInTheDocument();
    expect(tick()).toBeChecked();
    expect(tick()).toHaveFocus();
    expect(status()).toHaveTextContent('Berserk has Roman numerals now.');
    expect(inPanel().getByRole('textbox', { name: 'Number' })).toHaveValue('3'); // the field holds the number itself
    expect((await db.changes.toArray()).every((c) => c.entity !== undefined)).toBe(true);
    await user.click(tick());
    expect(await book(/^Berserk 1,/)).toBeInTheDocument();
  });

  it('a book that is in no series has no tick', async () => {
    show([item('d1', { type: 'Book', names: ['Dracula'] })]);
    await opened(/^Dracula,/);
    expect(inPanel().queryByRole('checkbox')).toBeNull();
  });
});

describe('K7 a photo of the real spine', () => {
  const pick = () => panel().querySelector<HTMLInputElement>('input[type="file"]')!;
  const picture = () => new File([new Uint8Array([1, 2, 3])], 'spine.png', { type: 'image/png' });

  it('is kept as a picture of this book and can be taken off again', async () => {
    show();
    const user = await opened();
    expect(inPanel().getByRole('button', { name: 'Use a photo of its real spine' })).toBeInTheDocument();
    await user.upload(pick(), picture());
    await waitFor(async () => expect((await look('b3'))?.photo).toMatch(/^[0-9a-f]{64}$/));
    expect(await db.photos.count()).toBe(1);
    expect(status()).toHaveTextContent('That is its real spine now.');
    await user.click(await inPanel().findByRole('button', { name: 'Take the spine photo off' }));
    await waitFor(async () => expect(await look('b3')).toBeUndefined());
    expect(status()).toHaveTextContent('Back to the drawn spine.');
  });

  it('a file that is not a picture is refused in plain words and nothing is saved', async () => {
    show();
    await opened();
    fireEvent.change(pick(), { target: { files: [new File(['hello'], 'notes.txt', { type: 'text/plain' })] } });
    await waitFor(() => expect(status()).toHaveTextContent('That picture could not be read. Try a JPEG or PNG.'));
    expect(await db.changes.count()).toBe(0);
  });

  it('with the storage full it says so and nothing changes', async () => {
    show();
    const user = await opened();
    vi.spyOn(db.photos, 'put').mockRejectedValue(new DOMException('full', 'QuotaExceededError'));
    await user.upload(pick(), picture());
    await waitFor(() => expect(status()).toHaveTextContent('That picture could not be saved, so nothing changed.'));
    expect(await db.changes.count()).toBe(0);
  });
});

describe('K8 back to how it came', () => {
  it('is there only once something was changed, and takes it all back', async () => {
    const saved: RoomPart[] = [{ id: lookId('b3'), kind: 'look', colour: '#112233', title: 'Guts' }];
    await saveRooms(db, [], saved);
    show();
    const user = await opened(/^Guts 3,/);
    await user.click(inPanel().getByRole('button', { name: 'Back to how it came' }));
    expect(await book(/^Berserk 3,/)).toBeInTheDocument();
    expect(inPanel().queryByRole('button', { name: 'Back to how it came' })).toBeNull();
    expect(status()).toHaveTextContent('It looks as it did at first.');
  });
});

describe('K11, K12 the same colours on a whole series or row', () => {
  const four = [...three, item('d1', { type: 'Book', names: ['Dracula'] })];
  const same = () => within(inPanel().getByRole('group', { name: 'The same colours on' }));
  const colour = (name: string) => inPanel().getByLabelText<HTMLInputElement>(name);
  const spine = async (name: RegExp) => (await book(name)).querySelector<HTMLElement>('.book__body')!.style.background;
  const off = (name: string) => same().queryByRole('button', { name });

  it('a colour picked, then All of Berserk: every volume has it, the other book does not, and one Undo takes it off them', async () => {
    show(four);
    const user = await opened();
    const was = await spine(/^Berserk 1,/);
    const dracula = await spine(/^Dracula,/);
    expect(off('Take the colours off all of Berserk')).toBeNull();
    fireEvent.change(colour('Book colour'), { target: { value: '#aa1122' } });
    await waitFor(async () => expect((await look('b3'))?.colour).toBe('#aa1122'));
    expect(await spine(/^Berserk 1,/)).toBe(was); // picking a colour is still for the one book
    await user.click(same().getByRole('button', { name: 'The same colours on all of Berserk' }));
    await waitFor(() => expect(status()).toHaveTextContent('All of Berserk has these colours now.'));
    for (const name of [/^Berserk 1,/, /^Berserk 2,/, /^Berserk 3,/]) expect(await spine(name)).toBe('rgb(170, 17, 34)');
    expect(await spine(/^Dracula,/)).toBe(dracula);
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(async () => expect(await spine(/^Berserk 1,/)).toBe(was));
    expect(await spine(/^Berserk 3,/)).toBe('rgb(170, 17, 34)');
  });

  it('the button pressed while the picked colour is still being saved uses that colour', async () => {
    show(four);
    await opened();
    fireEvent.change(colour('Book colour'), { target: { value: '#aa1122' } });
    fireEvent.click(same().getByRole('button', { name: 'The same colours on all of Berserk' }));
    await waitFor(async () => expect(await spine(/^Berserk 1,/)).toBe('rgb(170, 17, 34)'));
  });

  it('the colours come off all of it again, and the focus is not lost when that button goes', async () => {
    show(four);
    const user = await opened();
    const was = await spine(/^Berserk 1,/);
    fireEvent.change(colour('Book colour'), { target: { value: '#aa1122' } });
    await user.click(same().getByRole('button', { name: 'The same colours on all of Berserk' }));
    await waitFor(() => expect(status()).toHaveTextContent('All of Berserk has these colours now.'));
    expect(await spine(/^Berserk 1,/)).not.toBe(was);
    await user.click(same().getByRole('button', { name: 'Take the colours off all of Berserk' }));
    await waitFor(() => expect(status()).toHaveTextContent('All of Berserk has its first colours again.'));
    expect(await spine(/^Berserk 1,/)).toBe(was);
    expect(off('Take the colours off all of Berserk')).toBeNull();
    await waitFor(() => expect(heading('Berserk 3')).toHaveFocus());
  });

  it('This whole row: also the book of another series, and off again', async () => {
    show(four);
    const user = await opened(/^Dracula,/);
    const was = await spine(/^Dracula,/);
    expect(same().queryByRole('button', { name: /all of/ })).toBeNull(); // a novel has no series
    fireEvent.change(colour('Book colour'), { target: { value: '#00aa55' } });
    await user.click(same().getByRole('button', { name: 'The same colours on this whole row' }));
    await waitFor(() => expect(status()).toHaveTextContent('All 4 books there have these colours now.'));
    for (const name of [/^Berserk 1,/, /^Berserk 3,/, /^Dracula,/]) expect(await spine(name)).toBe('rgb(0, 170, 85)');
    await user.click(same().getByRole('button', { name: 'Take the colours off this row' }));
    await waitFor(() => expect(status()).toHaveTextContent('Their own colours are off.'));
    expect(await spine(/^Dracula,/)).toBe(was);
    expect(off('Take the colours off this row')).toBeNull();
  });

  it('a book alone on its row and without a series is offered neither; on a wall shelf it says shelf', async () => {
    const lone = [item('b1', { volume: 1 }), item('d1', { type: 'Book', names: ['Dracula'] }), item('d2', { type: 'Book', names: ['Emma'] })];
    await saveRooms(db, [], [
      { id: 'c1', kind: 'bookcase', room: 'lib', x: 0, name: 'Oak' },
      { id: 'w1', kind: 'wallShelf', room: 'lib', x: 1400, y: 400, width: 300, thickness: 30, name: 'Ledge' },
      { id: placeId('b1'), kind: 'place', at: { room: 'lib', on: 'c1:s1', x: 0, pose: 'stand' } },
      { id: placeId('d1'), kind: 'place', at: { room: 'lib', on: 'w1', x: 0, pose: 'stand' } },
      { id: placeId('d2'), kind: 'place', at: { room: 'lib', on: 'w1', x: 60, pose: 'stand' } },
    ]);
    show(lone);
    await opened(/^Berserk 1,/);
    expect(inPanel().queryByRole('group', { name: 'The same colours on' })).toBeNull();
    fireEvent.pointerDown(await book(/^Emma,/));
    expect(same().getByRole('button', { name: 'The same colours on this whole shelf' })).toHaveTextContent('This whole shelf');
  });
});
