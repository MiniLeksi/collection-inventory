import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createManga } from '../domain/item';
import { CollectionDb } from './db';
import { addItem, listItems, removeItem } from './itemsRepo';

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

  it('keeps data between two openings of the same database (it survives a restart)', async () => {
    await addItem(db, manga('Chainsaw Man', '1', 'c1'));
    const reopened = new CollectionDb(db.name);
    expect((await listItems(reopened)).map((i) => i.id)).toEqual(['c1']);
    reopened.close();
  });
});
