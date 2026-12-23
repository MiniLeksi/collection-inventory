// @vitest-environment node
// What the Library shows, from the collection and the saved rooms (spec L2, L3, L5 and L8, package P5a).
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import type { Item, ItemType } from '../domain/item';
import { libraryOf, type Library } from './library';
import { BOX_ID, lookId, placeId, seriesLookId, type RoomPart } from './parts';
import { prototypeStart } from './reference/homes';
import { brokenPromises } from './reference/promises';
import { homeFrom, partsOf, withLooks } from './saving';
import { overlaps, type Thing } from './things';

const item = (id: string, patch: Partial<Item> = {}): Item => ({ id, type: 'Manga', names: ['Berserk'], status: 'Owned', createdAt: '', updatedAt: '', ...patch });
const volumes = (name: string, n: number, patch: Partial<Item> = {}): Item[] =>
  Array.from({ length: n }, (_, i) => item(`${name}-${i + 1}`, { names: [name], volume: i + 1, ...patch }));
const book = (id: string, name: string, patch: Partial<Item> = {}) => item(id, { type: 'Book', names: [name], ...patch });
const ids = (l: Library) => l.things.map((t) => t.id);
const onShelf = (l: Library, id: string) => l.things.find((t) => t.id === id)!;

/** The promises checker (written apart from the rules) on what the Library shows. */
function faults(library: Library): string[] {
  const spots = Object.fromEntries(library.things.map((t) => [t.id, t.spot]));
  const things = new Map(library.things.map((t) => [t.id, { id: t.id, shape: 'book', name: t.id, ...t.size } satisfies Thing]));
  const thing = (id: string) => things.get(id)!;
  const state = { spots, box: [] };
  const home = {
    here: { wall: library.wall, state, hangings: [], thing },
    there: { wall: { room: 'crypt' as const, bookcases: [], shelves: [], built: { bay: 0, box: 0 } }, state: { spots: {}, box: [] }, hangings: [], thing },
  };
  return brokenPromises(home, new Set(Object.keys(spots)));
}

