import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionDb } from '../data/db';
import { addItem, listItems } from '../data/itemsRepo';
import { savePhoto } from '../data/photos';
import { saveRooms } from '../data/roomRepo';
import { addTemplate } from '../data/templatesRepo';
import { createManga, displayTitle } from '../domain/item';
import { lookId } from '../room/parts';
import { SyncController } from './controller';
import { DropboxAuthError } from './dropboxAuth';
import { RemoteError } from './dropboxRemote';
import { MemoryRemote } from './memoryRemote';

let laptop: CollectionDb;
let phone: CollectionDb;
let remote: MemoryRemote;
const controllers: SyncController[] = [];
beforeEach(() => {
  laptop = new CollectionDb(`test-${crypto.randomUUID()}`);
  phone = new CollectionDb(`test-${crypto.randomUUID()}`);
  remote = new MemoryRemote();
});
afterEach(async () => {
  controllers.splice(0).forEach((c) => c.stop());
  vi.useRealTimers();
  await laptop.delete();
  await phone.delete();
});

const connected = (db: CollectionDb) =>
  db.meta.put({ key: 'dropbox', value: { refreshToken: 'R', accessToken: 'A', expiresAt: Date.now() + 3_600_000, connectedAt: '2026-12-15T00:00:00.000Z' } });

function make(db: CollectionDb, store = remote, onReceived = vi.fn()) {
  const c = new SyncController({ db, makeRemote: () => store, onReceived });
  controllers.push(c);
  return { c, onReceived };
}

describe('SyncController (F16)', () => {
  it('stays off and does nothing until Dropbox is connected', async () => {
    const { c } = make(laptop);
    await c.start();
    await c.syncNow();
    expect(c.getStatus()).toEqual({ kind: 'off' });
    expect(remote.paths()).toEqual([]);
  });

  it('syncs when the app opens: the phone\'s item shows on the laptop, and the screen is told to reload', async () => {
    await connected(phone);
    await connected(laptop);
    await addItem(phone, createManga({ name: 'Chainsaw Man', author: 'Tatsuki Fujimoto', volume: '1' }, new Date(), 'c1'));
    const p = make(phone);
    await p.c.start();
    expect(p.c.getStatus()).toMatchObject({ kind: 'idle', lastSyncedAt: expect.any(String) });

    const l = make(laptop);
    await l.c.start();
    expect((await listItems(laptop)).map(displayTitle)).toEqual(['Chainsaw Man, vol. 1']);
    expect(l.onReceived).toHaveBeenCalled();
  });

  it('syncs by itself shortly after a change on this device, not before', async () => {
    await connected(laptop);
    const c = new SyncController({ db: laptop, makeRemote: () => remote, soonMs: 150 });
    controllers.push(c);
    await c.start();
    await addItem(laptop, createManga({ name: 'Jujutsu Kaisen', author: 'Gege Akutami', volume: '1' }, new Date(), 'j1'));
    await new Promise((r) => setTimeout(r, 50));
    expect(remote.paths()).toEqual([]);
    await vi.waitFor(() => expect(remote.paths().some((p) => p.startsWith('changes/'))).toBe(true), { timeout: 2000 });
  });

  it('says Offline when the connection drops, keeps the last sync time, and recovers', async () => {
    await connected(laptop);
    const store = new MemoryRemote();
    const { c } = make(laptop, store);
    await c.start();
    const last = (c.getStatus() as { lastSyncedAt: string }).lastSyncedAt;
    store.list = async () => Promise.reject(new RemoteError('No internet connection.', 0, true));
    await c.syncNow();
    expect(c.getStatus()).toEqual({ kind: 'offline', lastSyncedAt: last });

    store.list = MemoryRemote.prototype.list.bind(store);
    await c.syncNow();
    expect(c.getStatus()).toMatchObject({ kind: 'idle' });
  });

  it('asks to connect again when Dropbox removed the access, and shows other problems plainly', async () => {
    await connected(laptop);
    const store = new MemoryRemote();
    const { c } = make(laptop, store);
    await c.start();
    store.list = async () => Promise.reject(new DropboxAuthError('Dropbox has disconnected Nevermore (the access was removed). Connect again in Settings.'));
    await c.syncNow();
    expect(c.getStatus()).toMatchObject({ kind: 'error', needsConnect: true, message: expect.stringContaining('Connect again') });
    store.list = async () => Promise.reject(new RemoteError('Your Dropbox is full. Free some space, then press Retry.', 507));
    await c.syncNow();
    expect(c.getStatus()).toMatchObject({ kind: 'error', needsConnect: false, message: 'Your Dropbox is full. Free some space, then press Retry.' });
  });

  it('Disconnect forgets the access here and stops syncing; the collection stays', async () => {
    await connected(laptop);
    await addItem(laptop, createManga({ name: 'Jujutsu Kaisen', author: 'Gege Akutami', volume: '1' }, new Date(), 'j1'));
    const revoke = vi.fn(async () => new Response(null));
    const c = new SyncController({ db: laptop, makeRemote: () => remote, fetch: revoke as unknown as typeof fetch });
    controllers.push(c);
    await c.start();
    await c.disconnect();
    expect(c.getStatus()).toEqual({ kind: 'off' });
    expect(await laptop.meta.get('dropbox')).toBeUndefined();
    expect(revoke).toHaveBeenCalledWith('https://api.dropboxapi.com/2/auth/token/revoke', expect.anything());
    expect(await listItems(laptop)).toHaveLength(1);
  });
});

