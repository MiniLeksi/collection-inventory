// B-050: what came into this device from a backup file must reach the other devices too. Each device used to send only
// the changes made on it, and an imported change keeps the name of the device that made it.
import * as fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildBackup, importBackup, readBackup } from '../data/backup';
import { CollectionDb } from '../data/db';
import { addItem, listItems, removeItem, updateItem } from '../data/itemsRepo';
import { savePhoto } from '../data/photos';
import { loadRoom, saveRooms } from '../data/roomRepo';
import { createManga } from '../domain/item';
import { lookId } from '../room/parts';
import type { Change } from './change';
import { MemoryRemote } from './memoryRemote';
import { syncPhotos } from './photoSync';
import { mergeChanges, syncOnce } from './sync';

const open: CollectionDb[] = [];
const device = () => {
  const db = new CollectionDb(`test-${crypto.randomUUID()}`);
  open.push(db);
  return db;
};
let laptop: CollectionDb;
let phone: CollectionDb;
let old: CollectionDb;
let remote: MemoryRemote;
beforeEach(() => {
  laptop = device();
  phone = device();
  old = device(); // where the backup file comes from; it never syncs unless a test says so
  remote = new MemoryRemote();
});
afterEach(async () => {
  for (const db of open.splice(0)) await db.delete();
});

const manga = (volume: string, id: string) => createManga({ name: 'Berserk', author: 'Kentaro Miura', volume }, new Date('2026-12-15T10:00:00.000Z'), id);
const ids = async (db: CollectionDb) => (await listItems(db)).map((i) => i.id).sort();
const bring = async (from: CollectionDb, to: CollectionDb) => importBackup(to, await readBackup(await buildBackup(from)));
const sentIn = async (path: string) => (JSON.parse(await remote.read(path)) as Change[]).map((c) => c.itemId);
const changeFiles = () => remote.paths().filter((p) => p.startsWith('changes/'));

