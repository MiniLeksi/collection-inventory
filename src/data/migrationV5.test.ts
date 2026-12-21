// Database version 5 (package P4a, ADR 0009) adds the rooms. Upgrading from version 4 (the live app) must keep
// everything, and must build the room parts from room changes that a version-4 app already received and stored.
import Dexie from 'dexie';
import { afterEach, expect, it } from 'vitest';
import { placeId } from '../room/parts';
import { CollectionDb } from './db';
import { listItems } from './itemsRepo';
import { loadRoom } from './roomRepo';
import { listTemplates } from './templatesRepo';

const name = `test-migration-v5-${crypto.randomUUID()}`;
afterEach(async () => {
  await Dexie.delete(name);
});

const stamp = (n: number) => `${String(n).padStart(15, '0')}:00000:OTHER`;

/** The database exactly as version 4 of the app leaves it. */
function version4() {
  const v4 = new Dexie(name);
  v4.version(1).stores({ items: 'id, type, status, createdAt' });
  v4.version(2).stores({ items: 'id, type, status, createdAt', changes: 'id, itemId, [deviceId+seq]', meta: 'key' });
  v4.version(3).stores({ photos: 'hash' });
  v4.version(4).stores({ templates: 'id' });
  return v4;
}

const changesOf = (itemId: string, fields: Record<string, unknown>, { from, entity }: { from: number; entity?: string }) =>
  Object.entries(fields).map(([field, value], i) => ({ id: `${itemId}-${field}`, itemId, ...(entity ? { entity } : {}), field, value, stamp: stamp(from), deviceId: 'OTHER', seq: from * 100 + i }));

it('RD5: keeps the items, templates, changes and photos of version 4, and builds room parts that had already arrived', async () => {
  const v4 = version4();
  const book = { id: 'b1', type: 'Book', names: ['Dune'], creator: 'Frank Herbert', status: 'Owned', createdAt: '2026-12-15T09:00:00.000Z', updatedAt: '2026-12-15T09:00:00.000Z' };
  const template = { id: 't1', name: 'Night', bg: '#102030', ink: '#f0f0f0', accent: '#c0a060', have: '#d0d0d0', miss: '#e0a0a0', body: 'atkinson', heading: 'cinzel', dim: 70, createdAt: '2026-12-17T10:00:00.000Z' };
  const bookcase = { room: 'lib', x: 0, name: 'By the window', width: 700, rows: [{ id: 's1', height: 152, thickness: 14 }], dividers: [] };
  const at = { room: 'lib', on: 'c0:s1', x: 12, pose: 'stand' };
  const { id: _b, ...bookFields } = book;
  const { id: _t, ...templateFields } = template;
  const changes = [
    ...changesOf('b1', bookFields, { from: 1 }),
    ...changesOf('t1', templateFields, { from: 2, entity: 'template' }),
    ...changesOf('c0', bookcase, { from: 3, entity: 'bookcase' }),
    ...changesOf(placeId('b1'), { at }, { from: 4, entity: 'place' }),
  ];
  await v4.table('items').add(book);
  await v4.table('templates').add(template);
  await v4.table('changes').bulkAdd(changes);
  await v4.table('meta').put({ key: 'device', value: { deviceId: 'ME', seq: 0, clock: { wall: 0, counter: 0 } } });
  await v4.table('photos').put({ hash: 'a'.repeat(64), type: 'image/jpeg', data: new Uint8Array([1, 2]).buffer });
  v4.close();

  const db = new CollectionDb(name);
  expect(await listItems(db)).toEqual([book]);
  expect((await listTemplates(db)).shown).toEqual([template]);
  expect(await db.changes.count()).toBe(changes.length);
  expect(await db.photos.count()).toBe(1);
  expect((await db.meta.get('device'))?.value).toMatchObject({ deviceId: 'ME' });
  const room = await loadRoom(db);
  expect(room).toHaveLength(2);
  expect(room).toEqual(expect.arrayContaining([{ id: 'c0', kind: 'bookcase', ...bookcase }, { id: placeId('b1'), kind: 'place', at }]));
  db.close();
});

it('upgrades an empty version 4 database', async () => {
  const v4 = version4();
  await v4.open();
  v4.close();
  const db = new CollectionDb(name);
  expect(await loadRoom(db)).toEqual([]);
  expect(db.verno).toBeGreaterThanOrEqual(5); // later versions (6: the rooms' mark, decision 162) upgrade on top
  db.close();
});