describe('a Library nobody has arranged yet (L2)', () => {
  it('L2: given no books, the three bookcases of the approved room stand empty', () => {
    const l = libraryOf([], []);
    expect(l.wall.bookcases.map((c) => [c.name, c.x])).toEqual([['By the window', 0], ['Late nights', 1100], ['By the door', 2420]]);
    expect(l.things).toEqual([]);
    expect(l.boxed).toBe(0);
  });

  it('L2: puts a series together in volume order, everything alphabetical, whatever order the items come in', () => {
    const items = [book('dracula', 'Dracula'), ...volumes('Berserk', 3).reverse(), ...volumes('akira', 2), book('zen', 'Zen'), ...volumes('Dorohedoro', 2)];
    expect(ids(libraryOf(items, []))).toEqual(['akira-1', 'akira-2', 'Berserk-1', 'Berserk-2', 'Berserk-3', 'Dorohedoro-1', 'Dorohedoro-2', 'dracula', 'zen']);
    expect(libraryOf([...items].reverse(), [])).toEqual(libraryOf(items, []));
  });

  it('L2: a one-shot stands after the numbered volumes of its name, and volume 0 before 1', () => {
    const items = [item('x', { names: ['Gantz'] }), item('one', { names: ['Gantz'], volume: 1 }), item('zero', { names: ['Gantz'], volume: 0 })];
    expect(ids(libraryOf(items, []))).toEqual(['zero', 'one', 'x']);
  });

  it('L2: only the manga and books I own are on the shelves', () => {
    const others: Item[] = (['CD', 'Figure', 'Funko Pop'] as ItemType[]).map((type) => item(type, { type, names: [type] }));
    const items = [...others, item('wished', { status: 'Wishlist', volume: 2 }), item('owned', { volume: 1 }), book('novel', 'Novel')];
    const l = libraryOf(items, []);
    expect(ids(l)).toEqual(['owned', 'novel']);
    expect(l.boxed).toBe(0);
    expect(l.things.every((t) => t.owned)).toBe(true);
  });

  it('L2: the first volume of a series that has a picture stands cover out, the others as spines', () => {
    const items = volumes('Berserk', 4).map((i, n) => (n >= 1 ? { ...i, photos: [`hash${n}`] } : i));
    const l = libraryOf(items, []);
    expect(l.things.map((t) => t.spot.pose)).toEqual(['stand', 'face', 'stand', 'stand']);
  });

  it('L2: a book with a picture but no series stands as a spine', () => {
    expect(libraryOf([book('b', 'B', { photos: ['h'] })], []).things[0]!.spot.pose).toBe('stand');
  });

  it('L2: with many books it fills shelf after shelf and adds bookcases, nothing floating or covering anything', () => {
    const items = Array.from({ length: 30 }, (_, s) => volumes(`Series ${s}`, 12, { photos: ['h'] })).flat();
    const l = libraryOf(items, []);
    expect(l.things).toHaveLength(360);
    expect(l.wall.bookcases.length).toBeGreaterThan(3);
    expect(l.wall.bookcases.slice(3).map((c) => c.name)).toEqual(l.wall.bookcases.slice(3).map((_, i) => `Bookcase ${i + 4}`));
    expect(faults(l)).toEqual([]);
  });

  it('L2: 1,000 books all find a shelf', () => {
    const l = libraryOf(Array.from({ length: 100 }, (_, s) => volumes(`S${s}`, 10)).flat(), []);
    expect(l.things).toHaveLength(1000);
    expect(new Set(l.things.map((t) => t.id)).size).toBe(1000);
  });

  it('L2: any collection is shown whole, with nothing floating, covering or sticking out', async () => {
    const anyItem = fc.record({
      type: fc.constantFrom<ItemType>('Manga', 'Book', 'CD', 'Figure', 'Funko Pop'),
      name: fc.oneof(fc.constantFrom('A', 'B', 'Berserk', '呪術廻戦', 'x'.repeat(200), ''), fc.string({ maxLength: 8 })),
      volume: fc.option(fc.integer({ min: 0, max: 40 }), { nil: undefined }),
      wished: fc.boolean(),
      photo: fc.boolean(),
    });
    await fc.assert(
      fc.property(fc.array(anyItem, { maxLength: 90, size: 'max' }), (made) => {
        const items = made.map((m, n) => item(`i${n}`, { type: m.type, names: [m.name], volume: m.volume, status: m.wished ? 'Wishlist' : 'Owned', photos: m.photo ? ['h'] : undefined }));
        const l = libraryOf(items, []);
        const expected = items.filter((i) => (i.type === 'Manga' || i.type === 'Book') && i.status === 'Owned').map((i) => i.id);
        expect(ids(l).toSorted()).toEqual(expected.toSorted());
        expect(faults(l)).toEqual([]);
      }),
      { numRuns: 60 },
    );
  });

  it("L2: the owner's saved book sizes are used on the shelves", () => {
    const l = libraryOf([item('a', { volume: 1 }), item('b', { volume: 2 })], [{ id: lookId('a'), kind: 'look', w: 60, h: 100 }]);
    expect(onShelf(l, 'a').size).toEqual({ w: 60, h: 100 });
    expect(onShelf(l, 'b').spot.x).toBe(60);
  });

  it('L2: a book carried to the Crypt or packed in the box is not shelved a second time', () => {
    const parts: RoomPart[] = [{ id: BOX_ID, kind: 'box', order: ['Berserk-2'] }, { id: placeId('Berserk-3'), kind: 'place', at: { room: 'crypt', on: 'floor', x: 400, pose: 'stand' } }];
    const l = libraryOf(volumes('Berserk', 3), parts);
    expect(ids(l)).toEqual(['Berserk-1']);
    expect(l.boxed).toBe(1);
  });
});

const caseAt = (id: string, x: number, more: Record<string, unknown> = {}): RoomPart => ({ id, kind: 'bookcase', room: 'lib', x, name: id, ...more });
const place = (id: string, [on, x]: readonly [string, number], more: Record<string, unknown> = {}): RoomPart => ({ id: placeId(id), kind: 'place', at: { room: 'lib', on, x, pose: 'stand', ...more } });

