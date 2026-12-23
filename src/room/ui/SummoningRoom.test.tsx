// The Summoning on screen, used the way the owner does (package P12, spec SU1 to SU6): reached from the rooms bar,
// a name called, a thing pressed and gone to, and the name kept in the other rooms until it is cleared.
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionDb } from '../../data/db';
import type { Item, ItemType } from '../../domain/item';
import { DbContext } from '../../ui/DbContext';
import { LibraryRoom } from './LibraryRoom';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }));
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await db.delete();
});

const item = (id: string, type: ItemType, { name = id, ...patch }: Partial<Item> & { name?: string } = {}): Item => ({ id, type, names: [name], status: 'Owned', createdAt: id, updatedAt: id, ...patch });
const items = [
  item('b1', 'Manga', { name: 'Berserk', volume: 1, creator: 'Kentaro Miura' }),
  item('b2', 'Manga', { name: 'Berserk', volume: 2, creator: 'Kentaro Miura' }),
  item('b3', 'Manga', { name: 'Berserk', volume: 3, creator: 'Kentaro Miura', status: 'Wishlist' }),
  item('f1', 'Figure', { name: 'Guts', series: 'Berserk' }),
  item('c1', 'CD', { name: 'Berserk Soundtrack', creator: 'Susumu Hirasawa' }),
  item('c2', 'CD', { name: 'Dark Light', creator: 'HIM' }),
  item('c3', 'CD', { name: 'Venus Doom', creator: 'HIM' }),
];

const rooms = () => within(screen.getByRole('navigation', { name: 'Rooms' }));
async function summoning() {
  const user = userEvent.setup();
  render(
    <DbContext.Provider value={db}>
      <LibraryRoom items={items} onOpen={vi.fn()} onClose={vi.fn()} />
    </DbContext.Provider>,
  );
  await user.click(within(await screen.findByRole('navigation', { name: 'Rooms' })).getByRole('button', { name: 'The Summoning' }));
  const field = await screen.findByRole('searchbox', { name: 'Call a name' });
  return { user, field };
}
const called = () => [...document.querySelectorAll<HTMLElement>('[data-summoned]')].map((b) => b.dataset.summoned);
const thing = (id: string) => document.querySelector<HTMLElement>(`[data-summoned="${id}"]`)!;

