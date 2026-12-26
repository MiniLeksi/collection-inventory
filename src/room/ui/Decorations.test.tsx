// The candles, jars and the rest on the shelves, used the way the owner does (spec DD1 to DD6, package P13b).
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CollectionDb } from '../../data/db';
import { saveRooms } from '../../data/roomRepo';
import { DbContext } from '../../ui/DbContext';
import { placeId, type RoomPart } from '../parts';
import { LibraryRoom } from './LibraryRoom';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
  localStorage.clear();
});
afterEach(async () => {
  await db.delete();
});

const show = () =>
  render(
    <DbContext.Provider value={db}>
      <LibraryRoom items={[]} onOpen={() => {}} onClose={() => {}} />
    </DbContext.Provider>,
  );
const panel = () => within(screen.getByRole('complementary', { name: 'Decorate' }));
const decos = () => [...document.querySelectorAll<HTMLElement>('[data-deco]')];
const said = () => within(document.querySelector<HTMLElement>('.library')!).getByRole('status').textContent;
const left = () => parseFloat(decos()[0]!.style.left);
const flame = () => decos()[0]!.querySelector<SVGElement>('svg')!.style.getPropertyValue('--f');

async function open() {
  const user = userEvent.setup();
  show();
  await user.click(await screen.findByRole('button', { name: 'Decorate' }));
  return user;
}

async function put(user: ReturnType<typeof userEvent.setup>, name: string) {
  const before = decos().length;
  await user.click(within(panel().getByRole('group', { name: 'Put on a shelf' })).getByRole('button', { name }));
  await waitFor(() => expect(decos()).toHaveLength(before + 1));
  // It is in the room a moment before the panel shows it (B-043): wait for its panel, then go on.
  expect(await panel().findByRole('heading', { name })).toBeInTheDocument();
}

describe('decorations on the shelves', () => {
  it('DD1: fifteen to choose from; one chosen is put on a shelf near what is seen, chosen, and the room says where', async () => {
    const user = await open();
    expect(within(panel().getByRole('group', { name: 'Put on a shelf' })).getAllByRole('button')).toHaveLength(15);
    await put(user, 'Candle');
    expect(decos()[0]).toHaveAttribute('aria-pressed', 'true');
    expect(decos()[0]!.getAttribute('aria-label')).toMatch(/^Candle, .+\. Drag it, or press to change it$/);
    await waitFor(() => expect(said()).toMatch(/^Candle is on: /));
    expect(panel().getByRole('heading', { name: 'Candle' })).toBeInTheDocument();
  });

  it('DD2, DD3: the arrows and the panel move it, and Undo takes each step back', async () => {
    const user = await open();
    await put(user, 'Skull');
    const start = left();
    await user.click(panel().getByRole('button', { name: '→ Right' }));
    await waitFor(() => expect(left()).toBeGreaterThan(start));
    const after = left();
    decos()[0]!.focus();
    await user.keyboard('{ArrowLeft}');
    await waitFor(() => expect(left()).toBeLessThan(after));
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(left()).toBe(after));
  });

  it('DD8: Move it to puts it on another shelf, one Undo takes it back, and without a choice nothing happens', async () => {
    const user = await open();
    await put(user, 'Skull');
    const was = decos()[0]!.getAttribute('aria-label');
    const shelves = panel().getByRole<HTMLSelectElement>('combobox', { name: 'Move it to' });
    const move = panel().getByRole('button', { name: 'Move it' });
    await user.click(move);
    expect(decos()[0]!.getAttribute('aria-label')).toBe(was);
    expect([...shelves.options].map((o) => o.text)).not.toContain(was!.replace(/^Skull, (.+)\. Drag it.*$/, '$1')); // not where it is
    const other = shelves.options[shelves.options.length - 1]!;
    await user.selectOptions(shelves, other);
    await user.click(move);
    await waitFor(() => expect(decos()[0]!.getAttribute('aria-label')).toContain(`Skull, ${other.text}.`));
    expect(said()).toContain('It is on:');
    expect(panel().getByText(`On: ${other.text}`)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(decos()[0]!.getAttribute('aria-label')).toBe(was));
  });

  it('DD4: a flame is blown out and lit again; only candles, the candelabra and the lantern have one', async () => {
    const user = await open();
    await put(user, 'Candle');
    expect(flame()).toBe('1');
    await user.click(panel().getByRole('button', { name: 'Blow it out' }));
    await waitFor(() => expect(flame()).toBe('0'));
    await user.click(panel().getByRole('button', { name: 'Light it' }));
    await waitFor(() => expect(flame()).toBe('1'));
    await put(user, 'Skull');
    expect(panel().queryByRole('button', { name: /Blow it out|Light it/ })).not.toBeInTheDocument();
  });

  it('DD5: put away by the panel or by Delete it is gone from the room; Undo brings it back as it was', async () => {
    const user = await open();
    await put(user, 'Candle');
    await user.click(panel().getByRole('button', { name: 'Blow it out' }));
    await waitFor(() => expect(flame()).toBe('0'));
    await user.click(panel().getByRole('button', { name: 'Put it away' }));
    await waitFor(() => expect(decos()).toHaveLength(0));
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(decos()).toHaveLength(1));
    expect(flame()).toBe('0');
    decos()[0]!.focus();
    await user.keyboard('{Delete}');
    await waitFor(() => expect(decos()).toHaveLength(0));
    expect(screen.getByRole('button', { name: /^Unpack 0$/ })).toBeInTheDocument();
  });

  it('DD6: smoke rises from lit candles and stops with the Smoke switch', async () => {
    const user = await open();
    await put(user, 'Candle');
    expect(document.querySelectorAll('.puff').length).toBeGreaterThan(0);
    await user.click(within(panel().getByRole('group', { name: 'The haunting' })).getByRole('button', { name: 'Smoke' }));
    expect(document.querySelectorAll('.puff')).toHaveLength(0);
    await user.click(within(panel().getByRole('group', { name: 'The haunting' })).getByRole('button', { name: 'Smoke' }));
    await user.click(panel().getByRole('button', { name: 'Blow it out' }));
    await waitFor(() => expect(document.querySelectorAll('.puff')).toHaveLength(0));
  });

  it('DD2: what another device put there is drawn; one of a shape unknown here is left alone', async () => {
    const parts: RoomPart[] = [
      { id: 'c1', kind: 'bookcase', room: 'lib', x: 0, name: 'Oak' },
      { id: 'deco-a1', kind: 'decoration', shape: 'raven' },
      { id: placeId('deco-a1'), kind: 'place', at: { room: 'lib', on: 'c1:s1', x: 10, pose: 'stand' } },
      { id: 'deco-a2', kind: 'decoration', shape: 'a-newer-thing' },
      { id: placeId('deco-a2'), kind: 'place', at: { room: 'lib', on: 'c1:s1', x: 120, pose: 'stand' } },
    ];
    await saveRooms(db, [], parts);
    show();
    await screen.findByRole('button', { name: /^Raven, Oak/ });
    expect(decos()).toHaveLength(1);
  });
});
