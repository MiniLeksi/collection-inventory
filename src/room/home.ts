// The two rooms and the unpacking box they share (package P4b stage 4c, carried over from the prototype's rooms.js:
// `OWN`, `around`, `enter` and `carry`). Each room keeps its own wall, bookcases, shelves and what stands where; the
// box and the owner's looks (a book's own size) go with the owner through the door (bug B-008). Stickers on things in the box coming along wait for P13a (decision 124).
import { pack, type RoomState } from './actions';
import { layoutFor, type Furnished } from './carpentry';

/** Where the owner is, and the other room. Both carry the same box. */
export interface Home {
  here: Furnished;
  there: Furnished;
  /** The Choir's wheel (package P11a), when the home was opened with the collection: room/wheel.ts. */
  wheel?: Wheel;
}

/** The CDs on the Choir's wheel, in order, and every CD the owner has (only those may go on it). */
export interface Wheel {
  order: readonly string[];
  cds: ReadonlySet<string>;
  /** Those on the wheel that are not the owner's any more: a kept place, shown faint (decision 176). */
  missing: ReadonlySet<string>;
}

export interface Walked {
  home: Home;
  say: string;
  changed: boolean;
}

/** What both rooms share: the unpacking box and the owner's looks. The prototype keeps both outside its rooms. */
type Shared = Pick<RoomState, 'box' | 'looks'>;
const sharedOf = ({ box, looks }: RoomState): Shared => ({ box, ...(looks ? { looks } : {}) });

const withShared = (room: Furnished, shared: Shared): Furnished => {
  const { looks: _, ...state } = room.state;
  return { ...room, state: { ...state, ...shared, push: '' } };
};

/** The room here after an action in it; the other room sees the same box and looks. */
export function actedHere(home: Home, state: RoomState): Home {
  const { looks: _, ...there } = home.there.state;
  return { ...home, here: { ...home.here, state }, there: { ...home.there, state: { ...there, ...sharedOf(state) } } };
}

/** Through the door: the other room is where the owner is now. The box and looks come along; nothing moves. */
export function walk(home: Home): Home {
  const shared = sharedOf(home.here.state);
  return { ...home, here: withShared(home.there, shared), there: withShared(home.here, shared) };
}

/**
 * Into the box, and the box taken to the other room. What cannot go in the box (a decoration is put away, a kept
 * place is freed) stays out, and then the owner stays here.
 */
export function carry(home: Home, ids: readonly string[]): Walked {
  const { here } = home;
  const out = ids.filter((k) => !here.state.box.includes(k));
  const packed = out.length ? pack(layoutFor(here), here.state, out) : { state: here.state, say: '', changed: false };
  const now = actedHere(home, packed.state);
  if (!ids.every((k) => packed.state.box.includes(k))) return { home: now, say: packed.say, changed: packed.changed };
  const one = ids.length === 1;
  return { home: walk(now), say: `${one ? 'It is' : 'They are'} in the unpacking box. Drag ${one ? 'it' : 'them'} to a place here.`, changed: true };
}

/**
 * A name for a new bookcase or wall shelf: the start and one more than the highest number either room uses with it,
 * or any of `also` (the screen passes every stored part's name, so a part this version cannot read is never written
 * over, and a new row's or divider's neighbours; decision 146). Both rooms are saved side by side under these names,
 * so the same name in both would keep only one.
 */
export function newId(home: Home, start: string, also: Iterable<string> = []): string {
  const used = [...[home.here, home.there].flatMap((r) => [...r.wall.bookcases, ...r.wall.shelves].map((o) => o.id)), ...also];
  const numbers = used.filter((id) => id.startsWith(start)).map((id) => Number(id.slice(start.length)) || 0);
  return `${start}${Math.max(0, ...numbers) + 1}`;
}
