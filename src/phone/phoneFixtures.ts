// A small made-up collection for the phone's tests (no real data, the repo is public): two manga series with gaps,
// a figure and a Funko Pop that join a series through its alternative name, books, and CDs.
import { createItem, emptyInput, type Item, type ItemInput } from '../domain/item';

const at = new Date('2026-12-17T10:00:00.000Z');
let counter = 0;

/** An item with only what the test names; ids are readable so failures say which one. */
export function made(id: string, input: Partial<ItemInput> & { type: ItemInput['type']; name: string }, price?: number): Item {
  counter += 1;
  const { name, ...rest } = input;
  const item = createItem({ ...emptyInput(input.type), ...rest, names: [name, ...(rest.names ?? []).slice(1)], price: price === undefined ? '' : String(price) }, new Date(at.getTime() + counter), id);
  return item;
}

interface Run {
  name: string;
  creator: string;
  prefix: string;
  have: number[];
  wished: number[];
}

const volumes = ({ name, creator, prefix, have, wished }: Run): Item[] => [
  ...have.map((v) => made(`${prefix}${v}`, { type: 'Manga', name, creator, volume: String(v) })),
  ...wished.map((v) => made(`${prefix}${v}`, { type: 'Manga', name, creator, volume: String(v), status: 'Wishlist' }, 7)),
];

const range = (from: number, to: number, except: number[] = []) => Array.from({ length: to - from + 1 }, (_, i) => from + i).filter((n) => !except.includes(n));

/** Berserk: 13 of 14 volumes (7 is wished for). Jujutsu Kaisen: 10 of 11 (7 is not even wished for, 12 is). */
export function sampleCollection(): Item[] {
  return [
    ...volumes({ name: 'Berserk', creator: 'Kentaro Miura', prefix: 'ber', have: range(1, 14, [7]), wished: [7] }),
    // Volume 1 also knows the series as "JJK", so the Funko Pop with series "JJK" joins it (ADR 0007).
    ...volumes({ name: 'Jujutsu Kaisen', creator: 'Gege Akutami', prefix: 'jjk', have: range(1, 11, [7]), wished: [12] }).map((i) => (i.id === 'jjk1' ? { ...i, names: ['Jujutsu Kaisen', 'JJK'] } : i)),
    made('nue', { type: 'Figure', name: 'Nue', series: 'Jujutsu Kaisen', publisher: 'Good Smile' }),
    made('gojo', { type: 'Funko Pop', name: 'Satoru Gojo', series: 'JJK', number: '1110' }),
    made('pochita', { type: 'Funko Pop', name: 'Pochita', series: 'Chainsaw Man', number: '1677', status: 'Wishlist' }, 12),
    made('zero', { type: 'Figure', name: 'Zero Two', series: 'Darling in the Franxx', status: 'Wishlist' }, 60),
    made('dracula', { type: 'Book', name: 'Dracula', creator: 'Bram Stoker', publisher: 'Penguin' }),
    made('neuro', { type: 'Book', name: 'Neuromancer', creator: 'William Gibson', status: 'Wishlist' }, 8),
    made('join', { type: 'CD', name: 'Join Me', creator: 'HIM', year: '2003' }),
    made('razor', { type: 'CD', name: 'Razorblade Romance', creator: 'HIM', year: '2000' }),
    made('hounds', { type: 'CD', name: 'Hounds of Love', creator: 'Kate Bush', year: '1985', status: 'Wishlist' }, 15),
  ];
}
