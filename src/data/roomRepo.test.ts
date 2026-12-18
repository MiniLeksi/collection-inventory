// Saving the rooms on one device (package P4a, ADR 0009): each edit is recorded as room changes, so it syncs and goes
// into backups, and what is stored is always what those changes rebuild.
import * as fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createItem, emptyInput } from '../domain/item';
import { isRoomKind, lookId, placeId, type RoomKind, type RoomPart } from '../room/parts';
import { materializeRoomPart } from '../sync/merge';
import { CollectionDb } from './db';
import { addItem, listItems } from './itemsRepo';
import { listTemplates } from './templatesRepo';
import { loadRoom, saveRooms } from './roomRepo';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
});
afterEach(async () => {
  await db.delete();
});

const bookcase: RoomPart = { id: 'c0', kind: 'bookcase', room: 'lib', x: 0, name: 'By the window', width: 700, rows: [{ id: 's1', height: 152, thickness: 14 }], dividers: [] };
const place = (thing: string, x: number): RoomPart => ({ id: placeId(thing), kind: 'place', at: { room: 'lib', on: 'c0:s1', x, pose: 'stand' } });
const byId = (parts: readonly RoomPart[]) => [...parts].sort((a, b) => (a.id < b.id ? -1 : 1));

/** What the change log rebuilds, part by part: the truth the table must always match. */
async function rebuilt(): Promise<RoomPart[]> {
  const changes = (await db.changes.toArray()).filter((c) => isRoomKind(c.entity));
  const ids = new Map(changes.map((c) => [c.itemId, c.entity as RoomKind]));
  return [...ids].flatMap(([id, kind]) => {
    const part = materializeRoomPart(kind, id, changes);
    return part ? [part] : [];
  });
}

describe('saving the rooms', () => {
  it('stores the parts and records them as room changes, never as item changes', async () => {
    await saveRooms(db, [], [bookcase, place('b1', 10)]);
    expect(byId(await loadRoom(db))).toEqual(byId([bookcase, place('b1', 10)]));
    const changes = await db.changes.toArray();
    expect(changes.length).toBeGreaterThan(0);
    expect(changes.every((c) => c.entity === 'bookcase' || c.entity === 'place')).toBe(true);
    expect(await listItems(db)).toEqual([]);
    expect((await listTemplates(db)).shown).toEqual([]);
  });

  it('a moved book records one change: its whole place', async () => {
    await saveRooms(db, [], [bookcase, place('b1', 10)]);
    const before = await db.changes.count();
    await saveRooms(db, [bookcase, place('b1', 10)], [bookcase, place('b1', 50)]);
    expect(await db.changes.count()).toBe(before + 1);
  });

  it('saving with nothing changed records nothing', async () => {
    await saveRooms(db, [], [bookcase]);
    const before = await db.changes.count();
    await saveRooms(db, [bookcase], [bookcase]);
    expect(await db.changes.count()).toBe(before);
  });

  it('a book taken off and put back has its place again', async () => {
    await saveRooms(db, [], [place('b1', 10)]);
    await saveRooms(db, [place('b1', 10)], []);
    expect(await loadRoom(db)).toEqual([]);
    await saveRooms(db, [], [place('b1', 30)]);
    expect(await loadRoom(db)).toEqual([place('b1', 30)]);
  });

  it('a look taken away and made again later has none of its old details', async () => {
    await saveRooms(db, [], [{ id: lookId('b1'), kind: 'look', width: 30, height: 120 }]);
    await saveRooms(db, [{ id: lookId('b1'), kind: 'look', width: 30, height: 120 }], []);
    await saveRooms(db, [], [{ id: lookId('b1'), kind: 'look', width: 44 }]);
    expect(await loadRoom(db)).toEqual([{ id: lookId('b1'), kind: 'look', width: 44 }]);
    expect(await rebuilt()).toEqual([{ id: lookId('b1'), kind: 'look', width: 44 }]);
  });

  it('does not touch the item whose place it is', async () => {
    const book = createItem({ ...emptyInput('Book'), names: ['Dune'], creator: 'Frank Herbert' }, new Date('2026-12-18T10:00:00Z'), 'b1');
    await addItem(db, book);
    await saveRooms(db, [], [place('b1', 10), { id: lookId('b1'), kind: 'look', width: 30 }]);
    expect(await listItems(db)).toEqual([book]);
  });

  it('a part that cannot be saved saves nothing at all', async () => {
    await expect(saveRooms(db, [], [bookcase, { id: 'd1', kind: 'decoration', shape: 'candle', type: 'Book' } as RoomPart])).rejects.toThrow(/detail/);
    expect(await loadRoom(db)).toEqual([]);
    expect(await db.changes.count()).toBe(0);
  });

  it('with 2,000 books, saving one move takes under 100 ms', async () => {
    const rooms: RoomPart[] = [];
    for (let i = 0; i < 2000; i++) rooms.push(place(`b${i}`, i % 600), { id: lookId(`b${i}`), kind: 'look', width: 30, height: 120 });
    await saveRooms(db, [], rooms);
    const moved = rooms.map((p) => (p.id === placeId('b7') ? place('b7', 333) : p));
    const start = performance.now();
    await saveRooms(db, rooms, moved);
    expect(performance.now() - start).toBeLessThan(100);
    expect(await loadRoom(db)).toContainEqual(place('b7', 333));
  });

  it('what is stored is always what the changes rebuild, after any run of saves (promise)', async () => {
    const step = fc.array(fc.record({ thing: fc.constantFrom('b1', 'b2', 'b3'), x: fc.integer({ min: 0, max: 600 }), keep: fc.boolean() }), { maxLength: 4 });
    await fc.assert(
      fc.asyncProperty(fc.array(step, { minLength: 1, maxLength: 5 }), async (steps) => {
        await db.roomParts.clear();
        await db.changes.clear();
        let now: RoomPart[] = [];
        for (const moves of steps) {
          const next = new Map(now.map((p) => [p.id, p]));
          for (const m of moves) {
            if (m.keep) next.set(placeId(m.thing), place(m.thing, m.x));
            else next.delete(placeId(m.thing));
          }
          await saveRooms(db, now, [...next.values()]);
          now = [...next.values()];
        }
        expect(byId(await loadRoom(db))).toEqual(byId(now));
        expect(byId(await rebuilt())).toEqual(byId(now));
      }),
      { numRuns: 25 },
    );
  });
});
