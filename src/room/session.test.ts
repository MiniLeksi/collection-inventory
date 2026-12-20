// The Library's state layer with the real database (package P6, spec M1 to M8): saving the first arrangement, only
// what changed, undo and redo that survive a reopen, a failed save, quick presses, and another device's changes.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionDb } from '../data/db';
import { addItem } from '../data/itemsRepo';
import { ROOM_UNDO_KEY, roomStore, saveRooms } from '../data/roomRepo';
import type { Item } from '../domain/item';
import { NOTHING_TO_REDO, NOTHING_TO_UNDO, PUT_BACK, REDO_CHANGED_SINCE, TURN_BLOCKED, UNDO_CHANGED_SINCE } from './editing';
import { libraryHome, libraryOf } from './library';
import { intoBox, NOT_THERE, stepAlong } from './moving';
import { placeId, type RoomPart } from './parts';
import { anotherDeviceChanges } from './reference/otherDevice';
import { RoomSession, SAVE_FAILED, type RoomStore } from './session';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`session-${crypto.randomUUID()}`);
});
afterEach(async () => {
  vi.restoreAllMocks();
  await db.delete();
});

const item = (id: string, volume: number): Item => ({ id, type: 'Manga', names: ['Berserk'], volume, status: 'Owned', createdAt: '', updatedAt: '' });
const three = [item('b1', 1), item('b2', 2), item('b3', 3)];

async function opened(items: readonly Item[] = three, store: RoomStore = roomStore(db)): Promise<RoomSession> {
  const session = new RoomSession(store, (parts) => libraryHome(items, parts));
  await session.open();
  return session;
}

const stored = () => db.roomParts.toArray();
const placeOf = (parts: readonly RoomPart[], id: string) => (parts.find((p) => p.id === placeId(id))?.at as { on: string; x: number } | undefined) ?? null;
/** Where each book stands, as the screen shows it from the stored parts. */
const picture = async (items: readonly Item[] = three) => Object.fromEntries(libraryOf(items, await stored()).things.map((t) => [t.id, [t.spot.on, t.spot.x]]));
const right = (id: string) => stepAlong({ id, d: 1, held: false });
const left = (id: string) => stepAlong({ id, d: -1, held: false });
const parts = (session: RoomSession) => (session.current.kind === 'open' ? session.current.parts : null);

describe('M1 the first change saves the first arrangement', () => {
  it('saves the shelved bookcases and every place with the move, and undo takes back only the move', async () => {
    const session = await opened();
    const start = await picture();
    expect(await stored()).toEqual([]);
    expect(await session.act(right('b3'))).toEqual({ say: 'Moved.', changed: true, push: '' });
    const after = await stored();
    expect(after.filter((p) => p.kind === 'bookcase').map((p) => p.id)).toEqual(['c1', 'c2', 'c3']);
    expect(['b1', 'b2', 'b3'].map((id) => placeOf(after, id)?.x)).toEqual([start.b1![1], start.b2![1], (start.b3![1] as number) + 4]);
    expect(await session.undo()).toMatchObject({ say: PUT_BACK, changed: true });
    expect(await picture()).toEqual(start);
    expect((await stored()).filter((p) => p.kind === 'bookcase')).toHaveLength(3); // the arrangement stays saved
  });

  it('B-018: a book of the first arrangement put in the box comes back with undo, though its place was never saved', async () => {
    const session = await opened();
    const start = await picture();
    expect(await session.act(intoBox('b2'))).toMatchObject({ changed: true });
    expect(placeOf(await stored(), 'b2')).toBeNull();
    expect(await session.undo()).toMatchObject({ say: PUT_BACK, changed: true });
    expect(await picture()).toEqual(start);
  });

  it('a book added later is not shelved in among the others: they stay where they were', async () => {
    const session = await opened();
    await session.act(right('b3'));
    const before = await picture();
    const four = [item('a0', 1), ...three]; // sorts first: a new first arrangement would shelve it first
    expect(await picture(four)).toEqual(before);
    expect(libraryOf(four, await stored()).boxed).toBe(1);
  });

  it('a refused action writes nothing, and its "press again" memory lasts until the next press', async () => {
    const session = await opened();
    await session.act(right('b3')); // saved: b3 now stands 4 to the right of b2
    const changes = await db.changes.count();
    expect((await session.act(right('b1'))).say).toBe('It touches Berserk. Press again to go past.');
    expect(await db.changes.count()).toBe(changes);
    expect(await session.act(right('b1'))).toMatchObject({ say: 'Moved.', changed: true });
    expect(placeOf(await stored(), 'b1')!.x).toBeGreaterThan(placeOf(await stored(), 'b2')!.x);
  });
});

