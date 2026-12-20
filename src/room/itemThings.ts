// An item of the collection as a thing in a room, at its first size (spec L2). The owner's own sizes are the saved
// looks, applied by room/saving.ts. A book's size varies a little from book to book, always the same for one book.
import type { Item, ItemType } from '../domain/item';
import { textNumber } from './spines';
import type { Thing } from './things';

type Size = Pick<Thing, 'shape' | 'w' | 'h' | 'cd'>;

const SIZES: Record<ItemType, (id: string) => Size> = {
  Manga: () => ({ shape: 'book', w: 28, h: 146 }),
  Book: (id) => ({ shape: 'book', w: 26 + (textNumber(id) % 9), h: 132 + (textNumber(id) % 15) }),
  CD: () => ({ shape: 'book', w: 20, h: 124, cd: true }),
  Figure: () => ({ shape: 'figure', w: 60, h: 100 }),
  'Funko Pop': () => ({ shape: 'pop', w: 62, h: 100 }),
};

/** The thing an item is. A wishlist item only keeps its place (decision 84). */
export function thingOfItem(item: Item): Thing {
  return { id: item.id, name: item.names[0] ?? '', ...SIZES[item.type](item.id), ...(item.status === 'Wishlist' ? { placeOnly: true } : {}) };
}
