// The owner may already have items on a device from slices 1 and 2 (database version 1, before changes were
// recorded). Upgrading must keep them, and record them as changes so they can sync later.
import Dexie from 'dexie';
import { afterEach, expect, it } from 'vitest';
import { CollectionDb } from './db';
import { listItems } from './itemsRepo';

const name = `test-migration-${crypto.randomUUID()}`;
afterEach(async () => {
  await Dexie.delete(name);
});

it('keeps version 1 items and records them as changes when upgrading', async () => {
  // Build the database exactly as slices 1 and 2 left it.
  const v1 = new Dexie(name);
  v1.version(1).stores({ items: 'id, type, status, createdAt' });
  const old = {
    id: 'old-1',
    type: 'Manga',
    names: ['Chainsaw Man'],
    creator: 'Tatsuki Fujimoto',
    volume: 1,
    status: 'Owned',
    createdAt: '2026-12-15T09:00:00.000Z',
    updatedAt: '2026-12-15T09:00:00.000Z',
  };
  await v1.table('items').add(old);
  v1.close();

  const db = new CollectionDb(name);
  expect(await listItems(db)).toEqual([old]);
  const changes = await db.changes.where('itemId').equals('old-1').toArray();
  expect(changes.map((c) => c.field).sort()).toEqual(['createdAt', 'creator', 'names', 'status', 'type', 'updatedAt', 'volume']);
  const device = await db.meta.get('device');
  expect(device?.value).toMatchObject({ seq: changes.length });
  db.close();
});