describe('M2 only what changed is written, and nothing else', () => {
  it('a second move writes one change: the place of that book', async () => {
    const session = await opened();
    await session.act(right('b3'));
    const seen = new Set((await db.changes.toArray()).map((c) => c.id));
    await session.act(right('b3'));
    const written = (await db.changes.toArray()).filter((c) => !seen.has(c.id));
    expect(written.map((c) => [c.itemId, c.field])).toEqual([[placeId('b3'), 'at']]);
  });

  it('keeps details and parts it does not understand, also on what it moves', async () => {
    await saveRooms(db, [], [
      { id: 'c1', kind: 'bookcase', room: 'lib', x: 0, name: 'Oak', carving: 'ravens' },
      { id: placeId('b1'), kind: 'place', at: { room: 'lib', on: 'c1:s1', x: 0, pose: 'stand' }, glow: true },
      { id: 'candle', kind: 'decoration', shape: 'candle', lit: true },
    ]);
    const session = await opened([item('b1', 1)]);
    await session.act(right('b1'));
    const after = await stored();
    expect(after.find((p) => p.id === 'c1')).toMatchObject({ carving: 'ravens' });
    expect(after.find((p) => p.id === placeId('b1'))).toMatchObject({ glow: true, at: { x: 4 } });
    expect(after.find((p) => p.id === 'candle')).toEqual({ id: 'candle', kind: 'decoration', shape: 'candle', lit: true });
  });

  it('M7: never writes an item, and the screen holds exactly what is stored', async () => {
    for (const i of three) await addItem(db, i);
    const items = await db.items.toArray();
    const itemChanges = (await db.changes.toArray()).filter((c) => c.entity === undefined);
    const session = await opened();
    await session.act(right('b3'));
    await session.act(intoBox('b2'));
    await session.undo();
    await session.redo();
    expect(await db.items.toArray()).toEqual(items);
    expect((await db.changes.toArray()).filter((c) => c.entity === undefined)).toEqual(itemChanges);
    expect(parts(session)).toEqual(await stored());
  });
});

describe('M3 a failed save', () => {
  it('is said in plain words, writes nothing, and leaves the screen showing what is stored', async () => {
    const session = await opened();
    await session.act(right('b3'));
    const [partsBefore, changesBefore, undoBefore] = [await stored(), await db.changes.count(), await db.meta.get(ROOM_UNDO_KEY)];
    vi.spyOn(db.roomParts, 'bulkPut').mockRejectedValueOnce(new Error('QuotaExceededError')); // after the changes are recorded: all must go
    expect(await session.act(right('b3'))).toEqual({ say: SAVE_FAILED, changed: false, push: '' });
    expect(session.current).toMatchObject({ kind: 'open', failed: true, say: SAVE_FAILED, parts: partsBefore });
    expect([await stored(), await db.changes.count(), await db.meta.get(ROOM_UNDO_KEY)]).toEqual([partsBefore, changesBefore, undoBefore]);
    expect(await session.act(right('b3'))).toMatchObject({ say: 'Moved.' }); // and the next one works
    expect(session.current).toMatchObject({ failed: false, say: 'Moved.' });
  });

  it('a rule that breaks writes nothing either, and the session goes on', async () => {
    const session = await opened();
    const before = await db.changes.count();
    const broken = () => {
      throw new Error('a bug in a rule');
    };
    expect((await session.act(broken)).say).toBe(SAVE_FAILED);
    expect(await db.changes.count()).toBe(before);
    expect((await session.act(right('b3'))).say).toBe('Moved.');
  });

  it('when the rooms cannot even be read, opening says so, and opening again works', async () => {
    vi.spyOn(db.roomParts, 'toArray').mockRejectedValueOnce(new Error('broken'));
    const session = await opened();
    expect(session.current).toEqual({ kind: 'broken' });
    await session.open();
    expect(session.current.kind).toBe('open');
  });
});

describe('M4 quick presses', () => {
  it('two presses at once are made one after the other, each on the result of the one before', async () => {
    const session = await opened();
    const x = (await picture()).b3![1] as number;
    const [first, second] = await Promise.all([session.act(right('b3')), session.act(right('b3'))]);
    expect([first.say, second.say]).toEqual(['Moved.', 'Moved.']);
    expect(placeOf(await stored(), 'b3')!.x).toBe(x + 8);
    await Promise.all([session.undo(), session.undo()]);
    expect((await picture()).b3![1]).toBe(x);
  });

  it('the order of presses is kept by the session itself, also when the store answers the first one late', async () => {
    const inner = roomStore(db);
    let first = true;
    const late: RoomStore = {
      read: () => inner.read(),
      change: async (plan) => {
        const wait = first ? 30 : 0;
        first = false;
        await new Promise((resolve) => setTimeout(resolve, wait));
        return inner.change(plan);
      },
    };
    const session = await opened(three, late);
    const [boxed, moved] = await Promise.all([session.act(intoBox('b3')), session.act(right('b3'))]);
    expect([boxed.say, moved.say]).toEqual(['It is in the unpacking box.', NOT_THERE]);
  });

  it('a second press at once goes past what stopped the first, as pressing again does', async () => {
    const session = await opened();
    const [first, second] = await Promise.all([session.act(right('b1')), session.act(right('b1'))]);
    expect([first.say, second.say]).toEqual(['It touches Berserk. Press again to go past.', 'Moved.']);
  });

  it('putting a book in the box and moving it at once: the move says it is no longer there', async () => {
    const session = await opened();
    const [boxed, moved] = await Promise.all([session.act(intoBox('b3')), session.act(right('b3'))]);
    expect(boxed.say).toBe('It is in the unpacking box.');
    expect(moved).toEqual({ say: NOT_THERE, changed: false, push: '' });
    expect(libraryOf(three, await stored()).boxed).toBe(1);
  });
});

