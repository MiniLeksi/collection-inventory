// Saving the rooms on one device (package P4a, ADR 0009): each edit is recorded as room changes, so it syncs and goes
// into backups, and what is stored is always what those changes rebuild.
import * as fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createItem, emptyInput } from '../domain/item';
import { isRoomKind, lookId, placeId, type RoomKind, type RoomPart } from '../room/parts';
import { materializeRoomPart } from '../sync/merge';
import { CollectionDb, recordEntityChanges, recordManyChanges, ROOM_MARK_KEY } from './db';
import { addItem, listItems } from './itemsRepo';
import { listTemplates } from './templatesRepo';
import { loadRoom, roomStore, saveRooms } from './roomRepo';
import { parseStamp } from '../sync/clock';
import { anotherDeviceChanges } from '../room/reference/otherDevice';
import type { Steps } from '../room/undoSteps';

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

  it('RD1: a moved book records one change: its whole place', async () => {
    await saveRooms(db, [], [bookcase, place('b1', 10)]);
    const before = await db.changes.count();
    await saveRooms(db, [bookcase, place('b1', 10)], [bookcase, place('b1', 50)]);
    expect(await db.changes.count()).toBe(before + 1);
  });

  it('RD1: saving with nothing changed records nothing', async () => {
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

  it('RD4: a look taken away and made again later has none of its old details', async () => {
    await saveRooms(db, [], [{ id: lookId('b1'), kind: 'look', width: 30, height: 120 }]);
    await saveRooms(db, [{ id: lookId('b1'), kind: 'look', width: 30, height: 120 }], []);
    await saveRooms(db, [], [{ id: lookId('b1'), kind: 'look', width: 44 }]);
    expect(await loadRoom(db)).toEqual([{ id: lookId('b1'), kind: 'look', width: 44 }]);
    expect(await rebuilt()).toEqual([{ id: lookId('b1'), kind: 'look', width: 44 }]);
  });

  it('RD1: does not touch the item whose place it is', async () => {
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

  it('decision 143: recording many edits at once writes what recording them one by one writes, in the same order', async () => {
    const edits = [
      { target: { id: 'p1', entity: 'place' }, fields: { at: 1, look: 'x' } },
      { target: { id: 'p2', entity: 'place' }, fields: {} },
      { target: { id: 'p3', entity: 'bookcase' }, fields: { x: 3 } },
    ];
    const shape = (cs: Array<{ itemId: string; entity?: string; field: string; value: unknown; seq: number; stamp: string }>) => cs.map(({ itemId, entity, field, value, seq }) => ({ itemId, entity, field, value, seq }));
    await db.transaction('rw', db.changes, db.meta, async (tx) => {
      for (const e of edits) await recordEntityChanges(tx, e.target, e.fields);
    });
    const oneByOne = await db.changes.orderBy('[deviceId+seq]').toArray();
    const device = (await db.meta.get('device'))!.value as { seq: number };
    const written = await db.transaction('rw', db.changes, db.meta, (tx) => recordManyChanges(tx, edits));
    const atOnce = (await db.changes.orderBy('[deviceId+seq]').toArray()).slice(oneByOne.length);
    expect(atOnce).toEqual(written);
    expect(shape(atOnce)).toEqual(shape(oneByOne).map((c) => ({ ...c, seq: c.seq + device.seq })));
    // Each edit its own stamp, later than every one before it, as when recorded one by one.
    const stamps = [...oneByOne, ...atOnce].map((c) => c.stamp);
    expect(new Set(atOnce.map((c) => c.stamp)).size).toBe(2);
    for (let i = 1; i < stamps.length; i++) expect(stamps[i]! >= stamps[i - 1]!).toBe(true);
    expect(parseStamp(stamps.at(-1)!)).toBeTruthy();
  });

  it('decision 143: after a change the store gives the parts exactly as reading the table again would', async () => {
    await saveRooms(db, [], [bookcase, place('b1', 10), place('b2', 50), place('b9', 90)]);
    const store = roomStore(db);
    const after = [bookcase, place('b1', 20), place('b0', 5), place('b9', 90)]; // one moved, one gone, one new
    const { saved } = await store.change((s) => ({ write: { before: s.parts, after }, result: null }));
    expect(saved.parts).toEqual(await loadRoom(db));
    expect(byId(saved.parts)).toEqual(byId(after));
  });
});

describe('decision 162: the parts kept in memory while the table is unchanged', () => {
  const start = [bookcase, place('b1', 10), place('b2', 50)];
  const read = async (store: ReturnType<typeof roomStore>) => (await store.read()).parts;

  it('reading twice with nothing written in between gives the very same list, as stored', async () => {
    await saveRooms(db, [], start);
    const store = roomStore(db);
    const first = await read(store);
    expect(await read(store)).toBe(first);
    expect(first).toEqual(await loadRoom(db));
  });

  it('after a change, the next read gives the list the change gave back, as stored', async () => {
    await saveRooms(db, [], start);
    const store = roomStore(db);
    const { saved } = await store.change((s) => ({ write: { before: s.parts, after: [bookcase, place('b1', 20), place('b2', 50)] }, result: null }));
    expect(await read(store)).toBe(saved.parts);
    expect(saved.parts).toEqual(await loadRoom(db));
  });

  it("another device's change arriving by sync is read, not the copy in memory", async () => {
    await saveRooms(db, [], start);
    const store = roomStore(db);
    await store.change((s) => ({ write: { before: s.parts, after: [bookcase, place('b1', 20), place('b2', 50)] }, result: null }));
    await anotherDeviceChanges(db, placeId('b2'), () => place('b2', 80));
    expect(await read(store)).toEqual(await loadRoom(db));
    expect((await read(store)).find((p) => p.id === placeId('b2'))).toEqual(place('b2', 80));
  });

  it('a change made in another window of the app on this device is read, not the copy in memory', async () => {
    await saveRooms(db, [], start);
    const [here, there] = [roomStore(db), roomStore(db)];
    await read(here);
    await there.change((s) => ({ write: { before: s.parts, after: [bookcase, place('b1', 30)] }, result: null }));
    const seen = await here.change((s) => ({ result: s.parts }));
    expect(seen.result).toEqual(await loadRoom(db));
    expect(byId(seen.result)).toEqual(byId([bookcase, place('b1', 30)]));
  });

  it('a change that fails writes nothing, and what is read afterwards is what is stored, not what it would have made', async () => {
    await saveRooms(db, [], start);
    const store = roomStore(db);
    await read(store);
    const markBefore = (await db.meta.get(ROOM_MARK_KEY))?.value;
    const cannotBeStored = { past: [() => 1], future: [] } as unknown as Steps; // a function cannot be stored: the transaction fails
    const failing = store.change((s) => ({ write: { before: s.parts, after: [bookcase] }, steps: cannotBeStored, result: null }));
    await expect(failing).rejects.toThrow();
    expect((await db.meta.get(ROOM_MARK_KEY))?.value).toBe(markBefore);
    expect(byId(await read(store))).toEqual(byId(start));
    expect(byId(await loadRoom(db))).toEqual(byId(start));
  });

  it('every write of the rooms gives the table a new mark, by this device or by sync; adding an item does not', async () => {
    const marks = [(await db.meta.get(ROOM_MARK_KEY))?.value];
    await saveRooms(db, [], start);
    marks.push((await db.meta.get(ROOM_MARK_KEY))?.value);
    await anotherDeviceChanges(db, placeId('b1'), () => place('b1', 70));
    marks.push((await db.meta.get(ROOM_MARK_KEY))?.value);
    expect(marks.every((m) => typeof m === 'string')).toBe(true);
    expect(new Set(marks).size).toBe(3);
    await addItem(db, createItem({ ...emptyInput('Book'), names: ['Dune'], creator: 'Frank Herbert' }, new Date('2026-12-20T10:00:00Z'), 'b9'));
    expect((await db.meta.get(ROOM_MARK_KEY))?.value).toBe(marks[2]);
  });
});
