// Screen tests for the whole app, written from the spec's checks (spec section 3): F1, F3, F5, F13,
// plus the empty, error and saved-across-restart states. They use the app the way the owner does.
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { CollectionDb } from './data/db';
import { buildBackup } from './data/backup';
import { addItem } from './data/itemsRepo';
import { createItem, emptyInput, type ItemInput } from './domain/item';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
});
afterEach(async () => {
  await db.delete();
});

type User = ReturnType<typeof userEvent.setup>;
const seed = (patch: Partial<ItemInput>, id: string) => addItem(db, createItem({ ...emptyInput('Manga'), ...patch }, new Date(), id));
const list = () => screen.findByRole('list', { name: 'Your items' });
const card = async (name: RegExp) => within(await list()).findByRole('button', { name });

async function addManga(user: User, name: string, author: string, volume: string) {
  await user.type(screen.getByLabelText('Name'), name);
  await user.type(screen.getByLabelText('Author'), author);
  if (volume) await user.type(screen.getByLabelText(/^Volume/), volume);
  await user.click(screen.getByRole('button', { name: 'Add manga' }));
}

describe('App', () => {
  it('shows the empty state when the collection has nothing in it', async () => {
    render(<App db={db} />);
    expect(await screen.findByText('Your shelf is empty.')).toBeInTheDocument();
  });

  it('F1: given an empty collection, when I add a manga, then it appears in All and in Manga', async () => {
    const user = userEvent.setup();
    render(<App db={db} />);
    await user.click(await screen.findByRole('button', { name: 'Add your first item' }));

    await addManga(user, 'Jujutsu Kaisen', 'Gege Akutami', '1');

    expect(await card(/Jujutsu Kaisen, vol\. 1/)).toHaveTextContent('Gege Akutami');
    expect(screen.getByText('Added “Jujutsu Kaisen, vol. 1”.')).toBeInTheDocument();
    // The form clears itself, ready for the next one.
    expect(screen.getByLabelText('Name')).toHaveValue('');

    await user.click(screen.getByRole('button', { name: /^Manga/ }));
    expect(await card(/Jujutsu Kaisen, vol\. 1/)).toBeInTheDocument();
  });

  it('shows what is missing instead of saving an incomplete item', async () => {
    const user = userEvent.setup();
    render(<App db={db} />);
    // The laptop's Add button comes first; the phone's bottom bar has the other one.
    await user.click((await screen.findAllByRole('button', { name: 'Add item' }))[0]!);
    await user.click(screen.getByRole('button', { name: 'Add manga' }));

    expect(screen.getByText('Please enter a name.')).toBeInTheDocument();
    expect(screen.getByText('Please enter the author.')).toBeInTheDocument();
    expect(screen.getByText('Your shelf is empty.')).toBeInTheDocument();
  });

  it('F3: All shows every type, and each type tab shows only its own', async () => {
    await seed({ names: ['Jujutsu Kaisen'], creator: 'Gege Akutami', volume: '1' }, 'm');
    await seed({ type: 'CD', names: ['Stray Sheep'], creator: 'Kenshi Yonezu' }, 'c');
    await seed({ type: 'Figure', names: ['Satoru Gojo'], series: 'Jujutsu Kaisen' }, 'f');
    await seed({ type: 'Funko Pop', names: ['Pochita'], status: 'Wishlist' }, 'p');
    await seed({ type: 'Book', names: ['Norwegian Wood'], creator: 'Haruki Murakami' }, 'b');
    const user = userEvent.setup();
    render(<App db={db} />);

    expect(within(await list()).getAllByRole('button')).toHaveLength(5);
    expect(screen.getByRole('button', { name: 'All 5' })).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: 'CDs 1' }));
    expect(within(await list()).getAllByRole('button').map((b) => b.textContent)).toEqual([expect.stringContaining('Stray Sheep')]);

    await user.click(screen.getByRole('button', { name: 'Wishlist 1' }));
    expect(within(await list()).getAllByRole('button').map((b) => b.textContent)).toEqual([expect.stringContaining('Pochita')]);
  });

  it('F1: when I edit the volume to 2, the list shows vol. 2', async () => {
    await seed({ names: ['Jujutsu Kaisen'], creator: 'Gege Akutami', volume: '1' }, 'j1');
    const user = userEvent.setup();
    render(<App db={db} />);

    await user.click(await card(/Jujutsu Kaisen, vol\. 1/));
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const volume = screen.getByLabelText(/^Volume/);
    await user.clear(volume);
    await user.type(volume, '2');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await card(/Jujutsu Kaisen, vol\. 2/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Jujutsu Kaisen, vol. 2' })).toBeInTheDocument();
    // Only the changed field (and the edit time) was recorded, so edits on two devices merge (ADR 0006).
    const fields = (await db.changes.where('itemId').equals('j1').toArray()).map((c) => c.field);
    expect(fields.filter((f) => f === 'volume')).toHaveLength(2);
    expect(fields.filter((f) => f === 'names')).toHaveLength(1);
  });

  it('F1: when I delete an item and confirm, it is gone, and Undo brings it back', async () => {
    await seed({ names: ['Chainsaw Man'], creator: 'Tatsuki Fujimoto', volume: '1' }, 'c1');
    const user = userEvent.setup();
    const confirm = vi.fn(() => true);
    render(<App db={db} confirm={confirm} />);

    await user.click(await card(/Chainsaw Man, vol\. 1/));
    await user.click(screen.getByRole('button', { name: 'Delete' }));

    expect(confirm).toHaveBeenCalledWith('Delete "Chainsaw Man, vol. 1"?');
    expect(await screen.findByText('Your shelf is empty.')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Deleted “Chainsaw Man, vol. 1”.');

    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(await card(/Chainsaw Man, vol\. 1/)).toBeInTheDocument();
  });

  it('Undo goes away by itself after its time is up', async () => {
    await seed({ names: ['Chainsaw Man'], creator: 'Tatsuki Fujimoto' }, 'c1');
    const user = userEvent.setup();
    render(<App db={db} confirm={() => true} undoMs={50} />);
    await user.click(await card(/Chainsaw Man/));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(await screen.findByRole('button', { name: 'Undo' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument());
  });

  it('keeps the item when I cancel the delete', async () => {
    await seed({ names: ['Chainsaw Man'], creator: 'Tatsuki Fujimoto', volume: '1' }, 'c1');
    const user = userEvent.setup();
    render(<App db={db} confirm={() => false} />);
    await user.click(await card(/Chainsaw Man, vol\. 1/));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(await card(/Chainsaw Man, vol\. 1/)).toBeInTheDocument();
  });

  it('F5: given Jujutsu Kaisen exists, typing "Jujutsu Kaizen" finds it, and nonsense offers to add it', async () => {
    await seed({ names: ['Jujutsu Kaisen'], creator: 'Gege Akutami', volume: '1' }, 'j1');
    await seed({ names: ['Chainsaw Man'], creator: 'Tatsuki Fujimoto', volume: '1' }, 'c1');
    const user = userEvent.setup();
    render(<App db={db} />);
    const search = await screen.findByLabelText('Search names, series, authors');

    await user.type(search, 'Jujutsu Kaizen');
    expect(within(await list()).getAllByRole('button')).toHaveLength(1);
    expect(await card(/Jujutsu Kaisen/)).toBeInTheDocument();
    expect(screen.getByText('1 item match “Jujutsu Kaizen”')).toBeInTheDocument();

    await user.clear(search);
    await user.type(search, 'Dandadan');
    expect(await screen.findByText('Nothing matches “Dandadan”')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add it' }));
    expect(screen.getByLabelText('Name')).toHaveValue('Dandadan');
  });

  it('F13: a wishlist item shows "On wishlist · max 12 €"; Mark as bought makes it Owned and asks the price paid', async () => {
    await seed({ type: 'Funko Pop', names: ['Pochita'], series: 'Chainsaw Man', status: 'Wishlist', price: '12', photos: ['p-hash'] }, 'p');
    const user = userEvent.setup();
    render(<App db={db} />);
    await user.type(await screen.findByLabelText('Search names, series, authors'), 'pochita');

    const pochita = await card(/Pochita/);
    expect(pochita).toHaveTextContent('On wishlist · max 12 €');
    await user.click(pochita);
    await user.click(screen.getByRole('button', { name: 'Mark as bought' }));

    expect(await screen.findByText('Moved to Owned. Nice find!')).toBeInTheDocument();
    expect(await card(/Pochita/)).toHaveTextContent('Owned');
    const paid = screen.getByLabelText(/^Price paid/);
    expect(paid).toHaveValue('12');
    await user.clear(paid);
    await user.type(paid, '10,50');
    await user.click(screen.getByRole('button', { name: 'Save price' }));

    await waitFor(() => expect(screen.queryByText('Moved to Owned. Nice find!')).not.toBeInTheDocument());
    const stored = await db.items.get('p');
    expect(stored).toMatchObject({ status: 'Owned', price: 10.5, names: ['Pochita'], photos: ['p-hash'] });
  });

  it('F4: given the Manga list, filtering by publisher "Viz" shows only Viz manga, and clearing shows all again', async () => {
    await seed({ names: ['Jujutsu Kaisen'], creator: 'Gege Akutami', volume: '1', publisher: 'Viz' }, 'j1');
    await seed({ names: ['Chainsaw Man'], creator: 'Tatsuki Fujimoto', volume: '1', publisher: 'Viz' }, 'c1');
    await seed({ names: ['Attack on Titan'], creator: 'Hajime Isayama', volume: '1', publisher: 'Kodansha' }, 'a1');
    await seed({ type: 'CD', names: ['Stray Sheep'], creator: 'Kenshi Yonezu' }, 'cd');
    const user = userEvent.setup();
    render(<App db={db} />);

    await user.click(await screen.findByRole('button', { name: 'Manga 3' }));
    await user.click(screen.getByRole('button', { name: 'Filters' }));
    await user.selectOptions(screen.getByLabelText('Publisher'), 'Viz (2)');

    const titles = () => within(screen.getByRole('list', { name: 'Your items' })).getAllByRole('button').map((b) => b.textContent);
    expect(titles()).toEqual([expect.stringContaining('Chainsaw Man'), expect.stringContaining('Jujutsu Kaisen')]);
    expect(screen.getByText('2 items')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(titles()).toHaveLength(3);
  });

  it('F7 + F15: opening the series shows its manga in volume order with "Missing: 7", then its figures and Funko Pops', async () => {
    for (const v of [8, 1, 2, 3, 4, 5, 6]) await seed({ names: ['Jujutsu Kaisen', 'JJK'], creator: 'Gege Akutami', volume: String(v) }, `j${v}`);
    await seed({ type: 'Figure', names: ['Satoru Gojo'], series: 'Jujutsu Kaisen' }, 'gojo');
    await seed({ type: 'Funko Pop', names: ['Yuji Itadori'], series: 'JJK' }, 'yuji');
    await seed({ type: 'CD', names: ['Stray Sheep'], creator: 'Kenshi Yonezu' }, 'cd');
    const user = userEvent.setup();
    render(<App db={db} />);

    await user.click(await card(/Satoru Gojo/));
    await user.click(screen.getByRole('button', { name: 'Open series: Jujutsu Kaisen' }));

    expect(screen.getByRole('heading', { name: 'Jujutsu Kaisen', level: 2 })).toBeInTheDocument();
    expect(screen.getByText('7 manga · 1 figure · 1 Funko Pop')).toBeInTheDocument();
    expect(screen.getByText('Missing: 7')).toBeInTheDocument();
    const manga = within(screen.getByRole('list', { name: 'Manga in Jujutsu Kaisen' })).getAllByRole('button');
    expect(manga.map((b) => b.textContent?.match(/vol\. (\d+)/)?.[1])).toEqual(['1', '2', '3', '4', '5', '6', '8']);
    expect(within(screen.getByRole('list', { name: 'Figures in Jujutsu Kaisen' })).getByRole('button', { name: /Satoru Gojo/ })).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Funko Pops in Jujutsu Kaisen' })).getByRole('button', { name: /Yuji Itadori/ })).toBeInTheDocument();
    expect(screen.queryByText('Stray Sheep')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '← All series' }));
    const row = within(screen.getByRole('list', { name: 'All series' })).getByRole('button', { name: /Jujutsu Kaisen/ });
    expect(row).toHaveTextContent('Missing: 7');
  });

  it('a manga\'s details show the missing volumes of its series', async () => {
    for (const v of [1, 3]) await seed({ names: ['Chainsaw Man'], creator: 'Tatsuki Fujimoto', volume: String(v) }, `c${v}`);
    const user = userEvent.setup();
    render(<App db={db} />);
    await user.click(await card(/Chainsaw Man, vol\. 3/));
    expect(within(screen.getByRole('complementary', { name: 'Item details' })).getByText('Missing: 2')).toBeInTheDocument();
  });

  it('F17: Export hands over one backup file named after the day', async () => {
    await seed({ names: ['Jujutsu Kaisen'], creator: 'Gege Akutami', volume: '1' }, 'j1');
    const saveFile = vi.fn(async (_blob: Blob, _name: string) => 'downloaded' as const);
    const user = userEvent.setup();
    render(<App db={db} saveFile={saveFile} />);
    await card(/Jujutsu Kaisen/);

    await user.click(screen.getAllByRole('button', { name: 'Settings' })[0]!);
    await user.click(screen.getByRole('button', { name: 'Export backup' }));

    expect(await screen.findByText(/^Saved shelf-backup-\d{4}-\d{2}-\d{2}\.zip\./)).toBeInTheDocument();
    const [blob, name] = saveFile.mock.calls[0]!;
    expect(name).toMatch(/^shelf-backup-.*\.zip$/);
    expect(blob.size).toBeGreaterThan(100);
    expect(screen.getByText(/Automatic weekly backups need Edge or Chrome/)).toBeInTheDocument();
  });

  it('F17: importing a backup on an empty device brings everything back', async () => {
    const other = new CollectionDb(`test-${crypto.randomUUID()}`);
    await addItem(other, createItem({ ...emptyInput('Manga'), names: ['Chainsaw Man'], creator: 'Tatsuki Fujimoto', volume: '3' }, new Date(), 'c3'));
    const file = new File([await buildBackup(other, new Date('2026-12-15T10:00:00Z'))], 'shelf-backup-2026-12-15.zip', { type: 'application/zip' });
    await other.delete();
    const user = userEvent.setup();
    render(<App db={db} />);
    await screen.findByText('Your shelf is empty.');

    await user.click(screen.getAllByRole('button', { name: 'Settings' })[0]!);
    await user.upload(screen.getByLabelText('Choose a backup file'), file);
    expect(await screen.findByText('Backup from 15 December 2026: 1 item, 0 photos.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Import' }));
    expect(await screen.findByText('Imported 1 item and 0 photos.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'All 1' }));
    expect(await card(/Chainsaw Man, vol\. 3/)).toBeInTheDocument();
  });

  it('F17: a file that is not a backup is refused in plain words', async () => {
    const user = userEvent.setup();
    render(<App db={db} />);
    await user.click((await screen.findAllByRole('button', { name: 'Settings' }))[0]!);
    await user.upload(screen.getByLabelText('Choose a backup file'), new File(['hello'], 'notes.zip', { type: 'application/zip' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("This file isn't a Nevermore backup.");
  });

  describe('sync with Dropbox (slice 3b)', () => {
    /** A pretend Dropbox web server: sign-in tokens, an empty app folder, and uploads. */
    const fakeDropbox = () => {
      const uploads: string[] = [];
      const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
        if (url.endsWith('/oauth2/token')) return reply({ access_token: 'sl.A', expires_in: 14400, refresh_token: 'R' });
        if (url.endsWith('/files/list_folder')) return reply({ error_summary: 'path/not_found/' }, 409);
        if (url.endsWith('/files/upload')) {
          uploads.push(JSON.parse(new Headers(init?.headers).get('Dropbox-API-Arg')!).path);
          return reply({});
        }
        return reply({});
      });
      return { fetcher: fetcher as unknown as typeof fetch, uploads };
    };

    it('connects with a pasted code, syncs, and shows Synced; Disconnect stops it', async () => {
      await seed({ names: ['Jujutsu Kaisen'], creator: 'Gege Akutami', volume: '1' }, 'j1');
      const box = fakeDropbox();
      const open = vi.spyOn(window, 'open').mockImplementation(() => null);
      const user = userEvent.setup();
      render(<App db={db} syncFetch={box.fetcher} confirm={() => true} />);
      await card(/Jujutsu Kaisen/);
      expect(screen.queryByText(/^Synced/)).not.toBeInTheDocument();

      await user.click(screen.getAllByRole('button', { name: 'Settings' })[0]!);
      await user.click(screen.getByRole('button', { name: 'Use a code instead' }));
      expect(open).toHaveBeenCalledWith(expect.stringContaining('https://www.dropbox.com/oauth2/authorize?client_id=kjk37oeuikny6e8'), '_blank', 'noopener');
      await user.type(screen.getByLabelText('Code from Dropbox'), 'PASTED-CODE');
      await user.click(screen.getByRole('button', { name: 'Connect' }));

      expect(await screen.findByText('Dropbox is connected. Your collection now syncs by itself.')).toBeInTheDocument();
      await waitFor(() => expect(screen.getAllByText(/^Synced/).length).toBeGreaterThan(0));
      expect(box.uploads.some((p) => p.startsWith('/changes/'))).toBe(true);

      await user.click(screen.getByRole('button', { name: 'Disconnect Dropbox' }));
      expect(await screen.findByRole('button', { name: 'Connect Dropbox' })).toBeInTheDocument();
      expect(screen.queryByText(/^Synced/)).not.toBeInTheDocument();
      open.mockRestore();
    });

    it('B-007: opens on Settings with the code box when a code sign-in waits for its code', async () => {
      const { beginSignIn, prepareSignIn } = await import('./sync/dropboxAuth');
      beginSignIn(await prepareSignIn('code'), localStorage, Date.now() - 60_000);
      render(<App db={db} syncFetch={fakeDropbox().fetcher} />);
      expect(await screen.findByLabelText('Code from Dropbox')).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    });

    it('finishes connecting when Dropbox sends the browser back, and tidies the address', async () => {
      const { startSignIn } = await import('./sync/dropboxAuth');
      const url = new URL(await startSignIn('redirect', { redirectUri: 'http://localhost:3000/' }));
      window.history.pushState(null, '', `/?code=BACK&state=${url.searchParams.get('state')}`);
      const box = fakeDropbox();
      render(<App db={db} syncFetch={box.fetcher} />);

      expect(await screen.findByText('Dropbox is connected. Your collection now syncs by itself.')).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
      expect(window.location.search).toBe('');
      const body = (box.fetcher as unknown as ReturnType<typeof vi.fn>).mock.calls[0]![1].body as URLSearchParams;
      expect(body.get('code')).toBe('BACK');
    });
  });

  describe('looks (slice 7)', () => {
    const root = document.documentElement;
    const openSettings = async (user: User) => user.click((await screen.findAllByRole('button', { name: 'Settings' }))[0]!);

    it('F9: picking Gothic restyles the whole app at once, and it is remembered', async () => {
      const user = userEvent.setup();
      const { unmount } = render(<App db={db} />);
      await openSettings(user);
      await user.click(screen.getByRole('radio', { name: /Gothic/ }));
      expect(root.dataset.theme).toBe('gothic');
      expect(root.style.getPropertyValue('--c-bg')).toBe('#0f0b0d');

      unmount();
      root.removeAttribute('style');
      render(<App db={db} />);
      await openSettings(user);
      expect(screen.getByRole('radio', { name: /Gothic/ })).toBeChecked();
      expect(root.style.getPropertyValue('--c-bg')).toBe('#0f0b0d');
    });

    it('F8: Ctrl + and Ctrl − zoom in steps, the sidebar buttons too, and the zoom is remembered', async () => {
      const user = userEvent.setup();
      const { unmount } = render(<App db={db} />);
      await screen.findByText('Your shelf is empty.');
      await user.keyboard('{Control>}={/Control}');
      await user.keyboard('{Control>}={/Control}');
      expect(root.style.getPropertyValue('zoom')).toBe('1.2');
      await user.keyboard('{Control>}-{/Control}');
      expect(root.style.getPropertyValue('zoom')).toBe('1.1');
      await user.click(screen.getAllByRole('button', { name: 'Zoom in' })[0]!);
      expect(screen.getAllByRole('button', { name: /^Zoom 120 %/ })[0]).toBeInTheDocument();

      unmount();
      render(<App db={db} />);
      await screen.findByText('Your shelf is empty.');
      expect(root.style.getPropertyValue('zoom')).toBe('1.2');
      await user.keyboard('{Control>}0{/Control}');
      expect(root.style.getPropertyValue('zoom')).toBe('1');
    });

    it('F11: a font from the list is used for all text', async () => {
      const user = userEvent.setup();
      render(<App db={db} />);
      await openSettings(user);
      await user.click(screen.getByRole('radio', { name: /Comic Neue/ }));
      for (const token of ['--font-body', '--font-display', '--font-heading']) expect(root.style.getPropertyValue(token)).toContain('Comic Neue');
    });

    it('F10: a chosen picture becomes the background, and Remove brings back the theme background', async () => {
      const user = userEvent.setup();
      render(<App db={db} />);
      await openSettings(user);
      await user.upload(screen.getByLabelText('Choose a picture'), new File([new Uint8Array([1, 2, 3])], 'sky.jpg', { type: 'image/jpeg' }));
      expect(await screen.findByTestId('backdrop')).toHaveStyle({ backgroundImage: expect.stringContaining('var(--c-veil)') });
      expect(await screen.findByRole('img', { name: 'Your background picture' })).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Remove picture' }));
      await waitFor(() => expect(screen.queryByTestId('backdrop')).not.toBeInTheDocument());
      expect(screen.getByLabelText('Choose a picture')).toBeInTheDocument();
    });

    it('F12: with effects on, Mark as bought throws confetti; with Effects off, nothing moves', async () => {
      await seed({ names: ['Chainsaw Man'], creator: 'Tatsuki Fujimoto', volume: '5', status: 'Wishlist' }, 'c5');
      await seed({ names: ['Chainsaw Man'], creator: 'Tatsuki Fujimoto', volume: '6', status: 'Wishlist' }, 'c6');
      const user = userEvent.setup();
      render(<App db={db} />);
      expect(root.dataset.effects).toBe('on');
      await user.click(await card(/vol\. 5/));
      await user.click(screen.getByRole('button', { name: 'Mark as bought' }));
      await screen.findByText('Moved to Owned. Nice find!');
      expect(document.querySelector('.confetti')).not.toBeNull();
      document.querySelectorAll('.confetti').forEach((n) => n.remove());

      await openSettings(user);
      await user.click(screen.getByRole('switch', { name: 'Effects' }));
      expect(root.dataset.effects).toBe('off');
      await user.click(screen.getAllByRole('button', { name: /^All/ })[0]!);
      await user.click(await card(/vol\. 6/));
      await user.click(screen.getByRole('button', { name: 'Mark as bought' }));
      await waitFor(() => expect(screen.getAllByText('Moved to Owned. Nice find!').length).toBeGreaterThan(0));
      expect(document.querySelector('.confetti')).toBeNull();
    });
  });

  it('still shows saved items after the app is closed and opened again', async () => {
    const user = userEvent.setup();
    const first = render(<App db={db} />);
    await user.click(await screen.findByRole('button', { name: 'Add your first item' }));
    await addManga(user, 'Jujutsu Kaisen', 'Gege Akutami', '2');
    await card(/Jujutsu Kaisen, vol\. 2/);
    first.unmount();

    render(<App db={new CollectionDb(db.name)} />);
    expect(await card(/Jujutsu Kaisen, vol\. 2/)).toBeInTheDocument();
  });

  it('shows an error with a Retry button when the collection cannot be read', async () => {
    const broken = new CollectionDb(`test-${crypto.randomUUID()}`);
    vi.spyOn(broken.items, 'toArray').mockRejectedValueOnce(new Error('disk full'));
    const user = userEvent.setup();
    render(<App db={broken} />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Your collection could not be loaded.');
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.getByText('Your shelf is empty.')).toBeInTheDocument());
    await broken.delete();
  });
});
