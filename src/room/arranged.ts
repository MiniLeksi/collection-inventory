// The home as the screen shows it, and as the owner's next change starts from (package P6, spec M2 and M3). The saved
// home is the "basis"; what is "shown" differs in two ways: a Library never arranged is shelved on the spot (decision
// 131), and a thing whose saved place cannot be drawn (room/drawable.ts) waits in the unpacking box, or, for a wish,
// loses its kept place. Nothing here writes: the owner's next change saves the shown home (room/editing.ts).
import { layoutFor, type Furnished } from './carpentry';
import { drawable } from './drawable';
import { actedHere, type Home } from './home';
import type { RoomPart } from './parts';
import { homeFrom } from './saving';
import type { Spots, Thing } from './things';
import type { Wall } from './wall';

export interface Arranged {
  /** The home as saved. */
  basis: Home;
  /** The home as shown, which the owner acts on. */
  shown: Home;
  /** Things whose saved place cannot be drawn, in either room. */
  hidden: readonly string[];
}

/** What the screen shows of the room here: its wall, the places that can be drawn, and those left out. */
export interface ShownRoom {
  wall: Wall;
  spots: Spots;
  hidden: readonly string[];
  /** Things with no place in either room that wait in the box all the same: new books (package P9, spec U1). */
  waiting?: readonly string[];
}

/** True for a thing that goes into the box when it cannot stand where it was saved: not a decoration, not a wish. */
const boxable = (t: Thing) => t.shape !== 'decoration' && !t.placeOnly;

/**
 * The basis with the room here as shown: things left out go into the box, unless they are decorations or wishes, and
 * after them the new ones that wait there. The box's order is what the owner sees.
 */
export function arrangedHome(basis: Home, room: ShownRoom): Arranged {
  const { here, there } = basis;
  // Two devices can leave a thing both placed and in the box (one put it up, the other packed something else): placed wins, as libraryOf shows it.
  const placed = new Set([...Object.keys(room.spots), ...Object.keys(there.state.spots)]);
  const kept = here.state.box.filter((id) => !placed.has(id));
  const listed = new Set([...kept, ...room.hidden.filter((id) => boxable(here.thing(id)))]);
  const box = [...listed, ...(room.waiting ?? []).filter((id) => !listed.has(id) && !placed.has(id))];
  const state = { ...here.state, spots: room.spots, box };
  const shown = actedHere({ ...basis, here: { ...here, wall: room.wall } }, state);
  return { basis, shown, hidden: [...room.hidden, ...hiddenThere(basis.there)] };
}

/** What cannot be drawn in the other room. It is not shown yet, so nothing of it is tidied; undo still checks it. */
function hiddenThere(there: Furnished): string[] {
  return drawable(layoutFor(there), there.state.spots).hidden;
}

/** The saved home as shown, for rooms whose things are given by `base` (no first arrangement): the Crypt, and tests. */
export function savedArrangement(parts: readonly RoomPart[], base: (id: string) => Thing): Arranged {
  const basis = homeFrom(parts, { here: 'lib', base });
  const { spots, hidden } = drawable(layoutFor(basis.here), basis.here.state.spots);
  return arrangedHome(basis, { wall: basis.here.wall, spots, hidden });
}
