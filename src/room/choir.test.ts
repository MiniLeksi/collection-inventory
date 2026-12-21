// The Choir's wheel (package P11a, spec CH1 to CH4): which CDs are on it and in what order, moving one a place on or
// back, taking one off into the unpacking box and putting it back, through the state layer and the real database,
// with undo and redo, and that a Library without CDs is written exactly as before.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CollectionDb } from '../data/db';
import { addItem } from '../data/itemsRepo';
import { roomStore, saveRooms } from '../data/roomRepo';
import type { Item } from '../domain/item';
import { choirOf, offWheel, onWheel, turnOnWheel, WHEEL_ID } from './choir';
import { PUT_BACK } from './editing';
import { libraryHome, libraryOf } from './library';
import { stepAlong } from './moving';
import { withOwn } from './ownItems';
import { placeId, type RoomPart } from './parts';
import { RoomSession } from './session';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`choir-${crypto.randomUUID()}`);
});
afterEach(async () => {
  await db.delete();
});

const cd = (id: string, createdAt: string, extra: Partial<Item> = {}): Item => ({ id, type: 'CD', names: [`Album ${id}`], creator: 'HIM', status: 'Owned', createdAt, updatedAt: createdAt, ...extra });
const CDS = [cd('c1', '2026-01-01'), cd('c2', '2026-02-01'), cd('c3', '2026-03-01'), cd('c4', '2026-04-01')];
const oak: RoomPart = { id: 'k1', kind: 'bookcase', room: 'lib', x: 0, name: 'Oak' };

async function open(items: readonly Item[], parts: readonly RoomPart[] = []) {
  for (const i of items) await addItem(db, i);
  if (parts.length) await saveRooms(db, [], parts);
  const read = await db.items.toArray();
  const session = new RoomSession(roomStore(db), (p, own) => libraryHome(withOwn(read, own), p));
  await session.open();
  const view = () => {
    const v = session.current;
    if (v.kind !== 'open') throw new Error('not open');
    return v;
  };
  const wheel = () => choirOf(read, view().parts).wheel.map((c) => c.id);
  const box = () => libraryOf(read, view().parts).box.map((t) => t.id);
  return { session, wheel, box };
}

const savedWheel = async () => (await db.roomParts.get(WHEEL_ID))?.order;

describe('CH1 what is on the wheel', () => {
  it('the CDs I own, oldest first, before anything is saved; a wished CD and every other kind are not; opening saves nothing', async () => {
    const items = [CDS[2]!, CDS[0]!, cd('w1', '2026-01-15', { status: 'Wishlist' }), { ...CDS[1]!, id: 'm1', type: 'Manga' as const }, CDS[1]!];
    const { wheel } = await open(items);
    expect(wheel()).toEqual(['c1', 'c2', 'c3']);
    expect(await db.roomParts.count()).toBe(0);
  });

  it('a saved order is kept; a CD bought since comes at the end; one that is gone from the collection is left out', async () => {
    const { wheel } = await open([...CDS], [{ id: WHEEL_ID, kind: 'wheel', order: ['c3', 'gone', 'c1'] } as RoomPart]);
    expect(wheel()).toEqual(['c3', 'c1', 'c2', 'c4']);
  });

  it('a CD standing on a Library shelf, or waiting in the box, is not on the wheel', async () => {
    const { wheel } = await open([...CDS], [oak, { id: placeId('c2'), kind: 'place', at: { room: 'lib', on: 'k1:s1', x: 0, pose: 'stand' } }, { id: 'box', kind: 'box', order: ['c4'] } as RoomPart]);
    expect(wheel()).toEqual(['c1', 'c3']);
  });
});

