import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createManga } from '../domain/item';
import { CollectionDb } from './db';
import { addItem, listItems, removeItem, restoreItem, updateItem } from './itemsRepo';

// Every test gets its own fresh in-memory database (fake-indexeddb, see src/test/setup.ts).
let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
});
afterEach(async () => {
  await db.delete();
});

const at = new Date('2026-12-15T10:00:00.000Z');
const manga = (name: string, volume: string, id: string) => createManga({ name, author: 'A', volume }, at, id);

describe('items repository', () => {
  it('starts empty', async () => {
    expect(await listItems(db)).toEqual([]);
  });

  it('stores an item and lists it back unchanged', async () => {
    const item = manga('Jujutsu Kaisen', '1', 'j1');
    await addItem(db, item);
    expect(await listItems(db)).toEqual([item]);
  });

  it('lists by name, then by volume number (2 before 10, not after)', async () => {
    await addItem(db, manga('Jujutsu Kaisen', '10', 'j10'));
    await addItem(db, manga('Chainsaw Man', '1', 'c1'));
    await addItem(db, manga('Jujutsu Kaisen', '2', 'j2'));
    expect((await listItems(db)).map((i) => i.id)).toEqual(['c1', 'j2', 'j10']);
  });

  it('removes only the chosen item', async () => {
    await addItem(db, manga('Jujutsu Kaisen', '1', 'j1'));
    await addItem(db, manga('Jujutsu Kaisen', '2', 'j2'));
    await removeItem(db, 'j1');
    expect((await listItems(db)).map((i) => i.id)).toEqual(['j2']);
  });

  it('records each add as changes, one per field, all with the same stamp (ADR 0006)', async () => {
    await addItem(db, manga('Jujutsu Kaisen', '1', 'j1'));
    const changes = await db.changes.where('itemId').equals('j1').toArray();
    expect(changes.map((c) => c.field).sort()).toEqual(['createdAt', 'creator', 'names', 'status', 'type', 'updatedAt', 'volume']);
    expect(new Set(changes.map((c) => c.stamp)).size).toBe(1);
    expect(changes.map((c) => c.seq).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('updates only the fields given, and later edits get later stamps', async () => {
    await addItem(db, manga('Jujutsu Kaisen', '1', 'j1'));
    await updateItem(db, 'j1', { volume: 2 }, new Date('2026-12-16T08:00:00.000Z'));
    expect(await listItems(db)).toEqual([{ ...manga('Jujutsu Kaisen', '2', 'j1'), updatedAt: '2026-12-16T08:00:00.000Z' }]);
    const stamps = (await db.changes.where('itemId').equals('j1').toArray()).map((c) => c.stamp).sort();
    expect(stamps[0]! < stamps[stamps.length - 1]!).toBe(true);
  });

  it('records a delete as a marker, so other devices learn about it', async () => {
    await addItem(db, manga('Jujutsu Kaisen', '1', 'j1'));
    await removeItem(db, 'j1');
    const marker = await db.changes.where('itemId').equals('j1').filter((c) => c.field === '_deleted').toArray();
    expect(marker.map((c) => c.value)).toEqual([true]);
  });

  it('keeps data between two openings of the same database (it survives a restart)', async () => {
    await addItem(db, manga('Chainsaw Man', '1', 'c1'));
    const reopened = new CollectionDb(db.name);
    expect((await listItems(reopened)).map((i) => i.id)).toEqual(['c1']);
    reopened.close();
  });
});

describe('Undo after delete (F1, decision 36)', () => {
  it('restores the item and records a newer "not deleted" change, so other devices restore it too', async () => {
    const item = manga('Jujutsu Kaisen', '1', 'j1');
    await addItem(db, item);
    await removeItem(db, 'j1');
    await restoreItem(db, item);
    expect(await listItems(db)).toEqual([item]);
    const markers = (await db.changes.where('itemId').equals('j1').toArray()).filter((c) => c.field === '_deleted').sort((a, b) => a.seq - b.seq);
    expect(markers.map((c) => c.value)).toEqual([true, false]);
  });
});