describe('the Summoning on screen', () => {
  it('SU1: it opens empty, with the field focused and names to call; one press calls it', async () => {
    const { user, field } = await summoning();
    expect(field).toHaveFocus();
    expect(called()).toEqual([]);
    expect(rooms().getByRole('button', { name: 'The Summoning' })).toHaveAttribute('aria-current', 'page');
    await user.click(await screen.findByRole('button', { name: 'Berserk' }));
    expect(called()).toEqual(['b1', 'b2', 'b3', 'c1', 'f1']);
    expect(field).toHaveValue('Berserk');
    await user.click(rooms().getByRole('button', { name: 'The Library' }));
    expect(await screen.findByText('Looking for “Berserk”')).toBeInTheDocument(); // a name picked is kept like a typed one
  });

  it('SU2 to SU4: a typed name brings everything of it after a pause, with what I have; a wished one is marked', async () => {
    const { user, field } = await summoning();
    await user.type(field, 'berserk');
    await waitFor(() => expect(called()).toHaveLength(5));
    expect(screen.getByText('You have 2 of 3 volumes, 1 CD and 1 figure. Missing: volume 3.')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Books' })).toContainElement(thing('b1'));
    expect(screen.getByRole('group', { name: 'Figures and Funko Pops' })).toContainElement(thing('f1'));
    expect(thing('b3')).toHaveAccessibleName(/You do not have it\.$/);
    expect(thing('b3')).toHaveClass('hall__thing--wished');
    await user.clear(field);
    await user.type(field, 'nothing at all');
    expect(await screen.findByText('Nothing called “nothing at all”')).toBeInTheDocument();
  });

  it('SU5: a press tells where it stands; Esc shuts the card and the focus goes back', async () => {
    const { user, field } = await summoning();
    await user.type(field, 'berserk');
    await waitFor(() => expect(called()).toHaveLength(5));
    await user.click(thing('b1'));
    const card = screen.getByRole('complementary', { name: 'Berserk, volume 1' });
    expect(within(card).getByText('Kentaro Miura')).toBeInTheDocument();
    expect(within(card).getByRole('status')).toHaveTextContent(/^In the Library, on .+\.$/);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    await waitFor(() => expect(thing('b1')).toHaveFocus());
    await user.click(thing('b3'));
    expect(within(screen.getByRole('complementary')).getByRole('status')).toHaveTextContent('On your wish list; it has no place.');
    expect(within(screen.getByRole('complementary')).queryByRole('button', { name: 'Go to it' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  });

  it('SU5, SU6: Go to it opens the room on the thing, the name stays and its things glow, and Clear ends that', async () => {
    const { user, field } = await summoning();
    await user.type(field, 'berserk');
    await waitFor(() => expect(called()).toHaveLength(5));
    await user.click(thing('b2'));
    await user.click(screen.getByRole('button', { name: 'Go to it' }));
    await screen.findByRole('region', { name: 'The Library' });
    await waitFor(() => expect(document.querySelector('[data-book="b2"]')).toHaveFocus());
    expect(screen.getByText('Looking for “berserk”')).toBeInTheDocument();
    expect(document.querySelector('[data-book="b1"]')).toHaveClass('book--called');
    await user.click(rooms().getByRole('button', { name: 'The Crypt' }));
    await screen.findByRole('region', { name: 'The Crypt' });
    await waitFor(() => expect(document.querySelector('[data-book="f1"]')).toHaveClass('book--called'));
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.queryByText(/Looking for/)).not.toBeInTheDocument();
    expect(document.querySelector('.book--called')).toBeNull();
  });

  it('SU6: a name typed and the room left at once is kept all the same', async () => {
    const { user, field } = await summoning();
    await user.type(field, 'gojo');
    await user.click(rooms().getByRole('button', { name: 'The Crypt' }));
    expect(await screen.findByText('Looking for “gojo”')).toBeInTheDocument();
  });

  it('SU2: Enter calls the name at once', async () => {
    const { user, field } = await summoning();
    await user.type(field, 'dark light{Enter}');
    expect(called()).toEqual(['c2']);
  });

  it('SU1, SU6: the next visit is empty and ends the search', async () => {
    const { user, field } = await summoning();
    await user.type(field, 'berserk');
    await waitFor(() => expect(called()).toHaveLength(5));
    await user.click(rooms().getByRole('button', { name: 'The Library' }));
    expect(await screen.findByText('Looking for “berserk”')).toBeInTheDocument(); // the Library may still be opening
    await user.click(within(await screen.findByRole('navigation', { name: 'Rooms' })).getByRole('button', { name: 'The Summoning' }));
    expect(await screen.findByRole('searchbox', { name: 'Call a name' })).toHaveValue('');
    expect(called()).toEqual([]);
    expect(screen.queryByText(/Looking for/)).not.toBeInTheDocument();
    await user.click(rooms().getByRole('button', { name: 'The Library' }));
    await screen.findByRole('region', { name: 'The Library' });
    expect(screen.queryByText(/Looking for/)).not.toBeInTheDocument();
  });

  it('SU5, SU6: in the Choir the CD gone to faces me, opened; Next one turns to the next CD called', async () => {
    const { user, field } = await summoning();
    await user.type(field, 'him');
    await waitFor(() => expect(called()).toEqual(['c2', 'c3']));
    await user.click(thing('c3'));
    await user.click(screen.getByRole('button', { name: 'Go to it' }));
    expect(await screen.findByRole('group', { name: 'Venus Doom, opened' })).toBeInTheDocument();
    expect(document.querySelector('[data-cd="c2"]')).toHaveClass('cd--called');
    expect(document.querySelector('[data-cd="c1"]')).not.toHaveClass('cd--called');
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Next one' }));
    await waitFor(() => expect([...document.querySelectorAll('[data-caps] b')].map((b) => b.textContent)).toContain('Dark Light'));
  });
});
