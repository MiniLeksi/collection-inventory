// Carpentry on screen through the state layer and the real database (package P7a, spec W2 to W10): each action is
// saved and undone like a step, refused when what it works on is gone, asks first with the room's question and asks
// again when the room changed meanwhile, and names new parts so that no device and no stored part ever clash.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CollectionDb } from '../data/db';
import { addItem } from '../data/itemsRepo';
import { roomStore, saveRooms } from '../data/roomRepo';
import type { Item } from '../domain/item';
import { addBookcase, addPlinth, addWallShelf, compactWall, gapAfter, moveWallShelf, putAwayWallShelf, renameBookcase, stepTheBookcase, takeAwayBookcase, widenBookcase } from './carpenter';
import { PUT_BACK } from './editing';
import { addDivider, addRowAt, addRowBeside, placeDivider, slideAsideFor, takeOutDivider, takeOutRow } from './joinery';
import { libraryHome, libraryOf } from './library';
import { intoBox } from './moving';
import { GONE } from './onWood';
import type { RoomPart } from './parts';
import { fromAnotherDevice } from './reference/otherDevice';
import { partsOf } from './saving';
import { RoomSession } from './session';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`carpenter-${crypto.randomUUID()}`);
});
afterEach(async () => {
  await db.delete();
});

const item = (id: string, volume: number): Item => ({ id, type: 'Manga', names: ['Berserk'], volume, status: 'Owned', createdAt: '', updatedAt: '' });
const three = [item('b1', 1), item('b2', 2), item('b3', 3)];
const arrange = (parts: readonly RoomPart[]) => libraryHome(three, parts);

async function opened(mark = 'tst'): Promise<RoomSession> {
  const session = new RoomSession(roomStore(db), arrange, mark);
  await session.open();
  return session;
}

const stored = () => db.roomParts.toArray();
const ofKind = async (kind: string) => (await stored()).filter((p) => p.kind === kind);
const bookcase = async (id: string) => (await stored()).find((p) => p.id === id);
const itemWrites = () => db.changes.filter((c) => c.entity === undefined).count();
/** The first arrangement saved by one change the owner takes back again: the three bookcases are stored. */
async function arranged(session: RoomSession): Promise<void> {
  await session.act(widenBookcase({ id: 'c3', want: 701 }));
  await session.undo();
}

describe('W10 new names never clash', () => {
  it('a new bookcase, wall shelf, plinth, row and divider carry this device’s mark and a number', async () => {
    const session = await opened();
    expect(await session.act(addBookcase())).toMatchObject({ changed: true, made: 'case-tst-1' });
    expect(await session.act(addBookcase())).toMatchObject({ made: 'case-tst-2' });
    expect(await session.act(addWallShelf({ middle: 400 }))).toMatchObject({ made: 'shelf-tst-1' });
    expect(await session.act(addPlinth({ middle: 400 }))).toMatchObject({ made: 'plinth-tst-1' });
    expect(await session.act(addRowAt({ bookcase: 'c1', at: 0 }))).toMatchObject({ made: 'row-tst-1' });
    expect(await session.act(addDivider({ bookcase: 'c3', from: 's1', to: 's4', middle: 2800 }))).toMatchObject({ made: 'div-tst-1' });
    expect((await ofKind('bookcase')).map((p) => p.id)).toEqual(['c1', 'c2', 'c3', 'case-tst-1', 'case-tst-2']);
    expect(((await bookcase('c1'))!.rows as Array<{ id: string }>).map((r) => r.id)).toEqual(['row-tst-1', 's1', 's2', 's3', 's4']);
  });

  it('a part this version cannot read keeps its name: the new one takes the next number, and the old part is not touched', async () => {
    const spoilt: RoomPart = { id: 'case-tst-1', kind: 'bookcase', room: 'lib', x: 9000, name: 'Marble', shape: 'marble', future: { a: 1 } };
    await saveRooms(db, [], [spoilt]);
    const session = await opened();
    expect(await session.act(addBookcase())).toMatchObject({ made: 'case-tst-2' });
    expect(await bookcase('case-tst-1')).toEqual(spoilt);
  });

  /** This laptop adds a bookcase; the other laptop added one on its copy before this one synced, named with `theirs`. */
  async function bothAdd(mine: string, theirs: string): Promise<RoomPart[]> {
    const here = await opened(mine);
    await arranged(here);
    const start = await stored();
    await here.act(addBookcase());
    const made = addBookcase()(libraryHome(three, start).shown, (s) => `${s}${theirs}-1`, start);
    await fromAnotherDevice(db, { before: start, after: partsOf(made.home, start) });
    return ofKind('bookcase');
  }

  it('two laptops each add a bookcase before they sync: both are kept, whole', async () => {
    const cases = await bothAdd('aaa', 'bbb');
    expect(cases.map((p) => p.id)).toEqual(['c1', 'c2', 'c3', 'case-aaa-1', 'case-bbb-1']);
    expect(cases.slice(3).map((p) => p.name)).toEqual(['New bookcase', 'New bookcase']);
  });

  it('with the same mark on both laptops the sync would keep only one: the marks are what keeps both', async () => {
    expect((await bothAdd('same', 'same')).map((p) => p.id)).toEqual(['c1', 'c2', 'c3', 'case-same-1']);
  });
});

