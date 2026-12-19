// The two rooms and the unpacking box they share (package P4b stage 4c, carried over from the prototype's rooms.js:
// `OWN`, `around`, `enter` and `carry`). Each room keeps its own wall, bookcases, shelves and what stands where; the
// box goes with the owner through the door. Stickers on things in the box coming along wait for P13a (decision 124).
import { pack, type RoomState } from './actions';
import { layoutFor, type Furnished } from './carpentry';

/** Where the owner is, and the other room. Both carry the same box. */
export interface Home {
  here: Furnished;
  there: Furnished;
}

export interface Walked {
  home: Home;
  say: string;
  changed: boolean;
}

const withBox = (room: Furnished, box: readonly string[]): Furnished => ({ ...room, state: { ...room.state, box, push: '' } });

/** The room here after an action in it; the other room sees the same box. */
export function actedHere(home: Home, state: RoomState): Home {
  return { here: { ...home.here, state }, there: { ...home.there, state: { ...home.there.state, box: state.box } } };
}

/** Through the door: the other room is where the owner is now. The box comes along; nothing in either room moves. */
export function walk(home: Home): Home {
  const box = home.here.state.box;
  return { here: withBox(home.there, box), there: withBox(home.here, box) };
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
