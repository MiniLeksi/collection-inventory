// Several chosen things moved at once (spec MT3 to MT8, decision 199; the prototype's "Select several"): picked up from
// the shelves and out of the unpacking box, each with what lies on it, and let go side by side in the order they stood,
// put on a shelf from a list, or put in the box. Pure, like moving.ts and unpacking.ts; side by side itself is row.ts.
import { dropRefusal, pack, saved, type Outcome, type RoomState } from './actions';
import { crateOf } from './aim';
import { layoutFor } from './carpentry';
import type { Act, Done } from './editing';
import { actedHere, type Home } from './home';
import type { Library, LibraryThing } from './library';
import { Placer, STANDING } from './place';
import { aimRow, rowOnBoard, type Row, type Unit } from './row';
import { loadOf, rectOf, rootOf, type Layout } from './support';
import { posed, type Spots } from './things';
import { MOVED_IN_BOX, SHELF_GONE } from './unpacking';

/** Said when one of them went elsewhere a moment ago (another device moved or deleted it). */
export const ONE_GONE = 'One of them is no longer here, so nothing moved.';

/** Things picked up together: in the order they stood, each with what lies on it, and the room without them. */
export interface Group {
  units: readonly Unit[];
  rest: Spots;
}

/** The chosen ones that nothing chosen carries: the others go along with what they stand on. */
function carriers(L: Layout, spots: Spots, ids: readonly string[]): string[] {
  const carried = new Set(ids.flatMap((id) => loadOf(L, spots, id).slice(1)));
  return ids.filter((id) => !carried.has(id));
}

/** Shelf by shelf as the room lists them, then from left to right, then from the bottom of a pile up. */
function asTheyStand(L: Layout, spots: Spots, ids: readonly string[]): string[] {
  const shelf = new Map(L.boards.map((b, i) => [b.id, i]));
  const at = new Map(ids.map((id) => [id, { shelf: shelf.get(rootOf(L, spots, id)[0]) ?? 0, ...rectOf(L, spots, id) }]));
  return ids.toSorted((p, q) => {
    const [a, b] = [at.get(p)!, at.get(q)!];
    return a.shelf - b.shelf || a.x - b.x || b.y - a.y;
  });
}

const pick = (spots: Spots, ids: readonly string[]): Spots => Object.fromEntries(ids.map((k) => [k, spots[k]!]));

/** Picks them all up; refused when one is gone, or when something lying across books would fall. */
export function pickUpAll(L: Layout, { spots, box }: Pick<RoomState, 'spots' | 'box'>, ids: readonly string[]): Group | { say: string } {
  const chosen = new Set(ids);
  const boxed = box.filter((k) => chosen.has(k));
  const shelved = [...chosen].filter((k) => spots[k]);
  if (boxed.length + shelved.length !== chosen.size) return { say: ONE_GONE };
  const roots = asTheyStand(L, spots, carriers(L, spots, shelved));
  const loads = roots.map((id) => loadOf(L, spots, id));
  const taken = loads.length ? new Placer(L).take(spots, loads.flat()) : { spots };
  if (!taken.spots) return { say: taken.say! };
  const alone = chosen.size === 1;
  const stood = loads.map(([id, ...load]): Unit => ({ id: id!, how: posed(alone ? spots[id!]! : { ...spots[id!]!, angle: 0 }), up: pick(spots, load) }));
  return { units: [...stood, ...boxed.map((id): Unit => ({ id, how: STANDING, up: {} }))], rest: taken.spots };
}

/** The one that goes under the pointer when this one is held: itself, or the chosen one it lies on. */
export const holderOf = ({ units }: Group, id: string): string => units.find((u) => u.id === id || id in u.up)!.id;

const refused = (state: RoomState, say: string): Outcome => ({ state, say, changed: false });
const everyOne = (units: readonly Unit[]) => units.flatMap((u) => [u.id, ...Object.keys(u.up)]);
const isAre = (n: number) => (n === 1 ? 'is' : 'are');

const sameSpot = (a: Spots[string] | undefined, b: Spots[string]) => !!a && a.on === b.on && a.x === b.x && a.pose === b.pose && (a.angle ?? 0) === (b.angle ?? 0);

/**
 * The room after they landed: what did not fit goes into the box, or stays there. A decoration and a kept place never
 * go into the box (B-009): when one of those does not fit, nothing moves.
 */
function landed(L: Layout, state: RoomState, { group, on, row }: { group: Group; on: string; row: Row }): Outcome {
  const left = everyOne(group.units.filter((u) => !row.done.includes(u)));
  const homeless = left.find((k) => L.thing(k).shape === 'decoration' || L.thing(k).placeOnly);
  if (homeless) return refused(state, `${L.thing(homeless).name} does not fit there, so nothing moved.`);
  const placed = everyOne(row.done);
  if (!left.length && placed.every((k) => sameSpot(state.spots[k], row.spots[k]!))) return refused(state, ''); // let go where they stood
  const out = new Set(placed);
  const box = [...state.box.filter((k) => !out.has(k)), ...left.filter((k) => !state.box.includes(k))];
  const all = placed.length + left.length;
  const where = `on: ${L.board(on)!.name}.`;
  const say = left.length ? `${placed.length} of ${all} ${isAre(placed.length)} ${where} ${left.length} did not fit and ${isAre(left.length)} in the unpacking box.` : `${all === 1 ? 'It is' : all === 2 ? 'Both are' : `All ${all} are`} ${where}`;
  return saved(L, { ...state, spots: row.spots, box }, say);
}

