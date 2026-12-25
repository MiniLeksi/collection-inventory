// The Carpentry panel and the keys on the wood, used the way the owner does, with the real database (package P7a,
// spec W1 to W9): choosing, a slider saved when let go, asking first with the room's own question, the keys on a plate
// and a wall shelf, a new bookcase chosen and given the focus, undo.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionDb } from '../../data/db';
import type { Item } from '../../domain/item';
import { DbContext } from '../../ui/DbContext';
import { LibraryRoom } from './LibraryRoom';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
});
afterEach(async () => {
  vi.restoreAllMocks();
  await db.delete();
});

const item = (id: string, volume: number): Item => ({ id, type: 'Manga', names: ['Berserk'], volume, status: 'Owned', createdAt: '', updatedAt: '' });
const three = [item('b1', 1), item('b2', 2), item('b3', 3)];
const show = () =>
  render(
    <DbContext.Provider value={db}>
      <LibraryRoom items={three} onOpen={vi.fn()} onClose={vi.fn()} />
    </DbContext.Provider>,
  );
const plate = (name: string) => screen.findByRole('button', { name: `${name}, bookcase. Change it` });
const panel = () => document.querySelector<HTMLElement>('.wood')!; // a region named by its heading
const inPanel = () => within(panel());
const stored = async (id: string) => (await db.roomParts.toArray()).find((p) => p.id === id);
const status = () => screen.getByRole('status');