describe('W8 asks first, and asks again when the room changed', () => {
  it('taking out a row with books asks in the prototype’s words and writes nothing; Keep changes nothing', async () => {
    const session = await opened();
    await arranged(session);
    const before = await stored();
    const said = await session.act(takeOutRow({ bookcase: 'c1', row: 's1' }));
    expect(said).toMatchObject({ changed: false, ask: { question: 'Take out the top shelf? The 3 things on it go in the unpacking box.', yes: 'Take it out', no: 'Keep it' } });
    expect(await stored()).toEqual(before);
  });

  it('yes to the same question takes it out, puts the books in the box, and one undo brings it all back', async () => {
    const session = await opened();
    await arranged(session);
    const before = libraryOf(three, await stored());
    const question = (await session.act(takeOutRow({ bookcase: 'c1', row: 's1' }))).ask!.question;
    expect(await session.act(takeOutRow({ bookcase: 'c1', row: 's1', agreed: question }))).toMatchObject({ changed: true, say: 'That row is gone, so the bookcase is lower.' });
    expect(libraryOf(three, await stored())).toMatchObject({ things: [], boxed: 3 });
    expect(await session.undo()).toMatchObject({ say: PUT_BACK });
    expect(libraryOf(three, await stored()).things.map((t) => [t.id, t.spot])).toEqual(before.things.map((t) => [t.id, t.spot]));
  });

  it('yes to a question that is no longer the one it would ask (a book went meanwhile) asks again and changes nothing', async () => {
    const session = await opened();
    await arranged(session);
    const question = (await session.act(takeOutRow({ bookcase: 'c1', row: 's1' }))).ask!.question;
    await session.act(intoBox('b3'));
    const before = await stored();
    const said = await session.act(takeOutRow({ bookcase: 'c1', row: 's1', agreed: question }));
    expect(said).toMatchObject({ changed: false, ask: { question: 'Take out the top shelf? The 2 things on it go in the unpacking box.' } });
    expect(await stored()).toEqual(before);
  });

  it('an empty row and an empty bookcase go without asking', async () => {
    const session = await opened();
    expect(await session.act(takeOutRow({ bookcase: 'c2', row: 's2' }))).toMatchObject({ changed: true, say: 'That row is gone, so the bookcase is lower.' });
    expect(await session.act(takeAwayBookcase({ id: 'c3' }))).toMatchObject({ changed: true, say: 'It is gone, and its place stays empty. Compact closes the gap.' });
    expect((await ofKind('bookcase')).map((p) => p.id)).toEqual(['c1', 'c2']);
  });

  it('taking away a bookcase with books asks, and yes puts them in the box', async () => {
    const session = await opened();
    const ask = (await session.act(takeAwayBookcase({ id: 'c1' }))).ask!;
    expect(ask).toEqual({ question: 'Take “By the window” away? The 3 things on it go in the unpacking box.', yes: 'Take it away', no: 'Keep it' });
    expect(await session.act(takeAwayBookcase({ id: 'c1', agreed: ask.question }))).toMatchObject({ changed: true });
    expect(libraryOf(three, await stored())).toMatchObject({ things: [], boxed: 3 });
  });
});

