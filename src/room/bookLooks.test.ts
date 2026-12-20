// How a book looks and stands, changed through the state layer and the real database (package P8, spec K2 to K9):
// each change saved and undone like a step, refused when the book is gone, never writing an item, and the Roman tick
// kept as the series' own setting.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CollectionDb } from '../data/db';
import { roomStore, saveRooms } from '../data/roomRepo';
import type { Item } from '../domain/item';
import { flipBook, leanBook, moveToBoard, numberFor, paintBook, plainBook, poseBook, resizeBook, romanNumerals, wordsFor } from './bookLooks';
import { PUT_BACK, UNDO_CHANGED_SINCE } from './editing';
import { thingOfItem } from './itemThings';
import { libraryHome, libraryOf } from './library';
import { intoBox, NOT_THERE } from './moving';
import { lookId, type RoomPart } from './parts';
import { anotherDeviceChanges } from './reference/otherDevice';
import { RoomSession } from './session';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`book-looks-${crypto.randomUUID()}`);
});
afterEach(async () => {
  await db.delete();
});

const item = (id: string, volume: number, names = ['Berserk']): Item => ({ id, type: 'Manga', names, volume, status: 'Owned', createdAt: '', updatedAt: '' });
const three = [item('b1', 1), item('b2', 2), item('b3', 3, ['Berserk', 'Beruseruku'])];
const arrange = (parts: readonly RoomPart[]) => libraryHome(three, parts);
const base = (id: string) => thingOfItem(three.find((i) => i.id === id)!);

async function opened(): Promise<RoomSession> {
  const session = new RoomSession(roomStore(db), arrange, 'tst');
  await session.open();
  return session;
}

const stored = () => db.roomParts.toArray();
const part = async (id: string) => (await stored()).find((p) => p.id === id);
const look = (id: string) => part(lookId(id));
const thing = async (id: string) => libraryOf(three, await stored()).things.find((t) => t.id === id)!;
const itemWrites = () => db.changes.filter((c) => c.entity === undefined).count();

describe('K4, K5, K9 colours, words and number', () => {
  it('saves what was picked, shows it, says so, and undo brings the old look back', async () => {
    const session = await opened();
    expect(await session.act(paintBook({ id: 'b1', change: { colour: '#112233', ink: '#eeeeee' } }))).toMatchObject({ say: 'Changed.', changed: true });
    expect(await look('b1')).toEqual({ id: lookId('b1'), kind: 'look', colour: '#112233', ink: '#eeeeee' });
    await session.act(paintBook({ id: 'b1', change: { title: 'Guts', number: '12' } }));
    expect((await thing('b1')).spine).toMatchObject({ colour: '#112233', ink: '#eeeeee', title: 'Guts', name: 'Guts', number: '12' });
    expect((await thing('b2')).spine.name).toBe('Berserk'); // only the one book
    expect(await session.undo()).toMatchObject({ say: PUT_BACK });
    expect((await thing('b1')).spine).toMatchObject({ name: 'Berserk', number: '1', colour: '#112233' });
    await session.undo();
    expect(await look('b1')).toBeUndefined();
    expect(await itemWrites()).toBe(0);
  });

  it('an empty value takes the choice away, and a look with nothing left is no part at all', async () => {
    const session = await opened();
    await session.act(paintBook({ id: 'b1', change: { title: 'Guts', colour: '#112233' } }));
    await session.act(paintBook({ id: 'b1', change: { title: '' } }));
    expect(await look('b1')).toEqual({ id: lookId('b1'), kind: 'look', colour: '#112233' });
    await session.act(paintBook({ id: 'b1', change: { colour: '' } }));
    expect(await look('b1')).toBeUndefined();
    expect(await session.act(paintBook({ id: 'b1', change: { colour: '#445566' } }))).toMatchObject({ changed: true });
    expect((await thing('b1')).spine.colour).toBe('#445566'); // a look taken away can be made again
  });

  it('the same value again writes nothing and adds nothing to undo', async () => {
    const session = await opened();
    await session.act(paintBook({ id: 'b1', change: { colour: '#112233' } }));
    const changes = await db.changes.count();
    expect(await session.act(paintBook({ id: 'b1', change: { colour: '#112233' } }))).toMatchObject({ changed: false, say: '' });
    expect(await session.act(paintBook({ id: 'b2', change: { title: '' } }))).toMatchObject({ changed: false });
    expect(await db.changes.count()).toBe(changes);
  });

  it('a book that went into the box meanwhile is refused and nothing is written', async () => {
    const session = await opened();
    await session.act(intoBox('b1'));
    const changes = await db.changes.count();
    for (const act of [paintBook({ id: 'b1', change: { colour: '#112233' } }), resizeBook({ id: 'b1', key: 'w', want: 40, base: base('b1') }), poseBook({ id: 'b1', pose: 'face' }), leanBook({ id: 'b1', angle: 4 }), flipBook({ id: 'b1' }), plainBook({ id: 'b1', base: base('b1') }), moveToBoard({ id: 'b1', board: 'c2:s1' })])
      expect(await session.act(act)).toMatchObject({ say: NOT_THERE, changed: false });
    expect(await db.changes.count()).toBe(changes);
  });

  it('words and a number that are the item’s own, or empty, are no choice; long ones are cut without halving an emoji', () => {
    expect(wordsFor('  ', 'Berserk')).toBe('');
    expect(wordsFor(' Berserk ', 'Berserk')).toBe('');
    expect(wordsFor('Guts', 'Berserk')).toBe('Guts');
    expect([...wordsFor('🗡️'.repeat(40), 'x')]).toHaveLength(34);
    expect(numberFor('2', 2)).toBe('');
    expect(numberFor('', 2)).toBe('');
    expect(numberFor('0', 0)).toBe('');
    expect(numberFor('0', undefined)).toBe('0');
    expect(numberFor('1234567', 1)).toBe('12345');
  });

  it('a change another laptop made to the same colour is never undone', async () => {
    const session = await opened();
    await session.act(paintBook({ id: 'b1', change: { colour: '#112233' } }));
    await anotherDeviceChanges(db, lookId('b1'), (p) => ({ ...p!, colour: '#999999' }));
    expect(await session.undo()).toMatchObject({ say: UNDO_CHANGED_SINCE, changed: false });
    expect((await thing('b1')).spine.colour).toBe('#999999');
  });
});