describe('B-050: imported things reach the other devices', () => {
  it('a backup imported on the laptop shows up on the phone, with its photo and its rooms', async () => {
    const cover = await savePhoto(old, { type: 'image/jpeg', data: new Uint8Array([1, 2, 3]).buffer });
    await addItem(old, { ...manga('1', 'b1'), photos: [cover] });
    await saveRooms(old, [], [{ id: lookId('b1'), kind: 'look', cloth: '#102030' }]);
    await bring(old, laptop);
    await syncOnce(laptop, remote);
    await syncPhotos(laptop, remote);
    await syncOnce(phone, remote);
    await syncPhotos(phone, remote);
    expect(await listItems(phone)).toEqual(await listItems(old));
    expect(await phone.photos.get(cover)).toBeDefined();
    expect(await loadRoom(phone)).toEqual(await loadRoom(old));
  });

  it('so do things imported before this was fixed, on a laptop that has synced many times since', async () => {
    await addItem(laptop, manga('9', 'own'));
    await syncOnce(laptop, remote);
    await addItem(old, manga('1', 'b1'));
    const changes = await old.changes.toArray();
    await laptop.transaction('rw', laptop.items, laptop.templates, laptop.roomParts, laptop.changes, laptop.meta, (tx) => mergeChanges(laptop, tx, changes));
    await laptop.meta.delete('passOn'); // as an older version left it
    await syncOnce(phone, remote);
    await syncOnce(laptop, remote);
    await syncOnce(phone, remote);
    expect(await ids(phone)).toEqual(['b1', 'own']);
  });

  it('an imported thing changed on the laptop afterwards arrives as it is now, and a deleted one stays away', async () => {
    await addItem(old, manga('1', 'b1'));
    await addItem(old, manga('2', 'b2'));
    await bring(old, laptop);
    await updateItem(laptop, 'b1', { volume: 7 });
    await removeItem(laptop, 'b2');
    await syncOnce(laptop, remote);
    await syncOnce(phone, remote);
    expect(await listItems(phone)).toEqual(await listItems(laptop));
    expect((await listItems(phone)).map((i) => i.volume)).toEqual([7]);
  });

  it('they are sent once; a second import sends only what is new, and the phone passes nothing back', async () => {
    await addItem(old, manga('1', 'b1'));
    await bring(old, laptop);
    await syncOnce(laptop, remote);
    expect(changeFiles()).toHaveLength(1);
    expect(await syncOnce(laptop, remote)).toEqual({ pushed: 0, pulled: 0 });
    expect(await syncOnce(phone, remote)).toMatchObject({ pushed: 0 });
    expect(await syncOnce(phone, remote)).toEqual({ pushed: 0, pulled: 0 });
    await bring(old, laptop); // the same file again: nothing new
    expect(await syncOnce(laptop, remote)).toEqual({ pushed: 0, pulled: 0 });
    await addItem(old, manga('2', 'b2'));
    await bring(old, laptop);
    await syncOnce(laptop, remote);
    expect(changeFiles()).toHaveLength(2);
    expect(new Set(await sentIn(changeFiles()[1]!))).toEqual(new Set(['b2']));
    await syncOnce(phone, remote);
    expect(await ids(phone)).toEqual(['b1', 'b2']);
  });

  it('what Dropbox already has from the device that made it is not sent again', async () => {
    await addItem(old, manga('1', 'b1'));
    await syncOnce(old, remote);
    await bring(old, laptop);
    expect(await syncOnce(laptop, remote)).toMatchObject({ pushed: 0 });
    expect(changeFiles()).toHaveLength(1);
  });

  it('when sending fails, they go the next time, and edits made meanwhile are not lost', async () => {
    await addItem(old, manga('1', 'b1'));
    await addItem(laptop, manga('9', 'own'));
    await bring(old, laptop);
    remote.failNextWrite = true;
    await expect(syncOnce(laptop, remote)).rejects.toThrow('network down');
    await addItem(laptop, manga('10', 'later'));
    await syncOnce(laptop, remote);
    await syncOnce(phone, remote);
    expect(await ids(phone)).toEqual(['b1', 'later', 'own']);
  });

  it('something added or imported while they are being sent goes the next time', async () => {
    await addItem(old, manga('1', 'b1'));
    await bring(old, laptop);
    const other = device();
    await addItem(other, manga('5', 'b5'));
    const write = remote.write.bind(remote);
    remote.write = async (path, content) => {
      remote.write = write;
      await addItem(laptop, manga('9', 'own'));
      await bring(other, laptop);
      return write(path, content);
    };
    await syncOnce(laptop, remote);
    await syncOnce(phone, remote);
    await syncOnce(laptop, remote);
    await syncOnce(phone, remote);
    expect(await ids(phone)).toEqual(['b1', 'b5', 'own']);
  });

  it('whatever is added, changed, imported, sent or cut off, in any order, the devices end up the same', async () => {
    const step = fc.record({ who: fc.nat(2), what: fc.constantFrom('add', 'edit', 'remove', 'import', 'sync', 'fail' as const), n: fc.nat(5) });
    await fc.assert(
      fc.asyncProperty(fc.array(step, { minLength: 3, maxLength: 14 }), async (steps) => {
        const store = new MemoryRemote();
        const all = [device(), device(), device()]; // the third one never syncs: its things only come by backup
        const [a, b, away] = all as [CollectionDb, CollectionDb, CollectionDb];
        const online = (db: CollectionDb) => (db === away ? a : db);
        const does = {
          add: (db: CollectionDb, i: number) => addItem(db, manga(String(i), `i${i}`)),
          edit: (db: CollectionDb, i: number, some = '') => some && updateItem(db, some, { volume: 100 + i }),
          remove: (db: CollectionDb, _i: number, some = '') => some && removeItem(db, some),
          import: (db: CollectionDb) => bring(away, online(db)),
          sync: (db: CollectionDb) => syncOnce(online(db), store),
          fail: async (db: CollectionDb) => {
            store.failNextWrite = true;
            await syncOnce(online(db), store).catch(() => undefined);
            store.failNextWrite = false;
          },
        };
        for (const [i, { who, what, n }] of steps.entries()) {
          const db = all[who]!;
          await does[what](db, i, (await listItems(db))[n]?.id);
        }
        for (const db of [a, b, a, b]) await syncOnce(db, store);
        const both = [await listItems(a), await listItems(b)].map((list) => list.sort((x, y) => x.id.localeCompare(y.id)));
        expect(both[1]).toEqual(both[0]);
      }),
      { numRuns: Number(process.env.RUNS ?? 25) },
    );
  }, 60_000);
});