describe('W1 choosing the wood', () => {
  it('pressing a plate opens its panel; Carpentry lists the bookcases; Close shuts it and gives the focus back', async () => {
    const user = userEvent.setup();
    show();
    await user.click(await plate('Late nights'));
    expect(inPanel().getByRole('heading', { name: 'Bookcase' })).toBeInTheDocument();
    expect(inPanel().getByRole('textbox', { name: 'Name' })).toHaveValue('Late nights');
    expect(await plate('Late nights')).toHaveAttribute('aria-current', 'true');
    await user.click(inPanel().getByRole('button', { name: 'Close' }));
    expect(document.querySelector('.wood')).toBeNull();
    expect(screen.getByRole('button', { name: 'Carpentry' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Carpentry' }));
    expect(screen.getByRole('button', { name: 'Carpentry' })).toHaveAttribute('aria-expanded', 'true');
    const cases = within(inPanel().getByRole('group', { name: 'Change a bookcase' }));
    expect(cases.getAllByRole('button').map((b) => b.textContent)).toEqual(['By the window', 'Late nights', 'By the door']);
    await user.click(cases.getByRole('button', { name: 'By the door' }));
    expect(inPanel().getByRole('heading', { name: 'Bookcase' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(document.querySelector('.wood')).toBeNull();
    expect(await db.changes.count()).toBe(0); // choosing saves nothing
  });

  it('a row is chosen from its bookcase, and Bookcase goes back', async () => {
    const user = userEvent.setup();
    show();
    await user.click(await plate('By the window'));
    const rows = within(inPanel().getByRole('group', { name: 'Rows' }));
    await user.click(rows.getByRole('button', { name: 'Top shelf, 3 things' }));
    expect(inPanel().getByRole('heading', { name: 'Top shelf' })).toHaveFocus();
    expect(inPanel().getByText('In By the window. 3 things on it.')).toBeInTheDocument();
    await user.click(inPanel().getByRole('button', { name: 'Bookcase' }));
    expect(inPanel().getByRole('heading', { name: 'Bookcase' })).toBeInTheDocument();
  });
});

describe('W2, W9 a slider saves when let go, and Undo takes it back', () => {
  it('Width: saved on change, said, and undone', async () => {
    const user = userEvent.setup();
    show();
    await user.click(await plate('By the door'));
    const width = inPanel().getByRole('slider', { name: /Width/ });
    expect(width).toHaveValue('700');
    fireEvent.input(width, { target: { value: '900' } });
    expect(inPanel().getByText('145.7 cm')).toBeInTheDocument(); // it shows what it would be at once
    await new Promise((r) => setTimeout(r, 100)); // a save would be written by now
    expect(await db.changes.count()).toBe(0); // moving it saves nothing yet
    fireEvent.change(width, { target: { value: '900' } });
    await waitFor(async () => expect((await stored('c3'))?.width).toBe(900));
    expect(inPanel().getByRole('slider', { name: /Width/ })).toHaveValue('900');
    expect(inPanel().getByText('145.7 cm')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(inPanel().getByRole('slider', { name: /Width/ })).toHaveValue('700'));
  });

  it('a refused change says why and the slider goes back to what is stored', async () => {
    show();
    await userEvent.setup().click(await plate('By the window'));
    const height = inPanel().getByRole('slider', { name: /Height/ });
    const was = (height as HTMLInputElement).value;
    fireEvent.change(height, { target: { value: '220' } }); // lower than the books on it allow
    await waitFor(() => expect(status()).toHaveTextContent('That is as far as it goes with what stands on it.'));
    // As far as it goes is a change; then asking the same again is refused, and the slider shows what is stored.
    const now = (inPanel().getByRole('slider', { name: /Height/ }) as HTMLInputElement).value;
    expect(Number(now)).toBeLessThan(Number(was));
    fireEvent.change(inPanel().getByRole('slider', { name: /Height/ }), { target: { value: '220' } });
    await waitFor(() => expect(status()).toHaveTextContent('Lower than this, things would not fit between the shelves.'));
    await waitFor(() => expect(inPanel().getByRole('slider', { name: /Height/ })).toHaveValue(now));
  });
});

describe('B-023 saving from the panel keeps the keyboard where it was', () => {
  it('a slider saved with an arrow key keeps the focus, and so does a name saved with Enter', async () => {
    const user = userEvent.setup();
    show();
    await user.click(await plate('By the door'));
    const width = inPanel().getByRole('slider', { name: /Width/ });
    act(() => width.focus());
    fireEvent.change(width, { target: { value: '701' } }); // what one press of → does
    await waitFor(async () => expect((await stored('c3'))?.width).toBe(701));
    await waitFor(() => expect(inPanel().getByRole('slider', { name: /Width/ })).toHaveFocus());
    const name = inPanel().getByRole('textbox', { name: 'Name' });
    await user.clear(name);
    await user.type(name, 'Mine{Enter}');
    await waitFor(() => expect(status()).toHaveTextContent('Renamed.'));
    expect(inPanel().getByRole('textbox', { name: 'Name' })).toHaveFocus();
  });
});

describe('B-024 a name typed in the panel', () => {
  it('is saved for its own bookcase when another one is pressed before the field is left', async () => {
    const user = userEvent.setup();
    show();
    await user.click(await plate('By the door'));
    const name = inPanel().getByRole('textbox', { name: 'Name' });
    await user.clear(name);
    await user.type(name, 'Mine');
    fireEvent.pointerDown(await plate('Late nights')); // the panel shows the other one before the field loses the focus
    await waitFor(async () => expect((await stored('c3'))?.name).toBe('Mine'));
    expect((await stored('c2'))?.name).toBe('Late nights');
    expect(inPanel().getByRole('textbox', { name: 'Name' })).toHaveValue('Late nights');
  });
});

describe('W8 asking first, in the room’s own question', () => {
  it('Take out a row with books: Keep it changes nothing; Take it out puts them in the box', async () => {
    const user = userEvent.setup();
    show();
    await user.click(await plate('By the window'));
    await user.click(inPanel().getByRole('button', { name: 'Take out the top shelf' }));
    const question = await screen.findByRole('alertdialog');
    expect(question).toHaveTextContent('Take out the top shelf? The 3 things on it go in the unpacking box.');
    await user.click(within(question).getByRole('button', { name: 'Keep it' }));
    expect(await db.changes.count()).toBe(0);
    await user.click(inPanel().getByRole('button', { name: 'Take out the top shelf' }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Take it out' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Unpack 3' })).toBeInTheDocument());
    expect(status()).toHaveTextContent('That row is gone, so the bookcase is lower.');
  });
});

describe('W7 the keys on the wood', () => {
  it('→ on a plate moves the bookcase 6 units, Shift → 1; Delete asks before taking it away', async () => {
    const user = userEvent.setup();
    show();
    const p = await plate('By the door');
    act(() => p.focus());
    await user.keyboard('{ArrowLeft}');
    await waitFor(async () => expect((await stored('c3'))?.x).toBe(2420 - 6));
    await user.keyboard('{Shift>}{ArrowLeft}{/Shift}');
    await waitFor(async () => expect((await stored('c3'))?.x).toBe(2420 - 7));
    expect(p).toHaveFocus();
    await user.keyboard('{Delete}');
    await waitFor(async () => expect(await stored('c3')).toBeUndefined()); // empty: it goes without asking
    expect(screen.queryByRole('alertdialog')).toBeNull();
    act(() => screen.getByRole('button', { name: 'By the window, bookcase. Change it' }).focus());
    await user.keyboard('{Delete}');
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Take “By the window” away? The 3 things on it go in the unpacking box.');
  });

  it('a new wall shelf is chosen and has the focus; the arrows move it, Delete puts it away', async () => {
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByRole('button', { name: 'Carpentry' }));
    await user.click(inPanel().getByRole('button', { name: 'Add a wall shelf' }));
    const shelf = await screen.findByRole('button', { name: 'Wall shelf 1. Change it' });
    await waitFor(() => expect(shelf).toHaveFocus());
    expect(inPanel().getByRole('heading', { name: 'Wall shelf' })).toBeInTheDocument();
    const id = shelf.dataset.shelf!;
    expect(id).toMatch(/^shelf-[0-9a-z]{8}-1$/);
    const { x, y } = (await stored(id))!;
    await user.keyboard('{ArrowUp}');
    await waitFor(async () => expect((await stored(id))?.y).toBe((y as number) - 6));
    await user.keyboard('{ArrowRight}');
    await waitFor(async () => expect((await stored(id))?.x).toBe((x as number) + 6));
    await user.keyboard('{Delete}');
    await waitFor(async () => expect(await stored(id)).toBeUndefined());
  });
});

describe('W2, W6, W10 adding wood and a gap', () => {
  it('Add a bookcase: named with this device’s mark, chosen, its plate given the focus', async () => {
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByRole('button', { name: 'Carpentry' }));
    await user.click(inPanel().getByRole('button', { name: 'Add a bookcase' }));
    const p = await plate('New bookcase');
    await waitFor(() => expect(p).toHaveFocus());
    expect(p.dataset.bookcase).toMatch(/^case-[0-9a-z]{8}-1$/);
    expect(inPanel().getByRole('textbox', { name: 'Name' })).toHaveValue('New bookcase');
    const name = inPanel().getByRole('textbox', { name: 'Name' });
    await user.clear(name);
    await user.type(name, 'Mine{Enter}');
    await waitFor(() => expect(status()).toHaveTextContent('Renamed.'));
    expect(await plate('Mine')).toBeInTheDocument();
  });

  it('B-021: the panel closed while a new bookcase is still being saved stays closed', async () => {
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByRole('button', { name: 'Carpentry' }));
    fireEvent.click(inPanel().getByRole('button', { name: 'Add a bookcase' }));
    fireEvent.click(inPanel().getByRole('button', { name: 'Close' })); // at once, before the save has finished
    await waitFor(() => expect(status()).toHaveTextContent(/^Four empty shelves/));
    expect(await plate('New bookcase')).toBeInTheDocument(); // it was added all the same
    expect(document.querySelector('.wood')).toBeNull();
  });

  it('Add a row at the top of a bookcase: the new row is there with nothing on it', async () => {
    const user = userEvent.setup();
    show();
    await user.click(await plate('Late nights'));
    await user.click(inPanel().getByRole('button', { name: 'Add a row at the top' }));
    await waitFor(() => expect(within(inPanel().getByRole('group', { name: 'Rows' })).getAllByRole('button', { name: /shelf, / })).toHaveLength(5));
    expect(status()).toHaveTextContent('A new empty row, at the top.');
  });

  it('Make a gap after it opens a gap after the chosen book', async () => {
    const user = userEvent.setup();
    show();
    const b1 = await screen.findByRole('button', { name: /^Berserk 1,/ });
    const b2x = parseFloat((await screen.findByRole('button', { name: /^Berserk 2,/ })).style.left);
    fireEvent.pointerDown(b1);
    await user.click(screen.getByRole('button', { name: 'This book' }));
    await user.click(screen.getByRole('button', { name: 'Make a gap after it' }));
    await waitFor(() => expect(parseFloat(screen.getByRole('button', { name: /^Berserk 2,/ }).style.left)).toBe(b2x + 34));
  });
});
