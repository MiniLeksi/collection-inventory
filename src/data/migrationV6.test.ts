// Database version 6 (decision 162) adds no table: it gives the rooms' table its first mark, so that the room screen
// can keep the parts in memory from the first read on. Upgrading from version 5 must keep everything.
import Dexie from 'dexie';
import { afterEach, expect, it } from 'vitest';
import { placeId } from '../room/parts';
import { CollectionDb, ROOM_MARK_KEY } from './db';
import { loadRoom } from './roomRepo';

const name = `test-migration-v6-${crypto.randomUUID()}`;
afterEach(async () => {
  await Dexie.delete(name);
});

/** The database exactly as version 5 of the app leaves it. */
function version5() {
  const v5 = new Dexie(name);
  v5.version(1).stores({ items: 'id, type, status, createdAt' });
  v5.version(2).stores({ items: 'id, type, status, createdAt', changes: 'id, itemId, [deviceId+seq]', meta: 'key' });
  v5.version(3).stores({ photos: 'hash' });
  v5.version(4).stores({ templates: 'id' });
  v5.version(5).stores({ roomParts: 'id, kind' });
  return v5;
}

it('keeps the rooms and everything else of version 5, and marks the rooms', async () => {
  const v5 = version5();
  const part = { id: placeId('b1'), kind: 'place', at: { room: 'lib', on: 'c0:s1', x: 12, pose: 'stand' } };
  await v5.table('roomParts').put(part);
  await v5.table('items').put({ id: 'b1', type: 'Book', names: ['Dune'], status: 'Owned', createdAt: '', updatedAt: '' });
  await v5.table('meta').put({ key: 'device', value: { deviceId: 'ME', seq: 3, clock: { wall: 0, counter: 0 } } });
  v5.close();
  const db = new CollectionDb(name);
  expect(await loadRoom(db)).toEqual([part]);
  expect(await db.items.count()).toBe(1);
  expect((await db.meta.get('device'))?.value).toMatchObject({ deviceId: 'ME', seq: 3 });
  expect(typeof (await db.meta.get(ROOM_MARK_KEY))?.value).toBe('string');
  expect(db.verno).toBe(6);
  db.close();
});

it('a new database is marked from the start', async () => {
  const db = new CollectionDb(name);
  await db.open();
  expect(typeof (await db.meta.get(ROOM_MARK_KEY))?.value).toBe('string');
  db.close();
});
