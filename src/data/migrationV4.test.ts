// Database version 4 (decision 117) adds the own templates. Upgrading from version 3 must keep everything, and must
// build the templates from template changes that a version-3 app already received from another device and stored.
import Dexie from 'dexie';
import { afterEach, expect, it } from 'vitest';
import { CollectionDb } from './db';
import { listItems } from './itemsRepo';
import { listTemplates } from './templatesRepo';

const name = `test-migration-v4-${crypto.randomUUID()}`;
afterEach(async () => {
  await Dexie.delete(name);
});

const stamp = (n: number) => `${String(n).padStart(15, '0')}:00000:OTHER`;

it('keeps the items, changes and photos of version 3, and builds templates that had already arrived', async () => {
  // The database exactly as version 3 of the app leaves it.
  const v3 = new Dexie(name);
  v3.version(1).stores({ items: 'id, type, status, createdAt' });
  v3.version(2).stores({ items: 'id, type, status, createdAt', changes: 'id, itemId, [deviceId+seq]', meta: 'key' });
  v3.version(3).stores({ photos: 'hash' });
  const book = { id: 'b1', type: 'Book', names: ['Dune'], creator: 'Frank Herbert', status: 'Owned', createdAt: '2026-12-15T09:00:00.000Z', updatedAt: '2026-12-15T09:00:00.000Z' };
  await v3.table('items').add(book);
  const itemChanges = Object.entries(book)
    .filter(([field]) => field !== 'id')
    .map(([field, value], i) => ({ id: `ic${i}`, itemId: 'b1', field, value, stamp: stamp(1), deviceId: 'OTHER', seq: i + 1 }));
  // A template made by a newer app on another device: a version-3 app stores its changes without understanding them.
  const templateFields = { name: 'Shop at night', bg: '#102030', ink: '#f0f0f0', accent: '#c0a060', have: '#d0d0d0', miss: '#e0a0a0', body: 'atkinson', heading: 'cinzel', dim: 70, createdAt: '2026-12-17T10:00:00.000Z' };
  const templateChanges = Object.entries(templateFields).map(([field, value], i) => ({ id: `tc${i}`, itemId: 't1', entity: 'template', field, value, stamp: stamp(2), deviceId: 'OTHER', seq: 100 + i }));
  await v3.table('changes').bulkAdd([...itemChanges, ...templateChanges]);
  await v3.table('meta').put({ key: 'device', value: { deviceId: 'ME', seq: 0, clock: { wall: 0, counter: 0 } } });
  await v3.table('photos').put({ hash: 'a'.repeat(64), type: 'image/jpeg', data: new Uint8Array([1, 2]).buffer });
  v3.close();

  const db = new CollectionDb(name);
  expect(await listItems(db)).toEqual([book]);
  expect(await db.changes.count()).toBe(itemChanges.length + templateChanges.length);
  expect(await db.photos.count()).toBe(1);
  expect((await db.meta.get('device'))?.value).toMatchObject({ deviceId: 'ME' });
  expect((await listTemplates(db)).shown).toEqual([{ id: 't1', ...templateFields }]);
  db.close();
});

it('upgrades an empty version 3 database', async () => {
  const v3 = new Dexie(name);
  v3.version(1).stores({ items: 'id, type, status, createdAt' });
  v3.version(2).stores({ items: 'id, type, status, createdAt', changes: 'id, itemId, [deviceId+seq]', meta: 'key' });
  v3.version(3).stores({ photos: 'hash' });
  await v3.open();
  v3.close();

  const db = new CollectionDb(name);
  expect(await listTemplates(db)).toEqual({ shown: [], waiting: [] });
  expect(db.verno).toBeGreaterThanOrEqual(4); // later versions (5: the rooms) upgrade on top
  db.close();
});
