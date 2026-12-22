// The Choir's order list, own photos and "I don't have it" (package P11b, spec CH11 to CH16), through the state layer
// and the real database, with undo and redo.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CollectionDb } from '../data/db';
import { updateItem } from '../data/itemsRepo';
import { saveRooms } from '../data/roomRepo';
import type { Item } from '../domain/item';
import { CDS, cd, openChoir } from '../test/choirRoom';
import { foundIt, giveUpPlace, loseIt, moveTo, offWheel, photographCd, turnOnWheel, WHEEL_ID } from './choir';
import { DONE_AGAIN, PUT_BACK, UNDO_ITEM_CHANGED } from './editing';
import { stepAlong } from './moving';
import { picturesOf, type RoomPart } from './parts';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`choir-order-${crypto.randomUUID()}`);
});
afterEach(async () => {
  await db.delete();
});

const open = (items: readonly Item[] = CDS, parts: readonly RoomPart[] = []) => openChoir(db, items, parts);
const status = async (id: string) => (await db.items.get(id))?.status;
const savedOrder = async () => (await db.roomParts.get(WHEEL_ID))?.order;

describe('CH11 and CH12 a CD moved to a place', () => {
  it('takes that place; beyond the ends it is the first or the last; its own place changes nothing', async () => {
    const { session, wheel } = await open();
    expect((await session.act(moveTo({ id: 'c4', at: 0 }))).say).toBe('Moved.');
    expect(wheel()).toEqual(['c4', 'c1', 'c2', 'c3']);
    expect(await savedOrder()).toEqual(['c4', 'c1', 'c2', 'c3']);
    await session.act(moveTo({ id: 'c4', at: 99 }));
    expect(wheel()).toEqual(['c1', 'c2', 'c3', 'c4']);
    await session.act(moveTo({ id: 'c4', at: -5 }));
    expect(wheel()).toEqual(['c4', 'c1', 'c2', 'c3']);
    expect((await session.act(moveTo({ id: 'c1', at: 1 }))).changed).toBe(false);
  });

  it('a CD that is not on the wheel is refused', async () => {
    const { session } = await open();
    expect((await session.act(moveTo({ id: 'nope', at: 0 }))).say).toBe('It is no longer on the wheel.');
  });
});

describe('CH13 one undo for a run of moves of one CD', () => {
  const run = async () => {
    const room = await open();
    await room.session.act(turnOnWheel({ id: 'c1', d: 1 }));
    await room.session.act(turnOnWheel({ id: 'c1', d: 1 }));
    await room.session.act(moveTo({ id: 'c1', at: 3 }));
    return room;
  };

  it('undo puts it back where it was before the run, and redo makes the run again', async () => {
    const { session, wheel, view } = await run();
    expect(wheel()).toEqual(['c2', 'c3', 'c4', 'c1']);
    expect((await session.undo()).say).toBe(PUT_BACK);
    expect(wheel()).toEqual(['c1', 'c2', 'c3', 'c4']);
    expect(view().canUndo).toBe(false);
    expect((await session.redo()).say).toBe(DONE_AGAIN);
    expect(wheel()).toEqual(['c2', 'c3', 'c4', 'c1']);
  });

  it('a move of another CD starts a new run', async () => {
    const { session, wheel } = await run();
    await session.act(turnOnWheel({ id: 'c2', d: 1 }));
    await session.undo();
    expect(wheel()).toEqual(['c2', 'c3', 'c4', 'c1']);
    await session.undo();
    expect(wheel()).toEqual(['c1', 'c2', 'c3', 'c4']);
  });

  it('any other change in between starts a new run', async () => {
    const { session, wheel } = await run();
    await session.act(offWheel('c3'));
    await session.act(turnOnWheel({ id: 'c1', d: -1 }));
    await session.undo();
    expect(wheel()).toEqual(['c2', 'c4', 'c1']);
    await session.undo();
    expect(wheel()).toEqual(['c2', 'c3', 'c4', 'c1']);
  });

  it('after an undo, the next move of the same CD is a step of its own', async () => {
    const { session, wheel } = await open();
    await session.act(turnOnWheel({ id: 'c1', d: 1 }));
    await session.act(turnOnWheel({ id: 'c2', d: 1 }));
    await session.undo();
    await session.act(turnOnWheel({ id: 'c1', d: 1 }));
    await session.undo();
    expect(wheel()).toEqual(['c2', 'c1', 'c3', 'c4']);
    await session.undo();
    expect(wheel()).toEqual(['c1', 'c2', 'c3', 'c4']);
  });

  it('a change of the order from somewhere else in between starts a new run', async () => {
    const { session, wheel, reread, view } = await open();
    await session.act(turnOnWheel({ id: 'c1', d: 1 }));
    const before = view().parts;
    await saveRooms(db, before, before.map((p) => (p.id === WHEEL_ID ? { ...p, order: ['c2', 'c1', 'c4', 'c3'] } : p)));
    await reread();
    await session.act(turnOnWheel({ id: 'c1', d: 1 }));
    await session.undo();
    expect(wheel()).toEqual(['c2', 'c1', 'c4', 'c3']);
  });

  it('moved back to where it started, nothing is left to undo', async () => {
    const { session, view } = await open();
    await session.act(turnOnWheel({ id: 'c1', d: 1 }));
    await session.act(turnOnWheel({ id: 'c1', d: -1 }));
    expect(view().canUndo).toBe(false);
  });
});