/** An action on several things, wherever each of them is in the room here. */
const onAll = (ids: readonly string[], f: (L: Layout, state: RoomState, more: { group: Group; home: Home }) => Outcome) =>
  (home: Home): Done => {
    const { state } = home.here;
    const L = layoutFor(home.here);
    const group = pickUpAll(L, state, ids);
    const o = 'say' in group ? refused(state, group.say) : f(L, state, { group, home });
    return { home: actedHere(home, o.state), say: o.say, changed: o.changed };
  };

/** Those on the shelves into the box, with what lies on them; with `before`, all of them at that place in it. */
function intoTheBox(L: Layout, state: RoomState, { group, before }: { group: Group; before?: string | null }): Outcome {
  const all = everyOne(group.units);
  const shelved = all.filter((k) => state.spots[k]);
  const packed = shelved.length ? pack(L, state, shelved) : { state, say: '', changed: false };
  if (before === undefined || (shelved.length && !packed.changed)) return packed;
  const box = placedBefore(packed.state.box, all, before);
  const moved = box.some((k, i) => k !== packed.state.box[i]);
  return { state: { ...packed.state, box }, say: packed.say || (moved ? MOVED_IN_BOX : ''), changed: packed.changed || moved };
}

/** The box with these, in this order, before the first thing from `before` on that is not one of them; null is the end. */
function placedBefore(box: readonly string[], ids: readonly string[], before: string | null): string[] {
  const moving = new Set(ids);
  const from = before === null ? -1 : box.indexOf(before);
  const next = from < 0 ? undefined : box.slice(from).find((k) => !moving.has(k));
  const rest = box.filter((k) => !moving.has(k));
  return rest.toSpliced(next === undefined ? rest.length : rest.indexOf(next), 0, ...ids.filter((k) => box.includes(k)));
}

/** Let go with the held one's top left corner at x, y (room units), worked out again on the room as it is stored now. */
export const dropTogether = ({ ids, held, x, y }: { ids: readonly string[]; held: string; x: number; y: number }): Act =>
  onAll(ids, (L, state, { group, home }) => {
    const aim = aimRow(L, { ...group, held: holderOf(group, held) }, { x, y, crate: crateOf(home.here.wall) });
    if (aim.kind === 'box') return intoTheBox(L, state, { group });
    if (aim.kind === 'none') return refused(state, dropRefusal(aim.why));
    return landed(L, state, { group, on: aim.on, row: aim });
  });

/** Onto a shelf chosen from the list, after what else stands there (spec MT2). */
export const putTogether = ({ ids, board }: { ids: readonly string[]; board: string }): Act =>
  onAll(ids, (L, state, { group }) => {
    const b = L.board(board);
    if (!b) return refused(state, SHELF_GONE);
    const placer = new Placer(L);
    const row = rowOnBoard(placer, group.rest, { units: group.units, on: board, x: placer.end(group.rest, b) });
    return row.done.length ? landed(L, state, { group, on: board, row }) : refused(state, dropRefusal(placer.why));
  });

/** Into the unpacking box; dragged onto a place in the open box, at that place (null: the end). */
export const packTogether = ({ ids, before }: { ids: readonly string[]; before?: string | null }): Act => onAll(ids, (L, state, { group }) => intoTheBox(L, state, { group, before }));

/** The one question for all of them before they go in the box; null when none that the owner has would. */
export function togetherQuestion(home: Home, ids: readonly string[]): string | null {
  const { spots } = home.here.state;
  const L = layoutFor(home.here);
  const chosen = new Set(ids.filter((k) => spots[k]));
  const going = new Set([...chosen].flatMap((k) => loadOf(L, spots, k)));
  if (![...going].some((k) => L.thing(k).shape !== 'decoration' && !L.thing(k).placeOnly)) return null;
  const more = going.size > chosen.size ? ' What lies on top goes along.' : '';
  return `Put ${chosen.size === 1 ? 'the one you chose' : `these ${chosen.size}`} in the unpacking box?${more}`;
}

const standsOn = (t: LibraryThing) => t.spot.on;

/**
 * What `Shift` and a press adds (spec MT1): all from the last chosen one to this one, along the shelf both stand on or
 * in the box both wait in; else only this one.
 */
export function upTo({ things, box }: Pick<Library, 'things' | 'box'>, from: string | undefined, to: string): string[] {
  const ends = (all: readonly LibraryThing[]) => [from, to].map((id) => all.findIndex((t) => t.id === id)).sort((a, b) => a - b) as [number, number];
  const between = (all: readonly LibraryThing[]) => {
    const [a, b] = ends(all);
    return a < 0 ? null : all.slice(a, b + 1).map((t) => t.id);
  };
  const last = things.find((t) => t.id === to);
  const shelf = last ? things.filter((t) => standsOn(t) === standsOn(last)).sort((a, b) => a.spot.x - b.spot.x) : [];
  return between(shelf) ?? between(box) ?? [to];
}