describe('CH2 one place on or back', () => {
  it('moves it one place, round the end to the start, saves the whole order, and undo and redo turn it', async () => {
    const { session, wheel } = await open([...CDS]);
    expect((await session.act(turnOnWheel({ id: 'c2', d: 1 }))).say).toBe('Moved one place on.');
    expect(wheel()).toEqual(['c1', 'c3', 'c2', 'c4']);
    expect(await savedWheel()).toEqual(['c1', 'c3', 'c2', 'c4']);
    await session.act(turnOnWheel({ id: 'c1', d: -1 }));
    expect(wheel()).toEqual(['c3', 'c2', 'c4', 'c1']);
    expect((await session.undo()).say).toBe(PUT_BACK);
    expect(wheel()).toEqual(['c1', 'c3', 'c2', 'c4']);
    await session.undo();
    expect(wheel()).toEqual(['c1', 'c2', 'c3', 'c4']);
    await session.redo();
    expect(wheel()).toEqual(['c1', 'c3', 'c2', 'c4']);
  });

  it('a CD bought after a move does not stop its undo, and stays at the end', async () => {
    const { session } = await open([...CDS]);
    await session.act(turnOnWheel({ id: 'c1', d: 1 }));
    await addItem(db, cd('c5', '2026-05-01'));
    const read = await db.items.toArray();
    await session.open((p, own) => libraryHome(withOwn(read, own), p));
    expect((await session.undo()).say).toBe(PUT_BACK);
    const v = session.current;
    if (v.kind !== 'open') throw new Error('not open');
    expect(choirOf(read, v.parts).wheel.map((c) => c.id)).toEqual(['c1', 'c2', 'c3', 'c4', 'c5']);
  });

  it('with one CD there is nowhere to move it, and nothing is written', async () => {
    const { session } = await open([CDS[0]!]);
    const said = await session.act(turnOnWheel({ id: 'c1', d: 1 }));
    expect(said.changed).toBe(false);
    expect(await db.roomParts.count()).toBe(0);
  });

  it('a CD that is not on the wheel (any more) is refused, and nothing changes', async () => {
    const { session, wheel } = await open([...CDS]);
    const said = await session.act(turnOnWheel({ id: 'nope', d: 1 }));
    expect([said.changed, said.say]).toEqual([false, 'It is no longer on the wheel.']);
    expect(wheel()).toEqual(['c1', 'c2', 'c3', 'c4']);
  });
});

describe('CH3 off the wheel and back on', () => {
  it('In the unpacking box takes it off the wheel into the box, which the Library shows too; undo puts it back where it was', async () => {
    const { session, wheel, box } = await open([...CDS]);
    expect((await session.act(offWheel('c2'))).say).toBe('Album c2 is in the unpacking box.');
    expect(wheel()).toEqual(['c1', 'c3', 'c4']);
    expect(box()).toEqual(['c2']);
    await session.undo();
    expect(wheel()).toEqual(['c1', 'c2', 'c3', 'c4']);
    expect(box()).toEqual([]);
  });

  it('Put it on the wheel takes it out of the box and puts it after the one given, or first', async () => {
    const { session, wheel, box } = await open([...CDS]);
    await session.act(offWheel('c4'));
    expect((await session.act(onWheel({ id: 'c4', after: 'c1' }))).say).toBe('Album c4 is on the wheel.');
    expect(wheel()).toEqual(['c1', 'c4', 'c2', 'c3']);
    expect(box()).toEqual([]);
    await session.act(offWheel('c3'));
    await session.act(onWheel({ id: 'c3' }));
    expect(wheel()).toEqual(['c3', 'c1', 'c4', 'c2']);
  });

  it('only a CD can go on the wheel, and only one in the box', async () => {
    const { session } = await open([...CDS, { ...CDS[0]!, id: 'm1', type: 'Manga' as const }], [{ id: 'box', kind: 'box', order: ['m1'] } as RoomPart]);
    expect((await session.act(onWheel({ id: 'm1' }))).changed).toBe(false);
    expect((await session.act(onWheel({ id: 'c1' }))).changed).toBe(false);
  });
});

describe('CH4 the rooms without CDs are written as before', () => {
  it('a move in a Library with no CDs writes no wheel', async () => {
    const book: Item = { id: 'b1', type: 'Manga', names: ['Berserk'], status: 'Owned', createdAt: '2026-01-01', updatedAt: '2026-01-01' };
    const { session } = await open([book]);
    expect((await session.act(stepAlong({ id: 'b1', d: 1, held: false }))).changed).toBe(true);
    expect(await savedWheel()).toBeUndefined();
  });
});
