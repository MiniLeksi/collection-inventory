// Choosing several things and moving them together on screen (spec MT1 to MT8), with the real database. jsdom lays
// nothing out, so the wall is given a size (one pixel per room unit); e2e/together.spec.ts does it in a real browser.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionDb } from '../../data/db';
import type { Item } from '../../domain/item';
import { DbContext } from '../../ui/DbContext';
import { LibraryRoom } from './LibraryRoom';

let db: CollectionDb;
const onOpen = vi.fn();
beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
  onOpen.mockClear();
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

const item = (n: number): Item => ({ id: `b${n}`, type: 'Manga', names: ['Berserk'], volume: n, status: 'Owned', createdAt: '', updatedAt: '' });
const show = (n = 5) =>
  render(
    <DbContext.Provider value={db}>
      <LibraryRoom items={Array.from({ length: n }, (_, i) => item(i + 1))} onOpen={onOpen} onClose={vi.fn()} />
    </DbContext.Provider>,
  );
const book = (n: number) => screen.findByRole('button', { name: new RegExp(`^Berserk ${n},`) });
const bar = () => screen.getByRole('group', { name: 'Arrange the Library' });
/** What can be done with all that are chosen: the list under "3 chosen" (spec AB2). */
const openList = (n: number) => fireEvent.click(within(bar()).getByRole('button', { name: `${n} chosen` }));
const several = () => screen.getByRole('button', { name: 'Select several' });
const chosen = () => [...document.querySelectorAll<HTMLElement>('[aria-pressed="true"][data-book], [aria-pressed="true"][data-box]')].map((b) => b.dataset.book ?? b.dataset.box);
const place = (b: HTMLElement) => ({ x: parseFloat(b.style.left), y: parseFloat(b.style.top), w: parseFloat(b.style.width), h: parseFloat(b.style.height) });

function pointer(target: EventTarget, type: string, { x, y }: { x: number; y: number }) {
  const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, buttons: type === 'pointerup' ? 0 : 1 });
  Object.assign(e, { pointerId: 1, pointerType: 'mouse' });
  act(() => void target.dispatchEvent(e));
}

