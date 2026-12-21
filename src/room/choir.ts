// The owner's changes to the Choir's wheel (package P11a, spec CH2 and CH3, the prototype's choir.js): one place on
// or back, off the wheel into the unpacking box, and from the box back onto the wheel. They are actions on the home
// like any other (room/editing.ts), so they are saved, synced and undone the same way; the wheel's order is written
// only by them, so a change in the Library or the Crypt never writes it.
import type { Item } from '../domain/item';
import type { Done } from './editing';
import { actedHere, type Home, type Wheel } from './home';
import { libraryHome } from './library';
import type { RoomPart } from './parts';
import { withWheel } from './wheel';

export { WHEEL_ID } from './parts';

export const NOT_ON_WHEEL = 'It is no longer on the wheel.';
export const ONLY_ONE = 'It is the only CD on the wheel.';
export const NOT_IN_BOX = 'It is not in the unpacking box.';
export const ONLY_CDS = 'Only a CD can go on the wheel.';

/** One CD on the wheel, as the Choir shows it. */
export interface ChoirCd {
  id: string;
  item: Item;
}

export interface Choir {
  /** In the wheel's order. */
  wheel: readonly ChoirCd[];
}

/** The Choir: the CDs on the wheel, in order. Pure, and as cheap as opening the Library (the same answer is kept). */
export function choirOf(items: readonly Item[], parts: readonly RoomPart[]): Choir {
  const byId = new Map(items.map((i) => [i.id, i]));
  const order = libraryHome(items, parts).shown.wheel?.order ?? [];
  return { wheel: order.map((id) => ({ id, item: byId.get(id)! })) };
}

const refused = (home: Home, say: string): Done => ({ home, say, changed: false });

/** The home with the wheel in a new order, written over the stored wheel when the action is saved. */
function turned(home: Home, { wheel, order, say }: { wheel: Wheel; order: readonly string[]; say: string }): Done {
  return { home: { ...home, wheel: { ...wheel, order } }, say, changed: true, also: (parts) => withWheel(parts, order) };
}

/** One place on (d = 1) or back (d = -1); from the last place on goes to the first, and the other way round. */
export const turnOnWheel =
  ({ id, d }: { id: string; d: 1 | -1 }) =>
  (home: Home): Done => {
    const { wheel } = home;
    const i = wheel?.order.indexOf(id) ?? -1;
    if (!wheel || i < 0) return refused(home, NOT_ON_WHEEL);
    const N = wheel.order.length;
    if (N < 2) return refused(home, ONLY_ONE);
    const order = wheel.order.filter((k) => k !== id);
    order.splice((i + d + N) % N, 0, id);
    return turned(home, { wheel, order, say: `Moved one place ${d > 0 ? 'on' : 'back'}.` });
  };

/** Off the wheel, to the end of the unpacking box (decision 89: the CD panel's one way out). */
export const offWheel =
  (id: string) =>
  (home: Home): Done => {
    const { wheel } = home;
    if (!wheel?.order.includes(id)) return refused(home, NOT_ON_WHEEL);
    const state = home.here.state;
    const boxed = actedHere(home, { ...state, box: [...state.box.filter((k) => k !== id), id] });
    return turned(boxed, { wheel, order: wheel.order.filter((k) => k !== id), say: `${home.here.thing(id).name} is in the unpacking box.` });
  };

/** From the unpacking box onto the wheel, after `after` when that is on the wheel, else in the first place (decision 88). */
export const onWheel =
  ({ id, after }: { id: string; after?: string }) =>
  (home: Home): Done => {
    const { wheel } = home;
    const state = home.here.state;
    if (!wheel?.cds.has(id)) return refused(home, ONLY_CDS);
    if (!state.box.includes(id)) return refused(home, NOT_IN_BOX);
    const order = wheel.order.filter((k) => k !== id);
    order.splice(after ? order.indexOf(after) + 1 : 0, 0, id);
    const unboxed = actedHere(home, { ...state, box: state.box.filter((k) => k !== id) });
    return turned(unboxed, { wheel, order, say: `${home.here.thing(id).name} is on the wheel.` });
  };
