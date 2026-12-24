// What the owner does to a room (package P4b, carried over from the prototype's `toBoard`, `pack`, `pose`, `lean`,
// `slip`, `nudge`, `settleIn` and `save`). Each action takes the room and gives the room after it, with the sentence
// the prototype shows. A refused action gives the room unchanged, with the reason. Never changes anything in place.
import { Placer, STANDING, type How } from './place';
import { bridges, gapsOn, leansOn, loadOf, onTop, pileExtent, rectOf, restingOn, rowOn, settle, surfaceOf, type Layout } from './support';
import type { Board } from './bookcase';
import { posed, sizeOf, type Box, type Look, type Spots } from './things';

/** One room as the owner arranges it: where things stand, and what is in the unpacking box (shared by both rooms). */
export interface RoomState {
  spots: Spots;
  box: readonly string[];
  /** Nudging: the thing and direction last stopped by something, so pressing again goes past it. */
  push?: string;
  /** The owner's own looks for things, by thing; only their sizes matter here. */
  looks?: Readonly<Record<string, Look>>;
}

export interface Outcome {
  state: RoomState;
  say: string;
  /** False when the action was refused and nothing changed. */
  changed: boolean;
}

const refused = (state: RoomState, say: string): Outcome => ({ state, say, changed: false });