describe('MT1 choosing', () => {
  it('with Select several, a press adds a book or takes it out and opens nothing; pressed again, presses open books as before', async () => {
    const user = userEvent.setup();
    show();
    await book(1);
    await user.click(several());
    expect(several()).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Press the books you want to move together. Esc stops choosing.')).toBeInTheDocument();
    for (const n of [2, 4, 5, 4]) await user.click(await book(n));
    expect(chosen()).toEqual(['b2', 'b5']);
    expect(within(bar()).getByRole('button', { name: '2 chosen' })).toBeInTheDocument();
    expect(screen.getByText('2 chosen. Drag one and all go along.')).toHaveAttribute('aria-live', 'polite');
    expect(onOpen).not.toHaveBeenCalled();
    await user.click(several());
    expect(chosen()).toEqual([]);
    await user.click(await book(2));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('starts with the book chosen last; with the keyboard, Enter adds one and Esc ends it', async () => {
    const user = userEvent.setup();
    show();
    (await book(3)).focus();
    await user.click(several());
    expect(chosen()).toEqual(['b3']);
    act(() => screen.getByRole('button', { name: /^Berserk 1,/ }).focus());
    await user.keyboard('{Enter}');
    expect(chosen()).toEqual(['b1', 'b3']);
    await user.keyboard('{Escape}');
    expect(chosen()).toEqual([]);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('Ctrl and a press chooses without the button; Shift and a press, all up to that one', async () => {
    show();
    fireEvent.click(await book(1), { ctrlKey: true });
    fireEvent.click(await book(4), { shiftKey: true });
    expect(chosen()).toEqual(['b1', 'b2', 'b3', 'b4']);
    fireEvent.click(await book(2), { metaKey: true });
    expect(chosen()).toEqual(['b1', 'b3', 'b4']);
    expect(onOpen).not.toHaveBeenCalled();
  });
});

describe('MT1 quick presses', () => {
  it('several before the room is drawn again: none is lost', async () => {
    show();
    const all = await Promise.all([1, 2, 3, 4].map(book));
    act(() => all.forEach((b) => b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }))));
    expect(chosen()).toEqual(['b1', 'b2', 'b3', 'b4']);
  });
});

describe('MT2 and MT3 moving them', () => {
  it('dragged by one of them, all go along with an outline each, are saved as one change, and one Undo brings them back', async () => {
    const user = userEvent.setup();
    show();
    for (const n of [1, 2, 4]) fireEvent.click(await book(n), { ctrlKey: true });
    const before = await Promise.all([1, 2, 3, 4, 5].map(async (n) => place(await book(n))));
    const b = await book(2);
    const at = { x: before[1]!.x + 5, y: before[1]!.y + 20 };
    pointer(b, 'pointerdown', at);
    pointer(b, 'pointermove', { x: at.x + 100, y: at.y + before[1]!.h * 1.4 });
    expect(document.querySelectorAll('.drag__outline')).toHaveLength(3);
    expect(document.querySelectorAll('.drag__carried .book__body')).toHaveLength(3);
    expect(document.querySelector('.drag__carried .boxed__count')).toHaveTextContent('3');
    expect(document.querySelectorAll('.book--held')).toHaveLength(3);
    pointer(window, 'pointerup', at);
    await waitFor(() => expect(screen.getByText(/^All 3 are on: .*second shelf\.$/)).toBeInTheDocument());
    const after = await Promise.all([1, 2, 3, 4, 5].map(async (n) => place(await book(n))));
    expect(after[1]!.x).toBe(before[1]!.x + 100);
    expect([after[0]!.x, after[3]!.x]).toEqual([after[1]!.x - before[0]!.w, after[1]!.x + before[1]!.w]);
    expect([after[2], after[4]]).toEqual([before[2], before[4]]);
    expect(chosen()).toEqual([]); // moved: choosing ends
    await waitFor(() => expect(screen.getByRole('button', { name: 'Undo' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(async () => expect(await Promise.all([1, 2, 3, 4, 5].map(async (n) => place(await book(n))))).toEqual(before));
  });

  it('one that is not chosen is dragged alone, and the others stay chosen', async () => {
    show();
    for (const n of [1, 2]) fireEvent.click(await book(n), { ctrlKey: true });
    const b = await book(5);
    const { x, y, h } = place(b);
    pointer(b, 'pointerdown', { x: x + 5, y: y + 20 });
    pointer(b, 'pointermove', { x: x + 5, y: y + 20 + h * 1.4 });
    expect(document.querySelectorAll('.drag__outline')).toHaveLength(1);
    pointer(window, 'pointerup', { x: x + 5, y });
    await waitFor(() => expect(screen.getByText('Moved.')).toBeInTheDocument());
    expect(chosen()).toEqual(['b1', 'b2']);
  });

  it('onto a shelf from the list, without a mouse; the focus stays on the line', async () => {
    const user = userEvent.setup();
    show();
    for (const n of [3, 1]) fireEvent.click(await book(n), { ctrlKey: true });
    openList(2);
    const list = within(bar()).getByRole('combobox', { name: 'Put them on' });
    expect(within(bar()).getByRole('button', { name: 'Put them there' })).toBeDisabled();
    await user.selectOptions(list, within(list).getAllByRole('option', { name: /second shelf/ })[0]!);
    await user.click(within(bar()).getByRole('button', { name: 'Put them there' }));
    await waitFor(() => expect(screen.getByText(/^Both are on: .*second shelf\.$/)).toBeInTheDocument());
    expect(place(await book(3)).x - place(await book(1)).x).toBe(place(await book(1)).w);
    expect(several()).toHaveFocus();
  });
});

describe('MT6 and MT8 into the box and through the door', () => {
  it('Delete asks once for all; no keeps them chosen, yes puts all in; the arrows move none alone', async () => {
    const user = userEvent.setup();
    show();
    for (const n of [1, 2, 3]) fireEvent.click(await book(n), { ctrlKey: true });
    act(() => screen.getByRole('button', { name: /^Berserk 2,/ }).focus());
    const x = place(await book(2)).x;
    await user.keyboard('{ArrowRight}');
    expect(screen.getByText(/^Several are chosen:/)).toBeInTheDocument();
    expect(place(await book(2)).x).toBe(x);
    await user.keyboard('{Delete}');
    expect(await screen.findByText('Put these 3 in the unpacking box?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Keep them here' }));
    expect(chosen()).toHaveLength(3);
    act(() => screen.getByRole('button', { name: /^Berserk 2,/ }).focus());
    await user.keyboard('{Delete}');
    await user.click(await screen.findByRole('button', { name: 'Put them in' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Unpack 3' })).toBeInTheDocument());
  });

  it('chosen in the box, Delete never deletes them from the collection', async () => {
    const user = userEvent.setup();
    show();
    for (const n of [1, 2]) fireEvent.click(await book(n), { ctrlKey: true });
    openList(2);
    await user.click(within(bar()).getByRole('button', { name: 'In the unpacking box' }));
    await user.click(await screen.findByRole('button', { name: 'Put them in' }));
    await user.click(await screen.findByRole('button', { name: 'Unpack 2' }));
    const oneByOne = screen.queryByRole('button', { name: 'One by one' });
    if (oneByOne) await user.click(oneByOne);
    const waiting = () => [...document.querySelectorAll<HTMLElement>('[data-box]')];
    for (const b of waiting()) fireEvent.click(b, { ctrlKey: true });
    expect(chosen()).toEqual(['b1', 'b2']);
    expect(document.querySelector('.boxcard')).toBeNull();
    act(() => waiting()[0]!.focus());
    await user.keyboard('{Delete}');
    expect(await screen.findByText('They are in the unpacking box already.')).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(waiting()).toHaveLength(2);
  });

  it('through the door they are still chosen', async () => {
    const user = userEvent.setup();
    show();
    for (const n of [2, 5]) fireEvent.click(await book(n), { ctrlKey: true });
    openList(2);
    await user.click(within(bar()).getByRole('button', { name: 'Take to the Crypt' }));
    await user.click(await screen.findByRole('button', { name: 'Put them in' }));
    expect(await screen.findByRole('group', { name: 'Arrange the Crypt' })).toHaveTextContent('2 chosen');
    expect(screen.getByText(/^They are in the unpacking box, still chosen\./)).toBeInTheDocument();
  });
});
