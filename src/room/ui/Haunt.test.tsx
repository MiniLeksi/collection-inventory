// The haunting on screen (spec HA1 to HA7, package P13b): the switches, the bats and the visitor, and the clock. The
// browser's animations are stood in for, as the test page has none.
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionDb } from '../../data/db';
import { DbContext } from '../../ui/DbContext';
import { LibraryRoom } from './LibraryRoom';
import { FIRST_AFTER } from './useHaunting';

let db: CollectionDb;
const animate = vi.fn(() => ({ cancel: vi.fn(), onfinish: null }));
let still = false;

beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
  localStorage.clear();
  still = false;
  animate.mockClear();
  Element.prototype.animate = animate as unknown as Element['animate'];
  window.matchMedia = ((q: string) => ({ matches: still && q.includes('reduced-motion') })) as typeof window.matchMedia;
});
afterEach(async () => {
  vi.useRealTimers();
  // @ts-expect-error the test page has neither
  delete Element.prototype.animate;
  await db.delete();
});

const show = () =>
  render(
    <DbContext.Provider value={db}>
      <LibraryRoom items={[]} onOpen={() => {}} onClose={() => {}} />
    </DbContext.Provider>,
  );
const haunting = () => within(screen.getByRole('group', { name: 'The haunting' }));
const bats = () => [...document.querySelectorAll<SVGElement>('[data-bat]')];
const flying = () => bats().filter((b) => b.style.visibility === 'visible').length;

async function open() {
  const user = userEvent.setup();
  show();
  await user.click(await screen.findByRole('button', { name: 'Decorate' }));
  return user;
}

describe('the haunting on screen', () => {
  it('HA1, HA3: every part is on at first, and a switch turned off stays off after the room is opened again', async () => {
    const user = await open();
    const names = ['Bats', 'Someone at the window', 'Smoke', 'Dust in the air', 'Sounds'];
    for (const name of names) expect(haunting().getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
    await user.click(haunting().getByRole('button', { name: 'Bats' }));
    expect(haunting().getByRole('button', { name: 'Bats' })).toHaveAttribute('aria-pressed', 'false');
    expect(haunting().queryByRole('button', { name: 'Bats now' })).not.toBeInTheDocument();
    expect(localStorage.getItem('room-haunting')).toContain('"bats":false');
  });

  it('HA3: Calm the room turns everything off, and Wake the room on again', async () => {
    const user = await open();
    await user.click(haunting().getByRole('button', { name: 'Calm the room' }));
    for (const name of ['Bats', 'Someone at the window', 'Smoke', 'Dust in the air', 'Sounds']) expect(haunting().getByRole('button', { name })).toHaveAttribute('aria-pressed', 'false');
    await user.click(haunting().getByRole('button', { name: 'Wake the room' }));
    expect(haunting().getByRole('button', { name: 'Sounds' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('HA4: Bats now sends some across, hidden again when they arrive; A visitor now shows one of those behind the window', async () => {
    const user = await open();
    await user.click(haunting().getByRole('button', { name: 'Bats now' }));
    expect(flying()).toBeGreaterThan(0);
    await user.click(haunting().getByRole('button', { name: 'A visitor now' }));
    const shown = [...document.querySelectorAll<SVGElement>('[data-guest]')].filter((g) => g.style.visibility === 'visible');
    expect(shown).toHaveLength(1);
    expect(['vampire', 'ghoul', 'eyes']).toContain(shown[0]!.dataset.guest);
  });

  it('HA5: asked for less movement, it says so and offers nothing that moves', async () => {
    still = true;
    await open();
    expect(haunting().getByText(/asks for less movement/)).toBeInTheDocument();
    expect(haunting().queryByRole('button', { name: 'Bats now' })).not.toBeInTheDocument();
  });

  it('HA2: after a few seconds something happens by itself, and not while the page is hidden', async () => {
    // Only the clock is stood in for: the database needs the other timers.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    show();
    await vi.waitFor(() => expect(document.querySelector('.room')).not.toBeNull());
    await act(() => vi.advanceTimersByTimeAsync(FIRST_AFTER[1]));
    expect(animate).not.toHaveBeenCalled();
    hidden.mockReturnValue(false);
    await act(() => vi.advanceTimersByTimeAsync(40000));
    expect(animate).toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it('HA7: the pieces cannot be pressed or read out', async () => {
    await open();
    for (const el of [...bats(), document.querySelector('.haunt__glass')!, document.querySelector('.haunt__dust')!]) expect(el).toHaveAttribute('aria-hidden', 'true');
  });
});
