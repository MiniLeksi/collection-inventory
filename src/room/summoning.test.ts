// The Summoning's rules (package P12, spec SU2 to SU5): what a called name brings up and in what order, what the line
// above says, the names to call, and where each thing stands.
import { describe, expect, it } from 'vitest';
import type { Item, ItemType } from '../domain/item';
import { cd } from '../test/choirRoom';
import { BOX_ID, lookId, placeId, type RoomPart } from './parts';
import { calledIds, callNames, SHOWN_MOST, summon, whereIs } from './summoning';

const at = '2026-01-01';
const item = (id: string, type: ItemType, { name = id, ...extra }: Partial<Item> & { name?: string } = {}): Item => ({ id, type, names: [name], status: 'Owned', createdAt: at, updatedAt: at, ...extra });
const manga = (id: string, volume: number, extra: Partial<Item> = {}) => item(id, 'Manga', { name: 'Jujutsu Kaisen', volume, creator: 'Gege Akutami', ...extra });
const items = [
  item('p1', 'Funko Pop', { name: 'Gojo Satoru', series: 'Jujutsu Kaisen', number: '1378' }),
  manga('m2', 2),
  item('f1', 'Figure', { name: 'Yuji Itadori', series: 'JJK' }),
  manga('m1', 1, { names: ['Jujutsu Kaisen', 'JJK'] }),
  manga('m5', 5, { status: 'Wishlist' }),
  item('b1', 'Book', { name: 'Dracula', creator: 'Bram Stoker' }),
  cd('c1', '2026-01-01', { names: ['Razorblade Romance'] }),
  item('x1', 'Figure', { name: 'Frieren', series: 'Frieren' }),
];

const found = (query: string, list: readonly Item[] = items) => summon(list, [], query);
const ids = (groups: ReadonlyArray<ReadonlyArray<{ id: string }>>) => groups.map((g) => g.map((t) => t.id));

describe('SU2 what a name brings up', () => {
  it('books by volume first, then figures and Pops on rows of their own, a short series name counting', () => {
    const s = found('jujutsu kaisen');
    expect(ids(s.books)).toEqual([['m1', 'm2', 'm5']]);
    expect(ids(s.figures)).toEqual([['f1', 'p1']]);
    expect(ids(found('jjk').books)).toEqual([['m1', 'm2', 'm5']]);
  });

  it('forgives a typo, finds a maker, a kind and a CD, and puts CDs after the books', () => {
    expect(ids(found('jujutsu kaisn').books)).toEqual([['m1', 'm2', 'm5']]);
    expect(ids(found('stoker').books)).toEqual([['b1']]);
    expect(ids(found('razorblade').books)).toEqual([['c1']]);
    expect(ids(found('him').books)).toEqual([['c1']]);
    expect(ids(found('pop').figures)).toEqual([['p1']]);
    const both = [...items, cd('c2', '2026-01-01', { names: ['Jujutsu Score'] })];
    expect(ids(found('jujutsu', both).books)).toEqual([['m1', 'm2', 'm5'], ['c2']]);
  });

  it('a number picks that volume of a series named with it', () => {
    expect(ids(found('jujutsu 2').books)).toEqual([['m2']]);
    expect(ids(found('jujutsu 9').books)).toEqual([]);
    expect(found('2').books).toEqual([]);
  });

  it('nothing typed, only spaces or marks, or a name nobody has, brings nothing', () => {
    for (const q of ['', '   ', '!?', 'zzzzzz']) expect(found(q)).toMatchObject({ books: [], figures: [], total: 0, more: 0 });
  });

  it('more than the most drawn: the first ones are shown and the rest counted', () => {
    const many = Array.from({ length: SHOWN_MOST + 7 }, (_, i) => manga(`v${i}`, i + 1));
    const s = found('jujutsu', many);
    expect(s.books.flat()).toHaveLength(SHOWN_MOST);
    expect([s.total, s.more]).toEqual([SHOWN_MOST + 7, 7]);
    expect(s.books[0]![0]!.id).toBe('v0');
  });

  it('a wished thing is marked as not yours', () => {
    expect(found('jujutsu').books[0]!.map((t) => t.owned)).toEqual([true, true, false]);
  });
});