describe('CH14 own photos of the case and the disc', () => {
  it('are saved on the CD, shown on it, kept through a change elsewhere, and undone', async () => {
    const book: Item = { id: 'b1', type: 'Manga', names: ['Berserk'], status: 'Owned', createdAt: '2026-01-01', updatedAt: '2026-01-01' };
    const { session, cases, view } = await open([...CDS, book]);
    expect((await session.act(photographCd({ id: 'c2', which: 'cover', hash: 'aaa' }))).say).toBe('That is its case now.');
    expect((await session.act(photographCd({ id: 'c2', which: 'disc', hash: 'bbb' }))).say).toBe('That is its disc now.');
    const c2 = () => cases().find((c) => c.id === 'c2')!;
    expect([c2().cover, c2().disc]).toEqual(['aaa', 'bbb']);
    await session.act(stepAlong({ id: 'b1', d: 1, held: false }));
    expect([c2().cover, c2().disc]).toEqual(['aaa', 'bbb']);
    expect(picturesOf(view().parts).toSorted()).toEqual(['aaa', 'bbb']);
    await session.undo();
    await session.undo();
    expect([c2().cover, c2().disc]).toEqual(['aaa', undefined]);
  });

  it('the back is kept beside the cover and the disc, goes into backups, and is taken off alone', async () => {
    const { session, cases, view } = await open();
    await session.act(photographCd({ id: 'c1', which: 'disc', hash: 'bbb' }));
    expect((await session.act(photographCd({ id: 'c1', which: 'back', hash: 'ccc' }))).say).toBe('That is its back now.');
    expect(cases()[0]).toMatchObject({ disc: 'bbb', back: 'ccc' });
    expect(picturesOf(view().parts).toSorted()).toEqual(['bbb', 'ccc']);
    expect((await session.act(photographCd({ id: 'c1', which: 'back', hash: '' }))).say).toBe('Back to the plain back.');
    expect(cases()[0]!.disc).toBe('bbb');
    expect(cases()[0]!.back).toBeUndefined();
  });

  it('Back to the first one takes it off; the same picture again changes nothing; a CD not on the wheel is refused', async () => {
    const { session, cases } = await open();
    await session.act(photographCd({ id: 'c1', which: 'cover', hash: 'aaa' }));
    expect((await session.act(photographCd({ id: 'c1', which: 'cover', hash: 'aaa' }))).changed).toBe(false);
    expect((await session.act(photographCd({ id: 'c1', which: 'cover', hash: '' }))).say).toBe('Back to the first cover.');
    expect(cases()[0]!.cover).toBeUndefined();
    expect((await session.act(photographCd({ id: 'c1', which: 'disc', hash: '' }))).changed).toBe(false);
    expect((await session.act(photographCd({ id: 'nope', which: 'disc', hash: 'x' }))).changed).toBe(false);
  });
});

