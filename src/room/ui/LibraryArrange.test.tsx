// The buttons for the chosen book and the room's own question (spec M14 and M15, package P6 stage 2), used the way
// the owner does, with the real database.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionDb } from '../../data/db';
import type { Item } from '../../domain/item';
import { DbContext } from '../../ui/DbContext';
import { ArrangeBar, REPEAT_AFTER_MS, REPEAT_EVERY_MS } from './ArrangeBar';
import { LibraryRoom } from './LibraryRoom';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
});
afterEach(async () => {
  vi.useRealTimers();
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
const book = (n: number) => screen.findByRole('button', { name: new RegExp(`^Berserk ${n},`) });
const left = (b: HTMLElement) => parseFloat(b.style.left);
const bar = () => screen.getByRole('group', { name: 'Arrange the Library' });
/** A button of the bar, or Undo and Redo on the line above it (P7a: there they never move the room). */
const button = (name: string) => (name === 'Undo' || name === 'Redo' ? screen : within(bar())).getByRole('button', { name });

describe('M14 the buttons for the chosen book', () => {
  it('with no book chosen, says how to choose one, and Undo and Redo are greyed out', async () => {
    show();
    await book(1);
    expect(bar()).toHaveTextContent('Choose a book to move it: press it, or Tab to it.');
    expect(within(bar()).queryByRole('button', { name: 'Move left' })).not.toBeInTheDocument();
    expect(button('Undo')).toBeDisabled();
    expect(button('Redo')).toBeDisabled();
  });

  it('Move right and Move left move the book Tab reached, saved; Undo and Redo take it back and bring it back', async () => {
    const user = userEvent.setup();
    show();
    const b3 = await book(3);
    const x = left(b3);
    for (const _ of ['The Library', 'The Crypt', 'The Choir', 'The Summoning', 'Unpack', 'Carpentry', 'Decorate', 'Select several', 'the plate', 'Berserk 1', 'Berserk 2', 'Berserk 3']) await user.tab();
    expect(b3).toHaveFocus();
    expect(bar()).toHaveTextContent('Berserk 3:');
    await user.click(button('Move right'));
    await waitFor(() => expect(left(screen.getByRole('button', { name: /^Berserk 3,/ }))).toBe(x + 4));
    expect(screen.getByRole('status')).toHaveTextContent('Moved.');
    await waitFor(() => expect(button('Undo')).toBeEnabled());
    await user.click(button('Undo'));
    await waitFor(() => expect(left(screen.getByRole('button', { name: /^Berserk 3,/ }))).toBe(x));
    await waitFor(() => expect(button('Redo')).toBeEnabled());
    await user.click(button('Redo'));
    await waitFor(() => expect(left(screen.getByRole('button', { name: /^Berserk 3,/ }))).toBe(x + 4));
    await user.click(button('Move left'));
    await waitFor(() => expect(left(screen.getByRole('button', { name: /^Berserk 3,/ }))).toBe(x));
  });

  it('a pressed book is chosen too, and Move left at the end of the shelf says why', async () => {
    const user = userEvent.setup();
    show();
    fireEvent.pointerDown(await book(1));
    expect(bar()).toHaveTextContent('Berserk 1:');
    await user.click(button('Move left'));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('That is the end of the shelf.'));
    expect(await db.changes.count()).toBe(0);
  });

  it('M14, M15: In the unpacking box asks first, in the room’s own question; Put it in puts it there', async () => {
    const user = userEvent.setup();
    show();
    fireEvent.pointerDown(await book(2));
    await user.click(button('In the unpacking box'));
    const asked = await screen.findByRole('alertdialog', { name: 'Put Berserk 2 in the unpacking box?' });
    await user.click(within(asked).getByRole('button', { name: 'Put it in' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Berserk 2,/ })).not.toBeInTheDocument());
    expect(screen.getByRole('status')).toHaveTextContent('It is in the unpacking box.');
    expect(bar()).toHaveTextContent('Choose a book to move it');
  });
});

