// The order Tab goes in the Library with the wood as stops (package P7a, spec W1): a plate before its bookcase's books.
import { describe, expect, it } from 'vitest';
import type { Item } from '../../domain/item';
import { libraryOf } from '../library';
import { inReadingOrder, type Stop } from './woodOrder';

const item = (id: string, volume: number): Item => ({ id, type: 'Manga', names: ['Berserk'], volume, status: 'Owned', createdAt: '', updatedAt: '' });
const name = (s: Stop) => (s.kind === 'thing' ? s.thing.id : s.kind === 'bookcase' ? `plate ${s.bookcase.id}` : `shelf ${s.shelf.id}`);

describe('W1 the stops in reading order', () => {
  it('an empty Library: only the plates, along the wall', () => {
    const { wall, things } = libraryOf([], []);
    expect(inReadingOrder({ things, bookcases: wall.bookcases, shelves: wall.shelves }).map(name)).toEqual(['plate c1', 'plate c2', 'plate c3']);
  });

  it('each plate comes just before its own bookcase’s books, and a wall shelf before what stands on it', () => {
    const items = Array.from({ length: 120 }, (_, i) => item(`b${i}`, i + 1));
    const { wall, things } = libraryOf(items, []);
    const shelves = [{ id: 'w1', x: 1000, y: 300, w: 80, name: 'Wall shelf 1' }];
    const order = inReadingOrder({ things, bookcases: wall.bookcases, shelves }).map(name);
    const c2 = things.find((t) => t.bookcase === 'c2')!.id;
    expect(order.slice(0, 2)).toEqual(['plate c1', 'b0']);
    expect(order.indexOf('shelf w1')).toBe(order.indexOf('plate c2') - 1); // at 1000, before c2 at 1100
    expect(order.indexOf(c2)).toBe(order.indexOf('plate c2') + 1);
    expect(order.filter((s) => !s.startsWith('plate') && !s.startsWith('shelf'))).toEqual(things.map((t) => t.id));
  });
});
