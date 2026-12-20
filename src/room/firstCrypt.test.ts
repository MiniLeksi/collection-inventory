// @vitest-environment node
// The first Crypt (package P10a, spec CR2, CR3, CR6 and CR7): furnished as the approved room, every figure and Pop on
// it by the rules, what finds no place in the box, and the Library untouched by it.
import { describe, expect, it } from 'vitest';
import type { Item, ItemType } from '../domain/item';
import { libraryHome, libraryOf } from './library';
import type { RoomPart } from './parts';
import { brokenPromises } from './reference/promises';

const item = (id: string, type: ItemType, extra: Partial<Item> = {}): Item => ({ id, type, names: [id], status: 'Owned', createdAt: '2026-01-01', updatedAt: '2026-01-01', ...extra });
const figures = (n: number) => Array.from({ length: n }, (_, i) => item(`f${String(i).padStart(3, '0')}`, 'Figure', { series: `Series ${i % 12}` }));
const pops = (n: number) => Array.from({ length: n }, (_, i) => item(`p${String(i).padStart(3, '0')}`, 'Funko Pop', { series: `Series ${i % 7}` }));
const owned = (items: readonly Item[]) => new Set(items.map((i) => i.id));
const oak: RoomPart = { id: 'c1', kind: 'bookcase', room: 'lib', x: 0, name: 'Oak' };

describe('CR3, CR7 the first Crypt', () => {
  it('is the approved room\'s furniture, saves nothing, and holds every one of 150 figures and 40 Pops on a place, in a room that keeps every promise', () => {
    const items = [...figures(150), ...pops(40)];
    const found = libraryOf(items, [], 'crypt');
    expect(found.wall.bookcases.map((c) => c.name)).toEqual(['Behind glass', 'The undead', 'Pop graves', 'The gallery', 'The vault']);
    expect(found.wall.shelves.map((s) => s.name)).toEqual(['Plinth', 'Crypt shelf']);
    expect(found.things).toHaveLength(190);
    expect(found.boxed).toBe(0);
    const arranged = libraryHome(items, [], 'crypt');
    expect(arranged.basis.here.wall.bookcases).toEqual([]); // nothing saved
    expect(brokenPromises(arranged.shown, owned(items))).toEqual([]);
  });

  it('puts figures before Pops, and a series together, whatever order the collection comes in', () => {
    const series = ['Beta', 'Alpha', 'Gamma'];
    const figs = figures(30).map((f, i) => ({ ...f, series: series[i % 3]! }));
    const items = [...pops(10).map((p) => ({ ...p, series: 'Alpha' })), ...figs];
    const reading = (list: readonly Item[]) => libraryOf(list, [], 'crypt').things; // in reading order: the case from the left, shelf from the top, left to right
    const things = reading(items);
    expect(things.slice(0, 30).every((t) => t.item.type === 'Figure')).toBe(true);
    expect(things.slice(0, 30).map((t) => t.item.series)).toEqual([...Array(10).fill('Alpha'), ...Array(10).fill('Beta'), ...Array(10).fill('Gamma')]);
    expect(reading(items.toReversed()).map((t) => `${t.id}@${t.spot.on}:${t.spot.x}`)).toEqual(things.map((t) => `${t.id}@${t.spot.on}:${t.spot.x}`));
  });

  it('what finds no place waits in the box, and nothing is lost', () => {
    const items = pops(900);
    const found = libraryOf(items, [], 'crypt');
    expect(found.things.length).toBeGreaterThan(100);
    expect(found.boxed).toBeGreaterThan(0);
    expect(found.things.length + found.boxed).toBe(900);
    expect(brokenPromises(libraryHome(items, [], 'crypt').shown, owned(items))).toEqual([]);
  });
});

describe('CR2, CR6 who stands where', () => {
  const all = [item('m1', 'Manga'), item('b1', 'Book'), item('f1', 'Figure'), item('p1', 'Funko Pop'), item('d1', 'CD'), item('w1', 'Figure', { status: 'Wishlist' })];

  it('the Crypt holds figures and Pops I own; the Library holds manga and books; a CD and a wish are in neither', () => {
    expect(libraryOf(all, [], 'crypt').things.map((t) => t.id).sort()).toEqual(['f1', 'p1']);
    expect(libraryOf(all, []).things.map((t) => t.id).sort()).toEqual(['b1', 'm1']);
    expect(libraryOf(all, [], 'crypt').box).toEqual([]);
  });

  it('a Library never arranged shelves its books on the spot, so they do not wait in the Crypt\'s box', () => {
    expect(libraryOf(all, [], 'crypt').boxed).toBe(0);
  });

  it('a Library arranged before: its books with no place wait in the Crypt\'s box too, and the Crypt\'s figures in the Library\'s', () => {
    const arranged = [oak];
    expect(libraryOf(all, arranged, 'crypt').box.map((t) => t.id).sort()).toEqual(['b1', 'm1']);
    const cryptSaved: RoomPart[] = [{ id: 'k9', kind: 'bookcase', room: 'crypt', x: 0, name: 'Stone', shape: 'stone' } as RoomPart];
    expect(libraryOf(all, [...arranged, ...cryptSaved]).box.map((t) => t.id).sort()).toEqual(['b1', 'f1', 'm1', 'p1']);
  });
});
