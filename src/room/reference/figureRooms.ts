// Rooms with figures and Pops for the tests of their look (figureLooks.test.ts, figureSits.test.ts): one bookcase of two
// rows, each change saved and read back as in the app, and what must be true after every change.
import { expect } from 'vitest';
import type { Item } from '../../domain/item';
import { layoutFor } from '../carpentry';
import type { Act } from '../editing';
import { scaleAll } from '../figureLooks';
import type { Home } from '../home';
import { thingOfItem } from '../itemThings';
import { libraryHome } from '../library';
import { lookId, placeId, type RoomPart } from '../parts';
import { partsOf } from '../saving';
import { rectOf, rootOf } from '../support';
import { brokenPromises } from './promises';

const thing = (id: string): Item => ({ id, type: id.startsWith('p') ? 'Funko Pop' : id.startsWith('b') ? 'Manga' : 'Figure', names: [id], status: 'Owned', createdAt: '', updatedAt: '' });
/** Two rows 720 wide, 240 and 170 high, well clear of the window. */
const oak: RoomPart = { id: 'c1', kind: 'bookcase', room: 'lib', x: 3000, name: 'Oak', width: 720, rows: [{ id: 's1', height: 240, thickness: 14 }, { id: 's2', height: 170, thickness: 14 }] };
export const at = (id: string, x: number, more: { on?: string; view?: number; pose?: string } = {}): RoomPart => ({ id: placeId(id), kind: 'place', at: { room: 'lib', on: 'c1:s1', pose: 'stand', x, ...more } });
export const look = (id: string, more: object): RoomPart => ({ id: lookId(id), kind: 'look', ...more });

/** What each home was read from: a changed one is saved and read back, as in the app. */
const from = new WeakMap<Home, { items: readonly Item[]; parts: readonly RoomPart[] }>();
function read(items: readonly Item[], parts: readonly RoomPart[]): Home {
  const home = libraryHome(items, parts).shown;
  from.set(home, { items, parts });
  return home;
}
const idsOf = (parts: readonly RoomPart[]) => parts.flatMap((p) => (p.kind === 'place' ? [p.id.slice('place:'.length)] : p.kind === 'box' ? (p.order as string[]) : []));
export const homeOf = (parts: readonly RoomPart[]): Home => read([...new Set(idsOf(parts))].map(thing), [oak, ...parts]);
export const spots = (h: Home) => h.here.state.spots;
export const looks = (h: Home) => h.here.state.looks ?? {};
export const rect = (h: Home, id: string) => rectOf(layoutFor(h.here), spots(h), id);
export const shelf = (h: Home, id: string) => rootOf(layoutFor(h.here), spots(h), id)[0];
export function run(h: Home, act: Act) {
  const { home, say, changed } = act(h, () => '', []);
  const { items, parts } = from.get(h)!;
  const again = read(items, partsOf(home, parts));
  expect(spots(again)).toEqual(spots(home)); // reading it back moves nothing: all of it may stand there
  return { home: again, say, changed };
}
export const bases = (h: Home) => new Map(from.get(h)!.items.map((i) => [i.id, thingOfItem(i)]));
export const scale = (h: Home, ids: readonly string[], to: number | { percent: number; ratio?: number }) => {
  const { percent, ratio } = typeof to === 'number' ? { percent: to, ratio: undefined } : to;
  return run(h, scaleAll({ ids, percent, bases: bases(h), ratioOf: () => ratio }));
};
export const everything = (h: Home) => new Set([...Object.keys(spots(h)), ...h.here.state.box]);
export const sound = (h: Home, was: Home) => {
  expect(brokenPromises(h, everything(was))).toEqual([]);
  for (const id of Object.keys(spots(was))) expect([id, shelf(h, id)]).toEqual([id, shelf(was, id)]);
};