describe('B-028 undo after the room tidied something into the box', () => {
  it('taking a packed book back out still works, and what was tidied in stays in the box', async () => {
    const session = await opened();
    const start = await picture();
    await session.act(intoBox('b1'));
    // Another laptop's change leaves b2 on a shelf that is not there: it is shown in the box.
    await anotherDeviceChanges(db, placeId('b2'), () => ({ id: placeId('b2'), kind: 'place', at: { room: 'lib', on: 'c9:s1', x: 0, pose: 'stand' } }));
    await session.open();
    await session.act(right('b3')); // the owner's next change writes the box as shown: b1, b2
    await session.undo();
    expect(await session.undo()).toMatchObject({ say: PUT_BACK, changed: true });
    expect((await picture()).b1).toEqual(start.b1);
    expect((await stored()).find((p) => p.kind === 'box')!.order).toEqual(['b2']);
    expect(await session.redo()).toMatchObject({ say: 'Done again.', changed: true });
    expect((await stored()).find((p) => p.kind === 'box')!.order).toEqual(['b1', 'b2']);
  });
});

describe('M5 undo and redo survive closing the app', () => {
  it('undo, close, open again, undo again; redo; a new change ends redo', async () => {
    let session = await opened();
    const start = await picture();
    await session.act(right('b3'));
    await session.act(right('b3'));
    await session.act(intoBox('b1'));
    expect(await session.undo()).toMatchObject({ say: PUT_BACK });
    session = await opened(); // closed and opened again
    expect(session.current).toMatchObject({ canUndo: true, canRedo: true });
    await session.undo();
    await session.undo();
    expect(await picture()).toEqual(start);
    expect(await session.undo()).toEqual({ say: NOTHING_TO_UNDO, changed: false, push: '' });
    session = await opened();
    await session.redo();
    expect((await picture()).b3![1]).toBe((start.b3![1] as number) + 4);
    await session.act(left('b3'));
    expect(session.current).toMatchObject({ canRedo: false });
    expect(await session.redo()).toEqual({ say: NOTHING_TO_REDO, changed: false, push: '' });
  });

  it('keeps the last 100 changes', async () => {
    const session = await opened();
    for (let n = 0; n < 101; n++) await session.act(n % 2 ? left('b3') : right('b3'));
    let undone = 0;
    while ((await session.undo()).changed) undone++;
    expect(undone).toBe(100);
    expect((await picture()).b3![1]).toBe(placeOf(await stored(), 'b3')!.x);
  });

  it('damaged undo steps are forgotten, never a reason for the room not to open', async () => {
    const session = await opened();
    await session.act(right('b3'));
    await db.meta.put({ key: ROOM_UNDO_KEY, value: { past: [{ parts: 'nonsense' }], future: [] } as never });
    const again = await opened();
    expect(again.current).toMatchObject({ kind: 'open', canUndo: false });
    expect(await again.undo()).toMatchObject({ say: NOTHING_TO_UNDO });
  });
});

