// The switch that brings the Library in while the new rooms are not complete (spec L1, package P5a).
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../App';
import { CollectionDb } from '../../data/db';
import { addItem } from '../../data/itemsRepo';
import { createManga } from '../../domain/item';
import { loadTryRooms } from '../../looks/roomsChoice';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await db.delete();
});

const sidebar = () => within(screen.getByRole('navigation', { name: 'Collection types' }));
const libraryTab = () => sidebar().queryByRole('button', { name: 'Library' });
const settings = () => sidebar().getByRole('button', { name: 'Settings' });
const seed = () => addItem(db, createManga({ name: 'Berserk', author: 'Kentaro Miura', volume: '1' }, new Date(), 'b1'));

describe('Try the new rooms', () => {
  it('L1: is off at first, adds Library when turned on, is kept, and takes it away when turned off', async () => {
    const user = userEvent.setup();
    const first = render(<App db={db} />);
    await screen.findByText('Your shelf is empty.');
    expect(libraryTab()).not.toBeInTheDocument();
    await user.click(settings());
    const box = screen.getByRole('checkbox', { name: 'Try the new rooms' });
    expect(box).not.toBeChecked();
    await user.click(box);
    expect(libraryTab()).toBeInTheDocument();
    first.unmount();

    render(<App db={db} />);
    expect(libraryTab()).toBeInTheDocument();
    await user.click(settings());
    await user.click(screen.getByRole('checkbox', { name: 'Try the new rooms' }));
    expect(libraryTab()).not.toBeInTheDocument();
    expect(loadTryRooms()).toBe(false);
  });

  it('L6: a book in the Library opens its details, and closing them puts the focus back on it', async () => {
    localStorage.setItem('shelf-rooms', 'on');
    await seed();
    const user = userEvent.setup();
    render(<App db={db} />);
    await user.click(libraryTab()!);
    expect(screen.getByRole('heading', { level: 2, name: 'Library' })).toBeInTheDocument();
    const book = await screen.findByRole('button', { name: /Berserk 1, By the window/ });
    await user.click(book);
    expect(screen.getByRole('heading', { name: 'Berserk, vol. 1' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close details' }));
    expect(screen.getByRole('button', { name: /Berserk 1, By the window/ })).toHaveFocus();
  });

  it('L1: the phone never shows it, even when it is on', async () => {
    localStorage.setItem('shelf-rooms', 'on');
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(max-width: 700px)', addEventListener() {}, removeEventListener() {} }));
    await seed();
    render(<App db={db} />);
    await screen.findByRole('navigation', { name: 'Pages' }).catch(() => screen.findAllByText(/Search/));
    expect(screen.queryByRole('button', { name: 'Library' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'The Library' })).not.toBeInTheDocument();
  });
});
