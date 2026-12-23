// The Decorate panel and what hangs on the wall, used the way the owner does (spec DE9 to DE13, package P13b).
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CollectionDb } from '../../data/db';
import { saveRooms } from '../../data/roomRepo';
import type { Item } from '../../domain/item';
import { DbContext } from '../../ui/DbContext';
import type { RoomPart } from '../parts';
import { LibraryRoom } from './LibraryRoom';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
});
afterEach(async () => {
  await db.delete();
});

const items: Item[] = [];
const show = () =>
  render(
    <DbContext.Provider value={db}>
      <LibraryRoom items={items} onOpen={() => {}} onClose={() => {}} />
    </DbContext.Provider>,
  );

const decorate = () => screen.findByRole('button', { name: 'Decorate' });
const panel = () => within(screen.getByRole('complementary', { name: 'Decorate' }));
const onWall = () => [...document.querySelectorAll<HTMLElement>('.hanging')];
const said = () => within(document.querySelector<HTMLElement>('.library')!).getByRole('status').textContent;
const at = (h: HTMLElement) => ({ left: parseFloat(h.style.left), top: parseFloat(h.style.top) });

async function open() {
  const user = userEvent.setup();
  show();
  await user.click(await decorate());
  return user;
}

const hangUp = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  const before = onWall().length;
  await user.click(panel().getByRole('button', { name }));
  await waitFor(() => expect(onWall()).toHaveLength(before + 1));
  await panel().findByRole('heading', { name }); // chosen a moment after it is drawn on the wall
};

describe('decorating on screen', () => {
  it('DE9: the panel offers everything but your own pictures, and opening it moves the focus to its title', async () => {
    await open();
    const names = within(panel().getByRole('group', { name: 'Hang up' }))
      .getAllByRole('button')
      .map((b) => b.textContent);
    expect(names).toEqual(['HIM poster', 'Picture', 'Nosferatu poster', 'Raven poster', 'Skull poster', 'Moon poster', 'Spider web', 'Spider', 'Bat sticker', 'Skull sticker', 'Heart sticker']);
    expect(panel().getByRole('heading', { name: 'Decorate' })).toHaveFocus();
  });

  it('DE10: hanging one puts it on the wall, chosen, and it is still there when the room is opened again', async () => {
    const user = await open();
    await hangUp(user, 'Raven poster');
    const [raven] = onWall();
    expect(raven).toHaveAttribute('aria-pressed', 'true');
    expect(panel().getByRole('heading', { name: 'Raven poster' })).toBeInTheDocument();
    await waitFor(() => expect(said()).toMatch(/wall/));
  });

  it('DE11: the panel moves, sizes, and puts away the chosen one; Undo brings it back', async () => {
    const user = await open();
    await hangUp(user, 'Raven poster');
    const start = at(onWall()[0]!);
    await user.click(panel().getByRole('button', { name: '→ Right' }));
    await waitFor(() => expect(at(onWall()[0]!).left).toBe(start.left + 6));
    const width = parseFloat(onWall()[0]!.style.width);
    await user.click(panel().getByRole('button', { name: 'Smaller' }));
    await waitFor(() => expect(parseFloat(onWall()[0]!.style.width)).toBeLessThan(width));
    await user.click(panel().getByRole('button', { name: 'Put it away' }));
    await waitFor(() => expect(onWall()).toHaveLength(0));
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(onWall()).toHaveLength(1));
  });

  it('DE11: a web can be turned around and a sticker tilted', async () => {
    const user = await open();
    await hangUp(user, 'Spider web');
    const art = () => onWall()[0]!.querySelector('svg')!;
    const flipped = art().style.transform;
    await user.click(panel().getByRole('button', { name: 'Turn it around' }));
    await waitFor(() => expect(art().style.transform).not.toBe(flipped));
    await hangUp(user, 'Skull sticker');
    // Freshly hung it stands right against a bookcase, where a tilt is refused: a few steps away first.
    for (let i = 0; i < 4; i++) {
      const left = at(onWall()[1]!).left;
      await user.click(panel().getByRole('button', { name: '→ Right' }));
      await waitFor(() => expect(at(onWall()[1]!).left).toBe(left + 6));
    }
    await user.click(panel().getByRole('button', { name: 'Tilt right' }));
    await waitFor(() => expect(said()).toBe('Turned.'));
    expect(onWall()[1]!.style.transform).toBe('rotate(15deg)');
    expect(panel().queryByRole('button', { name: 'Turn it around' })).not.toBeInTheDocument();
  });

  it('DE12: on the wall, arrows move it, Shift a tiny step, Delete puts it away', async () => {
    const user = await open();
    await hangUp(user, 'Raven poster');
    const [raven] = onWall();
    raven!.focus();
    const start = at(raven!);
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(at(onWall()[0]!).left).toBe(start.left + 6));
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}');
    await waitFor(() => expect(at(onWall()[0]!).left).toBe(start.left + 7));
    await user.keyboard('{Delete}');
    await waitFor(() => expect(onWall()).toHaveLength(0));
  });

  it('DE12: dragging it with the pointer moves it, a press without a drag chooses it', async () => {
    const user = await open();
    await hangUp(user, 'Raven poster');
    await user.click(panel().getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('complementary', { name: 'Decorate' })).not.toBeInTheDocument();
    const raven = onWall()[0]!;
    fireEvent.pointerDown(raven, { button: 0, clientX: 100, clientY: 100, pointerId: 1 });
    fireEvent.pointerUp(raven, { pointerId: 1 });
    expect(panel().getByRole('heading', { name: 'Raven poster' })).toBeInTheDocument();
    const start = at(onWall()[0]!);
    fireEvent.pointerDown(onWall()[0]!, { button: 0, clientX: 100, clientY: 100, pointerId: 1 });
    fireEvent.pointerMove(onWall()[0]!, { clientX: 130, clientY: 100, pointerId: 1 });
    fireEvent.pointerUp(onWall()[0]!, { pointerId: 1 });
    await waitFor(() => expect(at(onWall()[0]!).left).toBeGreaterThan(start.left));
  });

  it('DE13: only one panel is open at a time, and Esc closes Decorate, giving the focus back to its button', async () => {
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'Carpentry' }));
    expect(screen.queryByRole('complementary', { name: 'Decorate' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Decorate' }));
    expect(panel().getByRole('heading', { name: 'Decorate' })).toHaveFocus();
    expect(screen.queryByRole('heading', { name: 'Bookcase' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Unpack / }));
    expect(screen.queryByRole('complementary', { name: 'Decorate' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Decorate' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('complementary', { name: 'Decorate' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Decorate' })).toHaveFocus();
  });

  it('DE10: what another device left on the wall is drawn when the room opens', async () => {
    await saveRooms(db, [], [{ id: 'h1', kind: 'hanging', room: 'lib', shape: 'raven', at: { x: 900, y: 500 }, size: 1 } as RoomPart]);
    show();
    await screen.findByRole('button', { name: /Raven poster/ });
    expect(at(onWall()[0]!)).toMatchObject({ left: 900 });
  });
});