describe('CH15 I don’t have it', () => {
  const lose = (id: string) => ({ act: loseIt(id), items: [id] });
  it('makes it wished, keeps its place faint, and undo and redo turn both', async () => {
    const { session, cases, wheel } = await open();
    const { act, items } = lose('c2');
    expect((await session.act(act, { items })).say).toBe('Album c2 keeps its place, marked as not yours.');
    expect(await status('c2')).toBe('Wishlist');
    expect(wheel()).toEqual(['c1', 'c2', 'c3', 'c4']);
    expect(cases().map((c) => c.missing)).toEqual([false, true, false, false]);
    expect((await session.undo()).say).toBe(PUT_BACK);
    expect(await status('c2')).toBe('Owned');
    expect(cases()[1]!.missing).toBe(false);
    expect((await session.redo()).say).toBe(DONE_AGAIN);
    expect(await status('c2')).toBe('Wishlist');
    expect(cases()[1]!.missing).toBe(true);
  });

  it('records the status for sync', async () => {
    const { session } = await open();
    await session.act(loseIt('c2'), { items: ['c2'] });
    const changes = await db.changes.where('itemId').equals('c2').toArray();
    expect(changes.some((c) => c.field === 'status' && c.value === 'Wishlist')).toBe(true);
  });

  it('Found it makes it yours again, with its place; Give up its place takes the faint one off and leaves it wished', async () => {
    const { session, cases, wheel } = await open();
    await session.act(loseIt('c2'), { items: ['c2'] });
    expect((await session.act(foundIt('c2'), { items: ['c2'] })).say).toBe('Album c2 is yours again.');
    expect(await status('c2')).toBe('Owned');
    expect(cases()[1]!.missing).toBe(false);
    expect((await session.act(giveUpPlace('c2'))).changed).toBe(false);
    await session.act(loseIt('c2'), { items: ['c2'] });
    expect((await session.act(giveUpPlace('c2'))).say).toBe('Its place is free. Album c2 stays on your wish list.');
    expect(wheel()).toEqual(['c1', 'c3', 'c4']);
    expect(await status('c2')).toBe('Wishlist');
    await session.undo();
    expect(wheel()).toEqual(['c1', 'c2', 'c3', 'c4']);
  });

  it('a CD marked wished in the list keeps the place it had saved; one that never had a place stays off', async () => {
    const { session, wheel, cases, reread } = await open([...CDS, cd('w1', '2026-05-01', { status: 'Wishlist' })]);
    await session.act(turnOnWheel({ id: 'c4', d: 1 }));
    await updateItem(db, 'c2', { status: 'Wishlist' });
    await reread();
    expect(wheel()).toEqual(['c4', 'c1', 'c2', 'c3']);
    expect(cases()[2]!.missing).toBe(true);
    expect(wheel()).not.toContain('w1');
  });

  it('refuses what is not there to lose or to find', async () => {
    const { session } = await open();
    expect((await session.act(loseIt('nope'), { items: ['nope'] })).changed).toBe(false);
    expect((await session.act(foundIt('c1'), { items: ['c1'] })).changed).toBe(false);
  });
});

describe('CH16 changed elsewhere since', () => {
  it('undo says so and changes nothing', async () => {
    const { session, reread } = await open();
    await session.act(loseIt('c2'), { items: ['c2'] });
    await updateItem(db, 'c2', { status: 'Owned' });
    await reread();
    expect((await session.undo()).say).toBe(UNDO_ITEM_CHANGED);
    expect(await status('c2')).toBe('Owned');
  });

  it('also when another device changed it and it is back to what it was', async () => {
    const { session, reread } = await open();
    await session.act(loseIt('c2'), { items: ['c2'] });
    // The other laptop's edit of the status, stamped later than ours, leaving the same value.
    await db.changes.add({ id: 'x', itemId: 'c2', field: 'status', value: 'Wishlist', stamp: 'z', deviceId: 'other', seq: 1 });
    await reread();
    expect((await session.undo()).say).toBe(UNDO_ITEM_CHANGED);
    expect(await status('c2')).toBe('Wishlist');
  });
});
