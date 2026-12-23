// The owner's moves in the unpacking box (package P9, spec U4 to U6; the prototype's box.js): the order, out onto a
// shelf, back in at a place, and Delete. Each is an action on the home, saved and undone like any other (editing.ts).
// The rules of the shelves are actions.ts and aim.ts; this only applies them to what is in the box.
import { drop, dropRefusal, toBoard, type Outcome, type RoomState } from './actions';
import { aimAt, crateOf } from './aim';
import { layoutFor } from './carpentry';
import type { Done } from './editing';
import { actedHere, type Home } from './home';
import { intoBox } from './moving';
import { STANDING } from './place';
import type { Layout } from './support';

export const NOT_IN_BOX = 'It is no longer in the box.';
export const SHELF_GONE = 'That shelf is no longer there.';
export const MOVED_IN_BOX = 'Moved in the box.';

/** An action on things that are in the box; refused when one of them is not there any more. */
export function inBox(ids: readonly string[], f: (L: Layout, state: RoomState, home: Home) => Outcome): (home: Home) => Done {
  return (home) => {
    const box = new Set(home.here.state.box);
    if (!ids.every((id) => box.has(id))) return { home, say: NOT_IN_BOX, changed: false };
    const o = f(layoutFor(home.here), home.here.state, home);
    return { home: actedHere(home, o.state), say: o.say, changed: o.changed };
  };
}

/** The box with `id` taken from where it is and put before `before`, or at the end. */
function orderedBy(box: readonly string[], id: string, before: string | null): string[] {
  const rest = box.filter((k) => k !== id);
  const at = before ? rest.indexOf(before) : -1;
  return rest.toSpliced(at < 0 ? rest.length : at, 0, id);
}

const reorder = (state: RoomState, id: string, before: string | null): Outcome => {
  const box = orderedBy(state.box, id, before);
  const changed = box.some((k, i) => k !== state.box[i]);
  return { state: changed ? { ...state, box } : state, say: changed ? MOVED_IN_BOX : '', changed };
};

/** Moves a thing in the box before another one, or to the end. */
export const moveInBox = ({ id, before }: { id: string; before: string | null }) => inBox([id], (_, state) => (before === id ? { state, say: '', changed: false } : reorder(state, id, before)));

/** One place earlier or later among the things the screen shows (`among`, in order): the box may hold others. */
export const stepInBox = ({ id, d, among }: { id: string; d: 1 | -1; among: readonly string[] }) =>
  inBox([id], (_, state) => {
    const shown = among.filter((k) => state.box.includes(k));
    const next = shown[shown.indexOf(id) + d];
    if (next === undefined) return { state, say: '', changed: false };
    // Later: before whatever follows that neighbour in the saved order, so just after it.
    return reorder(state, id, d < 0 ? next : (state.box[state.box.indexOf(next) + 1] ?? null));
  });

/** Out of the box onto a shelf, after what stands there, upright; what does not fit stays in the box. */
export const putOn = ({ ids, board }: { ids: readonly string[]; board: string }) =>
  inBox(ids, (L, state) => (L.board(board) ? toBoard(L, state, { ids, board, how: () => STANDING }) : { state, say: SHELF_GONE, changed: false }));

/** A thing dragged out of the box, let go with its top left corner at x, y (room units): it lands, or stays in the box. */
export const dropFromBox = ({ id, x, y }: { id: string; x: number; y: number }) =>
  inBox([id], (L, state, home) => {
    const carried = { id, how: STANDING, rest: state.spots, up: {} };
    const aim = aimAt(L, carried, { x, y, crate: crateOf(home.here.wall) });
    if (aim.kind === 'box') return { state, say: '', changed: false }; // it is there already
    if (aim.kind === 'none') return { state, say: dropRefusal(aim.why), changed: false };
    return drop(L, state, { id, how: STANDING, on: aim.on, x: aim.x });
  });

/** A thing dragged from a shelf onto the open box: into the box, at the place it was let go. */
export const packAt = ({ id, before }: { id: string; before: string | null }) => {
  const pack = intoBox(id);
  return (home: Home): Done => {
    const done = pack(home);
    const { state } = done.home.here;
    if (!done.changed || !state.box.includes(id)) return done;
    return { ...done, home: actedHere(done.home, { ...state, box: orderedBy(state.box, id, before) }) };
  };
};

/** Out of the box and out of the collection (the screen asked first). `name` is what the screen calls it. */
export const deleteFromBox = ({ id, name }: { id: string; name: string }) => {
  const take = inBox([id], (_, state) => ({ state: { ...state, box: state.box.filter((k) => k !== id) }, say: `${name} is deleted.`, changed: true }));
  return (home: Home): Done => {
    const done = take(home);
    return done.changed ? { ...done, gone: [id] } : done;
  };
};