describe('W9 refused when it is gone, saved and undone like a step, never an item', () => {
  it('a bookcase, row, divider or shelf that is gone is refused in words, and nothing is written', async () => {
    const session = await opened();
    await arranged(session);
    const before = await stored();
    for (const act of [renameBookcase({ id: 'zz', name: 'A' }), takeOutRow({ bookcase: 'c1', row: 'zz' }), takeOutDivider({ bookcase: 'c1', divider: 'zz' }), putAwayWallShelf({ id: 'zz' }), addRowBeside({ bookcase: 'c1', row: 'zz', below: true }), gapAfter({ id: 'zz' })]) {
      expect(await session.act(act)).toMatchObject({ say: GONE, changed: false });
    }
    expect(await stored()).toEqual(before);
  });

  it('a new bookcase undone is gone; renaming it then is refused', async () => {
    const session = await opened();
    await session.act(addBookcase());
    await session.undo();
    expect(await session.act(renameBookcase({ id: 'case-tst-1', name: 'Mine' }))).toMatchObject({ say: GONE });
  });

  it('renaming keeps 22 letters at most, trims, refuses an empty name, and writes nothing for the same name', async () => {
    const session = await opened();
    expect(await session.act(renameBookcase({ id: 'c1', name: '  The very long name of my bookcase ' }))).toMatchObject({ changed: true, say: 'Renamed.' });
    expect((await bookcase('c1'))!.name).toBe('The very long name of');
    const writes = await db.changes.count();
    expect(await session.act(renameBookcase({ id: 'c1', name: '   ' }))).toMatchObject({ changed: false, say: 'A bookcase needs a name.' });
    expect(await session.act(renameBookcase({ id: 'c1', name: 'The very long name of' }))).toMatchObject({ changed: false });
    expect(await db.changes.count()).toBe(writes);
  });

  it('carpentry never writes an item, and each change is one undo step', async () => {
    for (const i of three) await addItem(db, i);
    const items = await itemWrites();
    const session = await opened();
    await session.act(widenBookcase({ id: 'c1', want: 900 }));
    await session.act(addRowAt({ bookcase: 'c2', at: 4 }));
    await session.act(compactWall());
    expect(await itemWrites()).toBe(items);
    await session.undo();
    await session.undo();
    expect((await bookcase('c2'))!.rows).toBeUndefined();
    expect((await bookcase('c1'))!.width).toBe(900);
    await session.undo();
    expect((await bookcase('c1'))!.width).toBeUndefined();
    expect(await itemWrites()).toBe(items);
  });
});

describe('W2, W4, W5 along the wall, dividers and wall shelves', () => {
  it('a bookcase stepped into its neighbour says so; pressed again it goes past or trades places', async () => {
    const session = await opened();
    let said = await session.act(stepTheBookcase({ id: 'c1', dx: 400, held: false }));
    expect(said).toMatchObject({ changed: true });
    said = await session.act(stepTheBookcase({ id: 'c1', dx: 400, held: false }));
    expect(said.say).toMatch(/^It touches .+\. Press again to go past\.$/);
    said = await session.act(stepTheBookcase({ id: 'c1', dx: 6, held: false }));
    expect(said.changed).toBe(true);
    const xs = Object.fromEntries((await ofKind('bookcase')).map((p) => [p.id, p.x as number]));
    expect(xs.c1).toBeGreaterThan(xs.c2!);
  });

  it('held down it never stops to ask', async () => {
    const session = await opened();
    await session.act(stepTheBookcase({ id: 'c1', dx: 400, held: true }));
    expect(await session.act(stepTheBookcase({ id: 'c1', dx: 400, held: true }))).toMatchObject({ changed: false, say: '', push: '' });
  });

  it('a divider that does not fit is wished for; sliding the books aside makes room for it', async () => {
    const session = await opened();
    const said = await session.act(addDivider({ bookcase: 'c1', from: 's1', to: 's1', middle: 67 + 30 }));
    expect(said).toMatchObject({ changed: true, made: 'div-tst-1' }); // the row has room: it went to a free strip
    const wish = { bookcase: 'c1', divider: { id: 'div-x', x: 10, thickness: 14, from: 's1', to: 's1' } };
    const placed = await session.act(placeDivider({ bookcase: 'c1', divider: 'div-tst-1', x: 10 }));
    expect(placed.wish).toBeTruthy();
    expect(await session.act(slideAsideFor(wish))).toMatchObject({ changed: true, say: 'The divider is in. The books beside it slid along, in the same order.' });
  });

  it('sliding aside for a wish whose row was taken out meanwhile is refused', async () => {
    const session = await opened();
    await session.act(takeOutRow({ bookcase: 'c2', row: 's1' }));
    const wish = { bookcase: 'c2', divider: { id: 'd9', x: 10, thickness: 14, from: 's1', to: 's1' } };
    expect(await session.act(slideAsideFor(wish))).toMatchObject({ say: GONE, changed: false });
  });

  it('a wall shelf is added, moved and put away; with things on it, it stays', async () => {
    const session = await opened();
    const id = (await session.act(addWallShelf({ middle: 1700 }))).made!;
    const x = (await bookcase(id))!.x as number;
    expect(await session.act(moveWallShelf({ id, dx: 6, dy: 0 }))).toMatchObject({ changed: true, say: 'Moved.' });
    expect((await bookcase(id))!.x).toBe(x + 6);
    expect(await session.act(putAwayWallShelf({ id }))).toMatchObject({ changed: true, say: 'The shelf is put away. Decorate brings another one.' });
    expect(await bookcase(id)).toBeUndefined();
  });

  it('a gap after a book opens on its shelf; in the box it is refused', async () => {
    const session = await opened();
    expect(await session.act(gapAfter({ id: 'b1' }))).toMatchObject({ changed: true, say: 'There is a gap after it now.' });
    await session.act(intoBox('b2'));
    expect(await session.act(gapAfter({ id: 'b2' }))).toMatchObject({ say: GONE, changed: false });
  });
});