describe('SU3 what you have', () => {
  it('counts what is yours and names what is missing', () => {
    expect(found('jujutsu').answer).toBe('You have 2 of 3 volumes, 1 figure and 1 Pop. Missing: volume 5.');
    expect(found('stoker').answer).toBe('You have 1 book. Nothing is missing.');
    expect(found('razorblade').answer).toBe('You have 1 CD. Nothing is missing.');
  });

  it('volumes missing in a row are a run; more than four other things are only counted', () => {
    const run = [manga('a', 1), ...[2, 3, 4, 6].map((v) => manga(`w${v}`, v, { status: 'Wishlist' }))];
    expect(found('jujutsu', run).answer).toBe('You have 1 of 5 volumes. Missing: volumes 2 to 4, 6.');
    const wished = ['a', 'b', 'c', 'd', 'e'].map((n) => item(n, 'Figure', { name: `Gojo ${n}`, status: 'Wishlist' }));
    expect(found('gojo', wished).answer).toBe('You do not have any of it. Missing: 5 things.');
    expect(found('gojo', wished.slice(0, 2)).answer).toBe('You do not have any of it. Missing: Gojo a (figure); Gojo b (figure).');
  });

  it('says so when nothing is like that', () => {
    expect(found('zzzzzz').answer).toBe('Nothing like that in any room.');
    expect(found('').answer).toBe('Empty. Call a name and it appears.');
  });
});

describe('SU1 names to call', () => {
  it('the series with the most figures and Pops first, at most six; with none, the longest series', () => {
    expect(callNames(items)).toEqual(['Jujutsu Kaisen', 'Frieren']);
    expect(callNames([manga('m', 1)])).toEqual(['Jujutsu Kaisen']);
    expect(callNames([])).toEqual([]);
    const lots = Array.from({ length: 9 }, (_, i) => item(`f${i}`, 'Figure', { series: `Series ${i}` }));
    expect(callNames(lots)).toHaveLength(6);
  });
});

describe('SU5 where it stands', () => {
  const where = (id: string, parts: readonly RoomPart[] = []) => whereIs(items, parts, id);
  it('in the Library, the Crypt, on the wheel, or nowhere', () => {
    expect(where('m1')).toMatchObject({ room: 'lib', text: expect.stringMatching(/^In the Library, on .+\.$/) });
    expect(where('p1')).toMatchObject({ room: 'crypt', text: expect.stringMatching(/^In the Crypt, on .+\.$/) });
    expect(where('c1')).toEqual({ room: 'choir', text: 'On the wheel in the Choir.' });
    expect(where('m5')).toEqual({ text: 'On your wish list; it has no place.' });
  });

  it('in the unpacking box; a kept place in the Choir', () => {
    expect(where('m1', [{ id: BOX_ID, kind: 'box', order: ['m1'] } as RoomPart])).toEqual({ text: 'In the unpacking box.' });
    const lost = [item('c9', 'CD', { name: 'Lost one', status: 'Wishlist' })];
    expect(whereIs(lost, [{ id: 'wheel', kind: 'wheel', order: ['c9'] } as RoomPart], 'c9')).toEqual({ room: 'choir', text: 'A place is kept for it on the wheel in the Choir.' });
  });

  it('a thing with a saved place in the Library says its board', () => {
    const parts: RoomPart[] = [
      { id: 'k1', kind: 'bookcase', room: 'lib', x: 0, name: 'Oak' } as RoomPart,
      { id: placeId('b1'), kind: 'place', at: { room: 'lib', on: 'k1:s1', x: 0, pose: 'stand' } } as RoomPart,
    ];
    expect(where('b1', parts).text).toContain('Oak');
  });
});

describe('the edges', () => {
  it('nothing typed calls nothing in the other rooms either', () => {
    for (const q of ['', '  ', '?']) expect([...calledIds(items, q)]).toEqual([]);
    expect([...calledIds(items, 'stoker')]).toEqual(['b1']);
  });

  it('the most drawn counts every row together', () => {
    const mixed = [...Array.from({ length: 150 }, (_, i) => manga(`v${i}`, i + 1)), ...Array.from({ length: 100 }, (_, i) => item(`g${i}`, 'Figure', { series: 'Jujutsu Kaisen' }))];
    const s = found('jujutsu', mixed);
    expect([...s.books, ...s.figures].flat()).toHaveLength(SHOWN_MOST);
    expect(s.more).toBe(50);
  });

  it('a wished thing with a place says the place is kept', () => {
    const parts: RoomPart[] = [
      { id: 'k1', kind: 'bookcase', room: 'lib', x: 0, name: 'Oak' } as RoomPart,
      { id: placeId('m5'), kind: 'place', at: { room: 'lib', on: 'k1:s1', x: 0, pose: 'stand' } } as RoomPart,
    ];
    expect(whereIs(items, parts, 'm5').text).toMatch(/^A place is kept for it\. In the Library, on Oak/);
  });

  it('a CD shows the owner’s own photo of its case', () => {
    const s = summon(items, [{ id: lookId('c1'), kind: 'look', cover: 'my-case' } as RoomPart], 'razorblade');
    expect(s.books[0]![0]!.item.photos).toEqual(['my-case']);
  });
});