describe('an arranged Library (L3)', () => {
  it('L3: a figure carried in that cannot stand where it was saved is counted in the box too', () => {
    const figure: Item = { ...volumes('Nue', 1)[0]!, id: 'nue', type: 'Figure' };
    const l = libraryOf([figure, ...volumes('Berserk', 1)], [caseAt('c1', 0), place('Berserk-1', ['c1:s1', 0]), place('nue', ['c1:s1', 0])]);
    expect(ids(l)).toEqual(['Berserk-1']);
    expect(l.boxed).toBe(1);
  });

  const items = volumes('Berserk', 6, { photos: ['h'] });

  it('L3: each book stands where and how it was saved, and the rest wait in the box', () => {
    const parts = [
      caseAt('c1', 200),
      place('Berserk-1', ['c1:s2', 40]),
      place('Berserk-2', ['c1:s2', 100], { pose: 'face' }),
      place('Berserk-3', ['c1:s3', 0], { pose: 'flat' }),
      place('Berserk-4', ['Berserk-3', 5], { pose: 'flat', flipped: true }),
    ];
    const l = libraryOf(items, parts);
    expect(ids(l)).toEqual(['Berserk-1', 'Berserk-2', 'Berserk-3', 'Berserk-4']);
    expect(onShelf(l, 'Berserk-1').box).toMatchObject({ x: 300, w: 28, h: 146 });
    expect(onShelf(l, 'Berserk-2').box).toMatchObject({ x: 360, w: 99, h: 146 });
    expect(onShelf(l, 'Berserk-3').box).toMatchObject({ w: 146, h: 28 });
    expect(onShelf(l, 'Berserk-4').spot).toMatchObject({ flipped: true, pose: 'flat' });
    expect(onShelf(l, 'Berserk-4').board).toBe('c1, third shelf');
    expect(l.boxed).toBe(2);
    expect(l.wall.bookcases.map((c) => c.id)).toEqual(['c1']);
  });

  it('L3: keeps saved bookcase sizes, rows and dividers', () => {
    const rows = [{ id: 's1', height: 100, thickness: 20 }];
    const dividers = [{ id: 'd', x: 300, thickness: 14, from: 's1', to: 's1' }];
    const l = libraryOf(items, [caseAt('c1', 0, { width: 500, rows, dividers })]);
    expect(l.wall.bookcases).toEqual([{ id: 'c1', x: 0, name: 'c1', width: 500, rows, dividers }]);
  });

  it('L3: a wishlist book whose place is kept is shown as not mine; a wishlist book with no place is not in the box', () => {
    const wished = item('w', { status: 'Wishlist', volume: 7, names: ['Berserk'] });
    const l = libraryOf([...items, wished, item('w2', { status: 'Wishlist', volume: 8 })], [caseAt('c1', 0), place('w', ['c1:s1', 0])]);
    expect(onShelf(l, 'w').owned).toBe(false);
    expect(l.boxed).toBe(6);
  });

  it('L3: a deleted item is not shown, and what rested on it waits in the box', () => {
    const l = libraryOf(items.slice(1), [caseAt('c1', 0), place('Berserk-1', ['c1:s1', 0], { pose: 'flat' }), place('Berserk-2', ['Berserk-1', 0], { pose: 'flat' })]);
    expect(ids(l)).toEqual([]);
    expect(l.boxed).toBe(5);
  });

  it('L3: what cannot stand where it was saved waits in the box, never drawn floating or on top of something', () => {
    const parts = [
      caseAt('c1', 0),
      place('Berserk-1', ['c1:s1', 10]),
      place('Berserk-2', ['c1:s1', 20]), // on top of the first one (two devices put books on one spot)
      place('Berserk-3', ['c9:s1', 0]), // its bookcase is gone
      place('Berserk-4', ['c1:s1', 690]), // past the end of the shelf
      place('Berserk-5', ['Berserk-6', 0]), // two that stand on each other
      place('Berserk-6', ['Berserk-5', 0]),
    ];
    const l = libraryOf(items, parts);
    expect(ids(l)).toEqual(['Berserk-1']);
    expect(l.boxed).toBe(5);
  });

  it('L3: a figure carried into the Library is drawn too, not lost', () => {
    const figure = item('nue', { type: 'Figure', names: ['Nue'] });
    const cd = item('cd', { type: 'CD', names: ['Join Me'] });
    const l = libraryOf([figure, cd], [caseAt('c1', 0), place('nue', ['c1:s1', 0]), place('cd', ['c1:s1', 200])]);
    expect(ids(l)).toEqual(['nue', 'cd']);
  });

  it('L3: every book of the approved Library is shown where it stands there', async () => {
    const start = await prototypeStart('lib');
    const books = Object.keys(start.home.here.state.spots).filter((id) => start.base(id).shape === 'book');
    const collection = books.map((id) => {
      const t = start.base(id);
      return item(id, { type: t.cd ? 'CD' : 'Manga', names: [t.name], status: t.placeOnly ? 'Wishlist' : 'Owned' });
    });
    // The approved sizes go in as looks, so each book is as wide and tall as it is in the prototype.
    const saved = partsOf(start.home).filter((p) => p.kind !== 'look');
    const sizes = books.map((id): RoomPart => ({ id: lookId(id), kind: 'look', w: start.home.here.thing(id).w, h: start.home.here.thing(id).h }));
    const library = libraryOf(collection, [...saved, ...sizes]);
    const expected = homeFrom(partsOf(start.home), { here: 'lib', base: withLooks(start.base) }).here.state.spots;
    // Books that rest on a decoration cannot be drawn until decorations are (P13a).
    const onDecoration = books.filter((id) => expected[id]!.on in expected && start.base(expected[id]!.on).shape === 'decoration');
    const shown = books.filter((id) => !onDecoration.includes(id));
    expect(ids(library).toSorted()).toEqual(shown.toSorted());
    expect(shown.length).toBeGreaterThan(100);
    for (const t of library.things) expect(t.spot, t.id).toEqual(expected[t.id]);
  });

  it('L4: Roman numerals follow the series setting, by any of the series’ names', () => {
    const series = volumes('Berserk', 2).map((i) => ({ ...i, names: ['Berserk', 'ベルセルク'] }));
    const l = libraryOf([...series, ...volumes('Monster', 1)], [{ id: seriesLookId('Berserk'), kind: 'series', roman: true }]);
    expect(l.things.map((t) => t.spine.number)).toEqual(['I', 'II', '1']);
    const odd = libraryOf(series, [{ id: seriesLookId('Berserk'), kind: 'series', roman: 'yes' }]);
    expect(odd.things.map((t) => t.spine.number)).toEqual(['1', '2']);
  });

  it('L8: does not change what it was given', () => {
    const parts = [caseAt('c1', 0), place('Berserk-1', ['c1:s1', 10]), place('gone', ['c1:s1', 200])];
    const before = structuredClone({ parts, items });
    libraryOf(items, parts);
    expect({ parts, items }).toEqual(before);
  });

  it('L3: reading order is bookcase by bookcase, shelf by shelf from the top, left to right, piles from the bottom', () => {
    const many = volumes('V', 6);
    const parts = [
      caseAt('c2', 1100),
      caseAt('c1', 0),
      place('V-1', ['c2:s1', 0]),
      place('V-2', ['c1:s2', 0]),
      place('V-3', ['c1:s1', 100], { pose: 'flat' }),
      place('V-4', ['V-3', 0], { pose: 'flat' }),
      place('V-5', ['c1:s1', 0]),
      place('V-6', ['c1:s1', 400]),
    ];
    const l = libraryOf(many, parts);
    expect(ids(l)).toEqual(['V-5', 'V-3', 'V-4', 'V-6', 'V-2', 'V-1']);
    for (const a of l.things) for (const b of l.things) if (a !== b) expect(overlaps(a.box, b.box)).toBe(false);
  });
});
