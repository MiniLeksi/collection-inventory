// The same colours on a whole series or a whole row (spec K11 and K12), through the state layer and the real database:
// what is coloured and what is not, one undo for all of it, volumes added later, and a book coloured on its own after.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CollectionDb } from '../data/db';
import { roomStore, saveRooms } from '../data/roomRepo';
import type { Item } from '../domain/item';
import { paintBook, romanNumerals } from './bookLooks';
import { dyeables, dyeRow, dyeSeries, undyeRow, undyeSeries } from './dye';
import { PUT_BACK } from './editing';
import { libraryHome, libraryOf } from './library';
import { intoBox, NOT_THERE } from './moving';
import { BOX_ID, lookId, placeId, seriesLookId, type RoomPart } from './parts';
import { RoomSession } from './session';
import { INK } from './spines';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`dye-${crypto.randomUUID()}`);
});
afterEach(async () => {
  await db.delete();
});

const item = (id: string, patch: Partial<Item> = {}): Item => ({ id, type: 'Manga', names: ['Berserk'], status: 'Owned', createdAt: '', updatedAt: '', ...patch });
const at = (thing: string, on: string, more: { x: number; pose?: string; room?: string }): RoomPart => ({ id: placeId(thing), kind: 'place', at: { room: 'lib', on, pose: 'stand', ...more } });
/** Two volumes and a novel on the top row (a third manga lying on the flat novel), one volume lower, one in the box, one in the Crypt. */
const items = [
  item('b1', { volume: 1 }),
  item('b2', { volume: 2 }),
  item('b3', { volume: 3, names: ['Berserk', 'Beruseruku'] }),
  item('b4', { volume: 4 }),
  item('b5', { volume: 5 }),
  item('n1', { type: 'Book', names: ['Dracula'] }),
  item('o1', { names: ['Akira'], volume: 1 }),
  item('fig', { type: 'Figure', names: ['Guts'], series: 'Berserk' }),
];
const parts: RoomPart[] = [
  { id: 'c1', kind: 'bookcase', room: 'lib', x: 0, name: 'Oak' },
  { id: 'k1', kind: 'bookcase', room: 'crypt', x: 0, name: 'Glass' },
  at('b1', 'c1:s1', { x: 0 }),
  at('b2', 'c1:s1', { x: 40 }),
  at('n1', 'c1:s1', { x: 100, pose: 'flat' }),
  at('o1', 'n1', { x: 0, pose: 'flat' }),
  at('fig', 'c1:s1', { x: 300 }),
  at('b3', 'c1:s2', { x: 0 }),
  at('b5', 'k1:s1', { x: 0, room: 'crypt' }),
  { id: BOX_ID, kind: 'box', order: ['b4'] },
];
const RED = { colour: '#aa1122', ink: '#ffeedd' };
const shown = { colour: '#123456', ink: '#fedcba' };

async function opened(saved: RoomPart[] = parts): Promise<RoomSession> {
  await saveRooms(db, [], saved);
  const session = new RoomSession(roomStore(db), (p) => libraryHome(items, p), 'tst');
  await session.open();
  return session;
}
const stored = () => db.roomParts.toArray();
const library = async (all = items, room: 'lib' | 'crypt' = 'lib') => libraryOf(all, await stored(), room);
const thing = async (id: string) => {
  const [lib, crypt] = [await library(), await library(items, 'crypt')];
  return [...lib.things, ...lib.box, ...crypt.things].find((t) => t.id === id)!;
};
const colours = async (id: string) => {
  const { colour, ink } = (await thing(id)).spine;
  return { colour, ink };
};
const berserk = async () => (await thing('b1')).series!;