/** Saves a change: books left with nothing to lean on stand straight, and the sentence says so. */
export function saved(L: Layout, state: RoomState, say: string): Outcome {
  const [spots, straightened] = settle(L, state.spots);
  if (!straightened.length) return { state, say, changed: true };
  const one = straightened.length === 1;
  const who = one ? `${L.thing(straightened[0]!).name} has` : `${straightened.length} books have`;
  return { state: { ...state, spots }, say: `${say} ${who} nothing to lean on now, so ${one ? 'it stands' : 'they stand'} straight.`, changed: true };
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** Moves things to a board, after what stands there, in the order given. What does not fit goes into the box. */
export function toBoard(L: Layout, state: RoomState, { ids, board, how }: { ids: readonly string[]; board: string; how?: (id: string) => How }): Outcome {
  const placer = new Placer(L);
  const was: Record<string, How> = Object.fromEntries(ids.map((k) => [k, state.spots[k] ? posed(state.spots[k]!) : STANDING]));
  const taken = placer.take(state.spots, ids);
  if (!taken.spots) return refused(state, taken.say!);
  const b = L.board(board)!;
  const standing = (k: string) => (ids.length > 1 && !L.thing(k).views ? STANDING : was[k]!);
  const r = placer.putAll(taken.spots, { ids, how: how ?? standing, on: board, x: placer.end(taken.spots, b), up: placer.up });
  if (!r.done.length) return refused(state, 'No gap wide enough on that one.');
  // A decoration or a kept place never goes into the box (bug B-009): if one does not fit, nothing moves.
  const homeless = r.rest.find((k) => L.thing(k).shape === 'decoration' || L.thing(k).placeOnly);
  if (homeless) return refused(state, `${L.thing(homeless).name} does not fit on that one, so nothing moved.`);
  const box = [...state.box.filter((k) => !r.done.includes(k)), ...r.rest.filter((k) => !state.box.includes(k))];
  const rest = r.rest.length ? ` ${r.rest.length} did not fit and ${plural(r.rest.length, 'is', 'are')} in the box.` : '';
  return saved(L, { ...state, spots: r.spots, box }, `${r.done.length === 1 ? 'It is' : `${r.done.length} books are`} on: ${b.name}.${rest}`);
}

/** Takes things off: those of the collection go into the box, decorations are put away, kept places are freed. */
export function pack(L: Layout, state: RoomState, ids: readonly string[]): Outcome {
  const placer = new Placer(L);
  const taken = placer.take(state.spots, ids);
  if (!taken.spots) return refused(state, taken.say!);
  const all = [...ids, ...Object.keys(placer.up)];
  const items = all.filter((k) => L.thing(k).shape !== 'decoration' && !state.box.includes(k) && !L.thing(k).placeOnly);
  const decorations = all.filter((k) => L.thing(k).shape === 'decoration');
  return saved(L, { ...state, spots: taken.spots, box: [...state.box, ...items] }, packSay(items.length, decorations, { L, carried: Object.keys(placer.up).length > 0 }));
}

function packSay(items: number, decorations: readonly string[], { L, carried }: { L: Layout; carried: boolean }): string {
  if (!items) {
    if (!decorations.length) return 'Its place is free again.';
    return `${decorations.length === 1 ? `${L.thing(decorations[0]!).name} is` : 'They are'} put away. Decorate brings another one.`;
  }
  if (items === 1) return `It is in the unpacking box.${decorations.length ? ' The decoration on it is put away.' : ''}`;
  return `${items} are in the unpacking box${decorations.length ? ', decorations are put away.' : carried ? ', with what lay on top.' : '.'}`;
}

/** A change of how one thing stands: upright, lying, cover out, turned, leaning, another pose of a figure. */
export type PoseChange = Partial<How>;

/**
 * Changes how a thing stands, keeping its middle where it was. `quiet` gives no sentence when refused (used by
 * lean, which tries smaller angles).
 */
export function pose(L: Layout, state: RoomState, { id, change, quiet }: { id: string; change: PoseChange; quiet?: boolean }): Outcome {
  const P = state.spots;
  const c = P[id]!;
  const i = L.thing(id);
  const n = posed({ ...c, ...change });
  const was = sizeOf(i, c)[0];
  const now = sizeOf(i, n);
  if (now[0] === was && now[1] === sizeOf(i, c)[1] && n.pose === c.pose) return saved(L, { ...state, spots: { ...P, [id]: { ...n, on: c.on, x: c.x } } }, 'Changed.');
  if (onTop(P, id).length || restingOn(L, P, id).length) return refused(state, 'Take off what lies on top first.');
  const placer = new Placer(L);
  const result = posedSpots(placer, { P, id, n, change });
  const no = (say: string) => refused(state, quiet ? '' : say);
  if (typeof result === 'string') return no(result);
  if (result) return saved(L, { ...state, spots: result }, 'Changed.');
  const b = surfaceOf(L, P, c.on);
  return no(now[1] > ('c' in b ? b.c : 0) ? 'It is too tall for that spot.' : 'It needs a wider gap for that. Try Make a gap.');
}

/** The spots with the thing in its new pose, a reason it cannot be, or null when there is no gap for it. */
function posedSpots(placer: Placer, { P, id, n, change }: { P: Spots; id: string; n: How; change: PoseChange }): Spots | string | null {
  const c = P[id]!;
  const i = placer.L.thing(id);
  const R = without(P, id);
  const b = surfaceOf(placer.L, R, c.on);
  const want = c.x + (sizeOf(i, c)[0] - sizeOf(i, n)[0]) / 2; // keeps its middle where it was
  placer.why = '';
  if ('on' in b) return placer.put(R, { id, how: n, on: c.on, x: want }) ?? onThingRefusal(placer.why);
  return posedOnBoard(placer, { R, b, id }, { n, change, middle: c.x + sizeOf(i, c)[0] / 2, want });
}

function onThingRefusal(why: string): string {
  if (why === 'tall') return 'It is too tall for that spot.';
  return why && why !== 'wide' ? `There it would cover ${why}.` : 'It will not balance there like that.';
}

interface Repose {
  n: How;
  change: PoseChange;
  /** The middle of the thing as it stood. */
  middle: number;
  /** Where its left end goes to keep that middle. */
  want: number;
}

/** In its new pose on a board, in the gap it stood in: leaning on what is at that end of the gap, or standing. */
function posedOnBoard(placer: Placer, { R, b, id }: { R: Spots; b: Board; id: string }, r: Repose): Spots | string | null {
  const i = placer.L.thing(id);
  if (sizeOf(i, r.n)[1] > b.c) return null;
  const g = gapsOn(placer.L, R, b).find((q) => q[0] <= r.middle && q[1] >= r.middle);
  if (!g || g[1] - g[0] < sizeOf(i, r.n)[0] - 0.01) return null;
  const N = leanedOrStraight(placer.L, { R, on: b.id, id, g }, r);
  if (typeof N === 'string') return N;
  if ((b.odd || i.views || bridges(placer.L, N).length) && (!placer.fits(N, [id]) || !placer.firm(R, N, b.id))) return onBoardRefusal(placer.why, !!i.views);
  return N;
}

/** A leaning thing goes to the end of the gap it leans towards; with nothing to lean on there it stands, if it was only standing up. */
function leanedOrStraight(L: Layout, { R, on, id, g }: { R: Spots; on: string; id: string; g: [number, number] }, { n, change, want }: Repose): Spots | string {
  const i = L.thing(id);
  const w = sizeOf(i, n)[0];
  const x = n.angle ? (n.angle > 0 ? g[1] - w : g[0]) : within(g, w, want);
  const N = { ...R, [id]: { ...n, on, x } };
  if (!n.angle || (Math.abs(x - want) <= 70 && leansOn(L, N, id))) return N;
  if (!change.pose) return 'There is nothing close enough to lean on that way.';
  const straight = posed({ ...n, angle: 0 });
  return { ...N, [id]: { ...straight, on, x: within(g, sizeOf(i, straight)[0], want) } };
}

/** As near to x as fits in the gap g, for a thing w wide. */
const within = (g: readonly [number, number], w: number, x: number) => Math.max(g[0], Math.min(g[1] - w, x));

function onBoardRefusal(why: string, figure: boolean): string {
  if (why === 'tall') return 'It is too tall for that spot.';
  return figure && why ? `There it would cover ${why}.` : 'Something lies across the top there. Move that first.';
}

const without = (P: Spots, id: string): Spots => {
  const N = { ...P };
  delete N[id];
  return N;
};

/** Leans a book as far as `angle` (degrees, below zero to the left), or as far as it can go towards it. */
export function lean(L: Layout, state: RoomState, { id, angle }: { id: string; angle: number }): Outcome {
  const k = angle < 0 ? -1 : 1;
  const now = state.spots[id]!.angle ?? 0;
  let last = ''; // a refusal that is said even when trying quietly ("Take off what lies on top first.")
  for (let t = Math.abs(angle); t >= 0; t -= 2) {
    if (t * k === now) return refused(state, now === angle ? last : now ? 'It cannot lean further there.' : 'It needs something close by to lean on, and room to tilt.');
    const r = pose(L, state, { id, change: { angle: t * k }, quiet: true });
    if (r.changed) return r;
    last = r.say || last;
  }
  return refused(state, last);
}

/** A thing slid to x along what it stands on, or null; `hit` says what stopped it ('end', 'lid', 'no' or a thing). */
function slip(placer: Placer, P: Spots, { id, x }: { id: string; x: number }): { spots: Spots | null; hit: string } {
  const b = surfaceOf(placer.L, P, P[id]!.on);
  placer.why = '';
  return 'on' in b ? { spots: slipOnThing(placer, P, { id, x, b }), hit: '' } : slipOnBoard(placer, P, { id, x, b });
}

/** On top of a thing it is placed again, and must land exactly there. */
function slipOnThing(placer: Placer, P: Spots, { id, x, b }: { id: string; x: number; b: Box }): Spots | null {
  const R = placer.take(P, [id]).spots;
  const N = R && placer.put(R, { id, how: posed(P[id]!), on: P[id]!.on, x, up: placer.up, reach: 0 });
  return N && Math.abs(rectOf(placer.L, N, id).x - b.x - x) < 0.01 ? N : null;
}

/** Along a board it may not pass the ends, a neighbour or a divider, nor leave something lying across books to fall. */
function slipOnBoard(placer: Placer, P: Spots, { id, x, b }: { id: string; x: number; b: Board }): { spots: Spots | null; hit: string } {
  const L = placer.L;
  const e = pileExtent(L, P, { id, how: P[id]! });
  const [l, r] = [x + e.l, x + e.r];
  if (l < -0.01 || r > b.w + 0.01) return { spots: null, hit: 'end' };
  const blocked = (b.blocked ?? []).map(([p, q]) => ({ k: 'no', x: p, w: q - p }));
  const hit = [...rowOn(L, P, b).filter((q) => q.k !== id), ...blocked].find((q) => l < q.x + q.w - 0.01 && r > q.x + 0.01);
  if (hit) return { spots: null, hit: hit.k };
  const N = placer.keep(P, { ...P, [id]: { ...P[id]!, x } });
  if (!N) return { spots: null, hit: 'lid' };
  const free = !!b.bookcase && !b.odd && !bridges(L, N).length;
  return { spots: free || placer.fits(N, loadOf(L, N, id)) ? N : null, hit: '' };
}

/** How far one press of Move left or Move right goes. */
const STEP = 4;

/**
 * Moves a thing a few pixels left (d = -1) or right (d = 1). Stopped by something, it tells what; pressed again the
 * same way, it jumps past to the next gap. `run` (a held button) never jumps.
 */
export function nudge(L: Layout, state: RoomState, { id, d, run }: { id: string; d: 1 | -1; run?: boolean }): Outcome {
  const o = state.spots[id];
  if (!o) return refused(state, '');
  const placer = new Placer(L);
  let hit = '';
  for (let k = STEP; k > 0; k--) {
    const r = slip(placer, state.spots, { id, x: o.x + d * k });
    if (r.spots) return saved(L, { ...state, spots: r.spots, push: '' }, 'Moved.');
    hit = r.hit;
  }
  return run ? refused(state, '') : stopped(placer, state, { id, d, hit });
}

/** Stopped: why, or (pressed again the same way) on past it to the next gap. */
function stopped(placer: Placer, state: RoomState, { id, d, hit }: { id: string; d: 1 | -1; hit: string }): Outcome {
  const L = placer.L;
  const P = state.spots;
  const o = P[id]!;
  const why = placer.why;
  if (P[o.on]) return refused(state, why && why !== 'tall' ? `It touches ${why}.` : 'Further that way it would tip over.');
  if (hit === 'lid') return refused(state, `${L.thing(placer.lid).name} lies across the top and would fall. Move that first.`);
  const N = jumped(placer, P, { id, d });
  if (!N) return refused(state, hit === 'end' ? 'That is the end of the shelf.' : 'No gap further that way.');
  if (state.push !== id + d) return refused({ ...state, push: id + d }, `${touches(L, { P, hit, why, onBookcase: !!L.board(o.on)?.bookcase })}. Press again to go past.`);
  return saved(L, { ...state, spots: N, push: '' }, 'Moved.');
}

function touches(L: Layout, { P, hit, why, onBookcase }: { P: Spots; hit: string; why: string; onBookcase: boolean }): string {
  if (hit && P[hit]) return `It touches ${L.thing(hit).name}`;
  if (hit === 'no' && onBookcase) return 'It touches the divider';
  return why ? `It touches ${why}` : 'Something is in the way';
}

/** The next gap that way wide enough for it, as the spots with it there, or null. */
function jumped(placer: Placer, P: Spots, { id, d }: { id: string; d: 1 | -1 }): Spots | null {
  const L = placer.L;
  const o = P[id]!;
  const b = L.board(o.on)!;
  const e = pileExtent(L, P, { id, how: o });
  const w = e.r - e.l;
  const X = o.x + e.l;
  const gaps = gapsOn(L, without(P, id), b).filter((q) => q[1] - q[0] >= w - 0.01 && (d > 0 ? q[0] > X + w - 0.5 : q[1] < X + 0.5));
  if (d < 0) gaps.reverse();
  for (const q of gaps) {
    const r = slip(placer, P, { id, x: (d > 0 ? q[0] : q[1] - w) - e.l });
    if (r.spots) return r.spots;
  }
  return null;
}

/** Why a drop was refused, in the prototype's words. */
const DROP_REFUSED: Record<string, string> = {
  far: 'The nearest gap is too far from there, so it went back.',
  air: 'There is nothing under it there, so it went back.',
  tall: 'It is too tall for that spot, so nothing moved.',
  wide: 'It is too wide to stand on that, so nothing moved.',
  '': 'No gap wide enough there, so nothing moved.',
};

/** Why a drop was refused, in the prototype's words, from what stopped it ('far', 'air', 'tall', 'wide', '' or what it would cover). */
export const dropRefusal = (why: string): string => DROP_REFUSED[why] ?? `There it would cover ${why}, so nothing moved.`;

/**
 * Drops one thing (with what lies on it) on a board or a thing, as near to x as it may stand, moving at most
 * `reach` to find room. From the box, it leaves the box.
 */
export function drop(L: Layout, state: RoomState, { id, how, on, x, reach }: { id: string; how: How; on: string; x: number; reach?: number }): Outcome {
  if (reshapedUnderLoad(L, state.spots, { id, how })) return refused(state, 'Take off what lies on top first.'); // B-011
  const placer = new Placer(L);
  const taken = state.spots[id] ? placer.take(state.spots, [id]) : { spots: state.spots };
  if (!taken.spots) return refused(state, taken.say!);
  placer.why = '';
  const N = placer.put(taken.spots, { id, how, on, x, up: placer.up, reach });
  const why = placer.why;
  if (!N) return refused(state, dropRefusal(why));
  return saved(L, { ...state, spots: N, box: state.box.filter((k) => k !== id) }, 'Moved.');
}

/** True when a thing with something on it would land in another pose or size, which its load could not follow. */
export function reshapedUnderLoad(L: Layout, P: Spots, { id, how }: { id: string; how: How }): boolean {
  const c = P[id];
  if (!c || !(onTop(P, id).length || restingOn(L, P, id).length)) return false;
  const [i, n] = [L.thing(id), posed({ ...c, ...how })];
  return n.pose !== c.pose || sizeOf(i, n).join() !== sizeOf(i, c).join();
}

/** How far from the middle of the view a thing may be put by settleIn. */
const NEAR = 820;

/** Puts one thing on the free spot nearest to `middle` (the middle of the view), lower boards first when equally near. */
export function settleIn(L: Layout, state: RoomState, { id, middle, say }: { id: string; middle: number; say?: string }): Outcome {
  const placer = new Placer(L);
  const away = (b: { x: number; w: number }) => Math.max(b.x - middle, middle - b.x - b.w, 0);
  for (const b of [...L.boards].sort((a, c) => away(a) - away(c) || c.y - a.y)) {
    const N = placer.put(state.spots, { id, how: STANDING, on: b.id, x: Math.max(0, middle - b.x) });
    if (N && Math.abs(rectOf(L, N, id).x - middle) < NEAR) return saved(L, { ...state, spots: N, box: state.box.filter((q) => q !== id) }, `${say ?? 'It is on: '}${b.name}. Put it where you like.`);
  }
  return refused(state, 'No free space near here. Make a gap first.');
}