describe('M15 the room’s own question', () => {
  it('has the focus on Put it in, keeps Tab between its two answers, and Esc means no, with the focus back on the book', async () => {
    const user = userEvent.setup();
    show();
    const b2 = await book(2);
    b2.focus();
    await user.keyboard('{Delete}');
    const asked = await screen.findByRole('alertdialog', { name: 'Put Berserk 2 in the unpacking box?' });
    expect(asked).toHaveAttribute('aria-modal', 'true');
    const [yes, no] = within(asked).getAllByRole('button');
    expect(yes).toHaveFocus();
    expect(yes).toHaveTextContent('Put it in');
    await user.tab();
    expect(no).toHaveFocus();
    await user.tab();
    expect(yes).toHaveFocus();
    await user.tab({ shift: true });
    expect(no).toHaveFocus();
    await user.keyboard('{Control>}z{/Control}'); // the room waits for the answer
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(b2).toHaveFocus();
    expect(await db.changes.count()).toBe(0);
    expect(screen.getByRole('status')).not.toHaveTextContent('Nothing to undo.');
  });
});

describe('M14 a Move button held down', () => {
  it(`keeps going after ${REPEAT_AFTER_MS} ms, a step every ${REPEAT_EVERY_MS} ms, and the click that ends the hold is not one more`, async () => {
    vi.useFakeTimers();
    const onStep = vi.fn(() => Promise.resolve());
    render(<ArrangeBar chosen="Berserk 1" onStep={onStep} onBox={vi.fn()} onGap={vi.fn()} room="Library" carry={{ to: 'Crypt', onCarry: vi.fn() }} />);
    const right = screen.getByRole('button', { name: 'Move right' });
    fireEvent.pointerDown(right, { button: 0 });
    await act(() => vi.advanceTimersByTimeAsync(REPEAT_AFTER_MS - 1));
    expect(onStep).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(1 + REPEAT_EVERY_MS * 3));
    expect(onStep.mock.calls).toEqual([
      [1, true],
      [1, true],
      [1, true],
    ]);
    fireEvent.pointerUp(right);
    fireEvent.click(right);
    await act(() => vi.advanceTimersByTimeAsync(REPEAT_EVERY_MS * 3));
    expect(onStep).toHaveBeenCalledTimes(3);
    fireEvent.click(right); // a plain click, or Enter: one step
    expect(onStep).toHaveBeenLastCalledWith(1, false);
  });

  it('stops when the window loses the focus, as the release then never arrives', async () => {
    vi.useFakeTimers();
    const onStep = vi.fn(() => Promise.resolve());
    render(<ArrangeBar chosen="Berserk 1" onStep={onStep} onBox={vi.fn()} onGap={vi.fn()} room="Library" carry={{ to: 'Crypt', onCarry: vi.fn() }} />);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Move right' }), { button: 0 });
    await act(() => vi.advanceTimersByTimeAsync(REPEAT_AFTER_MS + REPEAT_EVERY_MS));
    expect(onStep).toHaveBeenCalledTimes(1);
    fireEvent.blur(window);
    await act(() => vi.advanceTimersByTimeAsync(REPEAT_EVERY_MS * 5));
    expect(onStep).toHaveBeenCalledTimes(1);
  });

  it('B-042: with nothing chosen, the Crypt says to choose a figure or a Pop, not a book', () => {
    render(<ArrangeBar chosen={null} onStep={vi.fn()} onBox={vi.fn()} onGap={vi.fn()} room="Crypt" carry={{ to: 'Library', onCarry: vi.fn() }} />);
    expect(screen.getByRole('group', { name: 'Arrange the Crypt' })).toHaveTextContent('Choose a figure or a Pop to move it: press it, or Tab to it.');
  });

  it('never starts a step while the last one is still being saved', async () => {
    vi.useFakeTimers();
    let finish = () => undefined as void;
    const onStep = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    render(<ArrangeBar chosen="Berserk 1" onStep={onStep} onBox={vi.fn()} onGap={vi.fn()} room="Library" carry={{ to: 'Crypt', onCarry: vi.fn() }} />);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Move left' }), { button: 0 });
    await act(() => vi.advanceTimersByTimeAsync(REPEAT_AFTER_MS + REPEAT_EVERY_MS * 5));
    expect(onStep).toHaveBeenCalledTimes(1);
    finish();
    await act(() => vi.advanceTimersByTimeAsync(REPEAT_EVERY_MS));
    expect(onStep).toHaveBeenCalledTimes(2);
  });
});