describe('K11 the same colours on a whole series', () => {
  it('colours every volume: on the shelves, in the box and in the other room, and nothing else; one undo takes all of it back', async () => {
    const session = await opened();
    await session.act(paintBook({ id: 'b1', change: RED }));
    const before = await stored();
    const first = await Promise.all(items.map((i) => colours(i.id)));
    expect(await session.act(dyeSeries({ id: 'b1', series: await berserk(), shown }))).toMatchObject({ say: 'All of Berserk has these colours now.', changed: true });
    for (const id of ['b1', 'b2', 'b3', 'b4', 'b5']) expect(await colours(id)).toEqual(RED);
    for (const id of ['n1', 'o1', 'fig']) expect(await colours(id)).toEqual(first[items.findIndex((i) => i.id === id)]);
    expect(await session.undo()).toMatchObject({ say: PUT_BACK });
    expect(await stored()).toEqual(before);
    await session.redo();
    expect(await colours('b4')).toEqual(RED);
    expect(await db.changes.filter((c) => c.entity === undefined).count()).toBe(0); // never an item
  });

  it('a volume added later has them too', async () => {
    const session = await opened();
    await session.act(dyeSeries({ id: 'b1', series: await berserk(), shown: RED }));
    const later = (await library([...items, item('b9', { volume: 9 })])).box.find((t) => t.id === 'b9')!;
    expect(later.spine).toMatchObject(RED);
  });

  it('a volume coloured on its own afterwards keeps that, and colouring the series again takes it along', async () => {
    const session = await opened();
    await session.act(dyeSeries({ id: 'b1', series: await berserk(), shown: RED }));
    await session.act(paintBook({ id: 'b2', change: { colour: '#00ff00' } }));
    expect(await colours('b2')).toEqual({ colour: '#00ff00', ink: RED.ink });
    expect(await colours('b1')).toEqual(RED);
    await session.act(dyeSeries({ id: 'b1', series: await berserk(), shown: RED }));
    expect(await colours('b2')).toEqual(RED);
  });

  it('words, sizes, a spine photo and the Roman numerals stay as they are', async () => {
    const session = await opened([...parts, { id: lookId('b2'), kind: 'look', w: 40, title: 'Guts', photo: 'hash', colour: '#010101' }]);
    await session.act(romanNumerals({ series: 'Berserk', names: ['Berserk'], on: true }));
    await session.act(dyeSeries({ id: 'b1', series: await berserk(), shown: RED }));
    expect((await stored()).find((p) => p.id === lookId('b2'))).toEqual({ id: lookId('b2'), kind: 'look', w: 40, title: 'Guts', photo: 'hash' });
    expect((await thing('b2')).spine).toMatchObject({ number: 'II', name: 'Guts', ...RED });
    await session.act(undyeSeries(await berserk()));
    expect((await thing('b2')).spine.number).toBe('II');
  });

  it('uses the colour the book has by then, not the one on the screen a moment before', async () => {
    const session = await opened();
    const act = dyeSeries({ id: 'b1', series: await berserk(), shown });
    void session.act(paintBook({ id: 'b1', change: { colour: RED.colour } })); // still being saved when the button is pressed
    await session.act(act);
    expect(await colours('b3')).toEqual({ colour: RED.colour, ink: shown.ink });
  });

  it('taking them off brings the first colours back, whatever name they were saved under; twice does nothing', async () => {
    const first = [await opened().then(() => colours('b1')), await colours('b2')];
    await saveRooms(db, await stored(), [...(await stored()), { id: seriesLookId('Beruseruku'), kind: 'series', roman: true, ...RED }, { id: lookId('b2'), kind: 'look', ink: '#111111' }]);
    const session = new RoomSession(roomStore(db), (p) => libraryHome(items, p), 'tst');
    await session.open();
    expect(await colours('b1')).toEqual(RED);
    expect(await session.act(undyeSeries(await berserk()))).toMatchObject({ say: 'All of Berserk has its first colours again.', changed: true });
    expect([await colours('b1'), await colours('b2')]).toEqual(first);
    expect((await stored()).find((p) => p.id === seriesLookId('Beruseruku'))).toEqual({ id: seriesLookId('Beruseruku'), kind: 'series', roman: true });
    const changes = await db.changes.count();
    expect(await session.act(undyeSeries(await berserk()))).toMatchObject({ say: '', changed: false });
    expect(await db.changes.count()).toBe(changes);
  });

  it('a saved colour that is not one is left out', async () => {
    await opened([...parts, { id: seriesLookId('Berserk'), kind: 'series', colour: 'url(x)', ink: 7 }]);
    expect((await thing('b1')).series).not.toHaveProperty('colour');
    expect((await colours('b1')).ink).toBe(INK);
  });
});

describe('K12 the same colours on a whole row', () => {
  it('colours every book there and what lies on top, whatever its series; not the figure, not another row; one undo', async () => {
    const session = await opened();
    const before = await stored();
    const [b3, fig] = [await colours('b3'), await colours('fig')];
    expect(await session.act(dyeRow({ id: 'b2', shown: RED }))).toMatchObject({ say: 'All 4 books there have these colours now.', changed: true });
    for (const id of ['b1', 'b2', 'n1', 'o1']) expect(await colours(id)).toEqual(RED);
    expect([await colours('b3'), await colours('fig')]).toEqual([b3, fig]);
    expect((await stored()).some((p) => p.id === lookId('fig'))).toBe(false);
    await session.undo();
    expect(await stored()).toEqual(before);
  });

  it('off again, each book is as its series is, else in its first colours', async () => {
    const session = await opened();
    const n1 = await colours('n1');
    await session.act(dyeSeries({ id: 'b1', series: await berserk(), shown }));
    await session.act(paintBook({ id: 'b1', change: RED }));
    await session.act(dyeRow({ id: 'b1', shown }));
    expect(await colours('n1')).toEqual(RED);
    expect(await session.act(undyeRow({ id: 'b1' }))).toMatchObject({ say: 'Their own colours are off.' });
    expect(await colours('b1')).toEqual(shown);
    expect(await colours('n1')).toEqual(n1);
    expect(await session.act(undyeRow({ id: 'b1' }))).toMatchObject({ changed: false, say: '' });
  });

  it('a book that went into the box meanwhile is refused, and nothing is written', async () => {
    const session = await opened();
    await session.act(intoBox('b1'));
    const changes = await db.changes.count();
    for (const act of [dyeRow({ id: 'b1', shown: RED }), undyeRow({ id: 'b1' })]) expect(await session.act(act)).toMatchObject({ say: NOT_THERE, changed: false });
    expect(await db.changes.count()).toBe(changes);
  });
});

describe('K11, K12 what is offered', () => {
  it('counts the row and the series, and says whether there are colours to take off', async () => {
    const session = await opened();
    expect(dyeables(await thing('b1'), await library())).toEqual({ row: { count: 4, dyed: false }, series: { count: 5, dyed: false } });
    expect(dyeables(await thing('n1'), await library()).series).toEqual({ count: 0, dyed: false });
    await session.act(paintBook({ id: 'b3', change: { ink: '#000000' } }));
    expect(dyeables(await thing('b1'), await library())).toEqual({ row: { count: 4, dyed: false }, series: { count: 5, dyed: true } });
    await session.act(undyeSeries(await berserk()));
    await session.act(dyeSeries({ id: 'b1', series: await berserk(), shown }));
    expect(dyeables(await thing('b1'), await library())).toEqual({ row: { count: 4, dyed: false }, series: { count: 5, dyed: true } });
  });
});