describe('K3 thickness and height', () => {
  it('saved, and the book takes its new size; past the limits it goes to the limit; undo gives the first size', async () => {
    const session = await opened();
    await session.act(moveToBoard({ id: 'b3', board: 'c2:s1' })); // room to grow
    expect(await session.act(resizeBook({ id: 'b3', key: 'w', want: 999, base: base('b3') }))).toMatchObject({ say: 'Changed.', changed: true });
    expect((await thing('b3')).size).toEqual({ w: 64, h: 146 });
    await session.act(resizeBook({ id: 'b3', key: 'h', want: 0, base: base('b3') }));
    expect((await thing('b3')).size).toEqual({ w: 64, h: 90 });
    await session.undo();
    await session.undo();
    expect((await thing('b3')).size).toEqual({ w: 28, h: 146 });
  });

  it('with no room beside it, the rules’ sentence is said and nothing is written', async () => {
    const session = await opened();
    await session.act(moveToBoard({ id: 'b3', board: 'c2:s1' }));
    await session.undo();
    const said = await session.act(resizeBook({ id: 'b1', key: 'w', want: 64, base: base('b1') })); // b2 stands beside it
    expect(said).toMatchObject({ changed: false, say: 'No room beside it to grow. Make a gap first.' });
    expect(await look('b1')).toBeUndefined();
  });
});

describe('K2 how it stands', () => {
  it('cover out, lying, upright again, upside down and back; each saved and undone', async () => {
    const session = await opened();
    await session.act(moveToBoard({ id: 'b3', board: 'c2:s1' }));
    await session.act(poseBook({ id: 'b3', pose: 'face' }));
    expect((await thing('b3')).spot.pose).toBe('face');
    await session.act(poseBook({ id: 'b3', pose: 'flat' }));
    expect((await thing('b3')).spot.pose).toBe('flat');
    await session.act(poseBook({ id: 'b3', pose: 'stand' }));
    await session.act(flipBook({ id: 'b3' }));
    expect((await thing('b3')).spot.flipped).toBe(true);
    await session.act(flipBook({ id: 'b3' }));
    expect((await thing('b3')).spot.flipped).toBeUndefined();
    await session.undo();
    expect((await thing('b3')).spot.flipped).toBe(true);
  });

  it('the pose it already has writes nothing; lying, it does not lean', async () => {
    const session = await opened();
    await session.act(moveToBoard({ id: 'b3', board: 'c2:s1' }));
    const changes = await db.changes.count();
    expect(await session.act(poseBook({ id: 'b3', pose: 'stand' }))).toMatchObject({ changed: false, say: '' });
    expect(await db.changes.count()).toBe(changes);
    await session.act(poseBook({ id: 'b3', pose: 'flat' }));
    expect((await thing('b3')).spot.angle).toBeUndefined();
  });

  it('leans against its neighbour; with nothing that way it is refused in the rules’ words', async () => {
    const session = await opened();
    expect(await session.act(leanBook({ id: 'b3', angle: -8 }))).toMatchObject({ say: 'Changed.', changed: true }); // b2 stands to its left
    expect((await thing('b3')).spot.angle).toBe(-8);
    await session.act(leanBook({ id: 'b3', angle: 0 }));
    expect((await thing('b3')).spot.angle).toBeUndefined();
    const changes = await db.changes.count();
    expect(await session.act(leanBook({ id: 'b3', angle: 8 }))).toMatchObject({ say: 'It needs something close by to lean on, and room to tilt.', changed: false });
    expect(await db.changes.count()).toBe(changes);
  });

  it('Move it to puts it on the chosen shelf; a shelf that is gone is refused; its own shelf changes nothing', async () => {
    const session = await opened();
    await session.act(moveToBoard({ id: 'b3', board: 'c2:s1' }));
    expect((await thing('b3')).board).toBe('Late nights, top shelf');
    expect(await session.act(moveToBoard({ id: 'b3', board: 'gone:s1' }))).toMatchObject({ say: 'That is no longer there.', changed: false });
    expect(await session.act(moveToBoard({ id: 'b3', board: 'c2:s1' }))).toMatchObject({ say: '', changed: false });
  });
});