describe('M6 another device changes the rooms while the Library is open', () => {
  const moveTo = (x: number) => (p: RoomPart | undefined) => ({ ...p!, at: { ...(p!.at as object), x } });

  it('undo takes back only my move, and leaves the book the other laptop moved where it put it', async () => {
    const session = await opened();
    await session.act(right('b3'));
    await session.act(left('b1')); // refused: the end of the shelf; nothing to undo from it
    await anotherDeviceChanges(db, placeId('b2'), moveTo(500));
    expect(await session.undo()).toMatchObject({ say: PUT_BACK, changed: true });
    expect(placeOf(await stored(), 'b2')!.x).toBe(500);
  });

  it('cannot undo a move of a book the other laptop has moved since: says so and forgets that far back', async () => {
    const session = await opened();
    await session.act(right('b3'));
    await session.act(right('b3'));
    await anotherDeviceChanges(db, placeId('b3'), moveTo(600));
    const before = await db.changes.count();
    expect(await session.undo()).toEqual({ say: UNDO_CHANGED_SINCE, changed: false, push: '' });
    expect(await db.changes.count()).toBe(before);
    expect(placeOf(await stored(), 'b3')!.x).toBe(600);
    expect(session.current).toMatchObject({ canUndo: false });
  });

  it('cannot undo when the other laptop put the same book back exactly where my move left it', async () => {
    const session = await opened();
    await session.act(right('b3'));
    const mine = placeOf(await stored(), 'b3')!.x;
    await anotherDeviceChanges(db, placeId('b3'), moveTo(700));
    await anotherDeviceChanges(db, placeId('b3'), moveTo(mine));
    expect((await session.undo()).say).toBe(UNDO_CHANGED_SINCE);
    expect(placeOf(await stored(), 'b3')!.x).toBe(mine);
  });

  it('cannot redo over a change from the other laptop', async () => {
    const session = await opened();
    await session.act(right('b3'));
    await session.undo();
    await anotherDeviceChanges(db, placeId('b3'), moveTo(650));
    expect((await session.redo()).say).toBe(REDO_CHANGED_SINCE);
    expect(placeOf(await stored(), 'b3')!.x).toBe(650);
    expect(session.current).toMatchObject({ canRedo: false });
  });

  it('does not undo into a spot where the other laptop has put another book since: nothing changes, undo stays', async () => {
    const session = await opened();
    const start = (await picture()).b3![1] as number;
    for (let n = 0; n < 10; n++) await session.act(right('b3')); // b3 is now 40 to the right
    await anotherDeviceChanges(db, placeId('b2'), (p) => ({ ...p!, at: { ...(p!.at as object), x: start } })); // b2 into where b3 started
    let [said, changes] = ['', 0];
    for (let n = 0; n < 10 && said !== TURN_BLOCKED; n++) {
      changes = await db.changes.count();
      said = (await session.undo()).say;
    }
    expect(said).toBe(TURN_BLOCKED);
    expect(await db.changes.count()).toBe(changes); // the refused undo wrote nothing
    expect(session.current).toMatchObject({ canUndo: true });
    expect(libraryOf(three, await stored()).things).toHaveLength(3); // nothing was hidden by undo
  });

  it('a move is worked out on what is stored, even when the screen has not been told about the other laptop yet', async () => {
    const session = await opened();
    await session.act(right('b3'));
    const b3 = placeOf(await stored(), 'b3')!.x;
    // The other laptop moved b1 right next to b3 (and b2 out of the way); this screen still shows the old room.
    await anotherDeviceChanges(db, placeId('b2'), (p) => ({ ...p!, at: { ...(p!.at as object), x: 600 } }));
    await anotherDeviceChanges(db, placeId('b1'), (p) => ({ ...p!, at: { ...(p!.at as object), x: b3 - 28 } }));
    expect((await session.act(right('b1'))).say).toBe('It touches Berserk. Press again to go past.');
    expect(parts(session)).toEqual(await stored()); // and the screen now shows what the other laptop did
  });

  it('a thing both on a shelf and in the box after a merge counts once, and the next change tidies the box', async () => {
    const session = await opened();
    await session.act(intoBox('b3')); // b3 in the box here
    await anotherDeviceChanges(db, placeId('b3'), () => ({ id: placeId('b3'), kind: 'place', at: { room: 'lib', on: 'c3:s4', x: 0, pose: 'stand' } }));
    expect(libraryOf(three, await stored())).toMatchObject({ boxed: 0 });
    expect(await session.act(right('b2'))).toMatchObject({ changed: true });
    expect((await stored()).find((p) => p.id === 'box')).toMatchObject({ order: [] });
  });

  it('two books on one spot after a merge: one is shown, the other waits in the box, and the next change writes that', async () => {
    const session = await opened();
    await session.act(right('b3'));
    const b1 = placeOf(await stored(), 'b1')!;
    await anotherDeviceChanges(db, placeId('b3'), (p) => ({ ...p!, at: { ...(p!.at as object), x: b1.x } }));
    const merged = libraryOf(three, await stored());
    expect(merged).toMatchObject({ boxed: 1 });
    expect(merged.things).toHaveLength(2);
    const hidden = ['b1', 'b3'].find((id) => !merged.things.some((t) => t.id === id))!;
    await session.act(right('b2'));
    const after = await stored();
    expect(placeOf(after, hidden)).toBeNull();
    expect(after.find((p) => p.id === 'box')).toMatchObject({ order: [hidden] });
    expect(await session.undo()).toMatchObject({ say: PUT_BACK }); // undo takes back the move, not the tidying
    expect(after.find((p) => p.id === 'box')).toEqual((await stored()).find((p) => p.id === 'box'));
  });
});