describe('B-051: things show as soon as they are here, not only once every photo is', () => {
  /** The laptop has one thing with a photo in the pretend Dropbox; the phone has nothing yet. */
  async function oneWithPhoto() {
    await connected(laptop);
    await connected(phone);
    const cover = await savePhoto(laptop, { type: 'image/jpeg', data: new Uint8Array([5, 5]).buffer });
    await addItem(laptop, { ...createManga({ name: 'Berserk', author: 'Kentaro Miura', volume: '1' }, new Date(), 'b1'), photos: [cover] });
    await make(laptop).c.start();
    return cover;
  }

  it('tells the screen before the first photo is fetched, and again when photos came', async () => {
    const cover = await oneWithPhoto();
    const told: number[] = [];
    const p = make(phone, remote, vi.fn(() => void phone.photos.count().then((n) => told.push(n))));
    const read = remote.readBytes.bind(remote);
    remote.readBytes = async (path) => {
      expect(p.onReceived).toHaveBeenCalledTimes(1);
      return read(path);
    };
    await p.c.start();
    expect(p.c.getStatus()).toMatchObject({ kind: 'idle' });
    expect(p.onReceived).toHaveBeenCalledTimes(2);
    expect(await phone.photos.get(cover)).toBeDefined();
  });

  it('tells the screen even when the photos then fail', async () => {
    await oneWithPhoto();
    remote.readBytes = async () => Promise.reject(new RemoteError('No internet connection.', 0, true));
    const p = make(phone);
    await p.c.start();
    expect(p.c.getStatus()).toMatchObject({ kind: 'offline' });
    expect(p.onReceived).toHaveBeenCalled();
  });

  it('says nothing to the screen when nothing came', async () => {
    await oneWithPhoto();
    const p = make(phone);
    await p.c.start();
    p.onReceived.mockClear();
    await p.c.syncNow();
    expect(p.onReceived).not.toHaveBeenCalled();
  });
});

describe('SyncController and template pictures (T5)', () => {
  it('fetches the background picture of the template this device has chosen, and only that one', async () => {
    await connected(laptop);
    await connected(phone);
    const look = { bg: '#140e09', ink: '#f0e2c8', accent: '#f2b65e', have: '#e3c48f', miss: '#f2b49a', body: 'alegreya', heading: 'grenze', dim: 70 };
    const chosen = await savePhoto(laptop, { type: 'image/jpeg', data: new Uint8Array([7, 7]).buffer });
    const other = await savePhoto(laptop, { type: 'image/jpeg', data: new Uint8Array([8, 8]).buffer });
    const mine = await addTemplate(laptop, { ...look, picture: chosen });
    await addTemplate(laptop, { ...look, picture: other });
    const l = make(laptop);
    await l.c.start();

    let choice = 'crypt';
    const p = new SyncController({ db: phone, makeRemote: () => remote, chosenTemplate: () => choice });
    controllers.push(p);
    await p.start();
    expect(await phone.photos.count()).toBe(0);

    choice = mine.id;
    await p.syncNow();
    expect(await phone.photos.get(chosen)).toBeDefined();
    expect(await phone.photos.get(other)).toBeUndefined();
  });

  it('RD8: fetches the rooms\' own pictures only while this device shows the rooms, asked at each round', async () => {
    await connected(laptop);
    await connected(phone);
    const spine = await savePhoto(laptop, { type: 'image/jpeg', data: new Uint8Array([9, 9]).buffer });
    await saveRooms(laptop, [], [{ id: lookId('b1'), kind: 'look', photo: spine }]);
    const l = make(laptop);
    await l.c.start();

    let shows = false;
    const p = new SyncController({ db: phone, makeRemote: () => remote, showsRooms: () => shows });
    controllers.push(p);
    await p.start();
    expect(await phone.photos.count()).toBe(0);

    shows = true;
    await p.syncNow();
    expect(await phone.photos.get(spine)).toBeDefined();
  });
});