describe('K8 back to how it came', () => {
  it('takes every choice away, size and colour; undo brings them back', async () => {
    const session = await opened();
    await session.act(moveToBoard({ id: 'b3', board: 'c2:s1' }));
    await session.act(paintBook({ id: 'b3', change: { colour: '#112233', title: 'Guts', photo: 'abc' } }));
    await session.act(resizeBook({ id: 'b3', key: 'w', want: 40, base: base('b3') }));
    expect(await session.act(plainBook({ id: 'b3', base: base('b3') }))).toMatchObject({ say: 'It looks as it did at first.', changed: true });
    expect(await look('b3')).toBeUndefined();
    expect((await thing('b3')).size.w).toBe(28);
    await session.undo();
    expect(await look('b3')).toMatchObject({ colour: '#112233', title: 'Guts', photo: 'abc', w: 40 });
  });

  it('with no look it says nothing and writes nothing', async () => {
    const session = await opened();
    expect(await session.act(plainBook({ id: 'b1', base: base('b1') }))).toMatchObject({ say: '', changed: false });
    expect(await db.changes.count()).toBe(0);
  });
});

describe('K6 Roman numerals for a whole series', () => {
  const tick = (on: boolean) => romanNumerals({ series: 'Berserk', names: ['Berserk', 'Beruseruku'], on });
  const numbers = async () => libraryOf(three, await stored()).things.map((t) => t.spine.number).sort();
  const seriesParts = async () => (await stored()).filter((p) => p.kind === 'series');

  it('one change saves the series’ own setting and no item; unticked, plain numbers again; undo brings Roman back', async () => {
    const session = await opened();
    expect(await session.act(tick(true))).toMatchObject({ say: 'Berserk has Roman numerals now.', changed: true });
    expect(await seriesParts()).toEqual([{ id: 'series:berserk', kind: 'series', roman: true }]);
    expect(await numbers()).toEqual(['I', 'II', 'III']);
    expect(libraryOf([...three, item('b4', 4)], await seriesParts()).things.map((t) => t.spine.number)).toContain('IV'); // one added later too
    expect(await session.act(tick(false))).toMatchObject({ say: 'Berserk has plain numbers again.' });
    expect(await numbers()).toEqual(['1', '2', '3']);
    await session.undo();
    expect(await numbers()).toEqual(['I', 'II', 'III']);
    await session.undo();
    expect(await seriesParts()).toEqual([]);
    expect(await numbers()).toEqual(['1', '2', '3']);
    expect(await itemWrites()).toBe(0);
  });

  it('unticking also clears a setting saved under one of the series’ other names (another laptop’s)', async () => {
    await saveRooms(db, [], [{ id: 'series:beruseruku', kind: 'series', roman: true, future: 1 }]);
    const session = await opened();
    expect(await numbers()).toEqual(['I', 'II', 'III']);
    await session.act(tick(false));
    expect(await numbers()).toEqual(['1', '2', '3']);
    expect(await part('series:beruseruku')).toEqual({ id: 'series:beruseruku', kind: 'series', roman: false, future: 1 });
  });

  it('ticking what is ticked already, or unticking what never was, changes no setting and adds nothing to undo', async () => {
    const session = await opened();
    await session.act(tick(true));
    const changes = await db.changes.count();
    expect(await session.act(tick(true))).toMatchObject({ changed: false, say: '' });
    await session.act(tick(false));
    await session.act(tick(false));
    expect(await db.changes.count()).toBe(changes + 1);
  });

  it('a new series setting survives the next change of the room', async () => {
    const session = await opened();
    await session.act(tick(true));
    await session.act(paintBook({ id: 'b1', change: { colour: '#112233' } }));
    expect(await numbers()).toEqual(['I', 'II', 'III']);
  });
});
