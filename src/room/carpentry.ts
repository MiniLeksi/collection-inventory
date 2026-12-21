// Carpentry, the shared part (package P4b stage 4, carried over from the prototype's `sound`, `reach`, `tell`,
// `bump`, `hangsOk`, `thingsOn`, `emptied`, `goesWhere` and the coffin's `centred`): the limits of the wood, the check
// every change to the wood must pass, "as far as it goes", and what happens to things on wood that is taken away.
// Posters must stay free (hangings.ts); cobwebs and stickers follow the wood (wallSettle.ts, P13a).
import { saved, type RoomState } from './actions';
import { coffinIn, rowBoardId, shapeOf, type Bookcase, type Divider, type Shape } from './bookcase';
import { Placer } from './place';
import { layoutOf, onTop, rectOf, rootOf, type Layout } from './support';
import { hangFlaw, holeOf, posterBoxes, type Hanging } from './hangings';
import { overlaps, type Box, type Spots, type Thing } from './things';
import { CEILING, depthOf, obstaclesOfWall, wallWidth, type Obstacle, type Wall } from './wall';
import { settleWall } from './wallSettle';

export type { Hanging } from './hangings';
export { roomWidth } from './hangings';

/** The wood's limits: board thickness, inside width, a row's clear height, the bookcase's height, rows, shortest row. */
export const WOOD = { t: [8, 42], w: [240, 1400], h: [60, 420], H: [220, 780 - CEILING], n: 8, min: 60 } as const;

/** The room as carpentry sees it: the wall, where things stand, what hangs, and the things themselves. */
export interface Furnished {
  wall: Wall;
  state: RoomState;
  hangings: readonly Hanging[];
  thing: (id: string) => Thing;
}

/** A question the owner answers before wood with things on it is taken away. */
export interface Question {
  question: string;
  yes: string;
  no: string;
}

/** A divider the owner asked for where it did not fit, shown as an outline; "make room" slides books aside for it. */
export interface Wish {
  bookcase: string;
  divider: Divider;
}

/**
 * What a piece of carpentry gives: the room after it, the sentence to show, or a question to ask first. `wish` is
 * the outline to show from now on: null clears it; when it is not given, a change clears it and a refusal keeps it.
 */
export interface Built {
  room: Furnished;
  say: string;
  changed: boolean;
  ask?: Question;
  wish?: Wish | null;
}

/** Made, or the reason it could not be. */
export type Made<T> = { o: T } | { why: string };

export const postersOf = (room: Furnished): Obstacle[] => posterBoxes(room);
export const layoutFor = (room: Furnished): Layout => layoutOf(room.wall, room.thing, postersOf(room));
export const bookcaseIn = (wall: Wall, id: string): Bookcase => wall.bookcases.find((c) => c.id === id)!;
export const withBookcase = (wall: Wall, c: Bookcase): Wall => ({ ...wall, bookcases: wall.bookcases.map((q) => (q.id === c.id ? c : q)) });

/** The room unchanged, with a sentence. */
export const refused = (room: Furnished, say: string): Built => ({ room, say, changed: false });

/**
 * The changed room, with leaning books settled against the new wood, then the cobwebs and stickers settled on it
 * (the prototype's `save`), and the sentence for both.
 */
export function kept(room: Furnished, say: string): Built {
  const out = placed(room, say);
  const wall = settleWall(out.room);
  return { room: wall.room, say: out.say + wall.say, changed: true };
}

/** The changed room when only things moved, not wood: leaning books settled; the wall stays as it is. */
export function placed(room: Furnished, say: string): Built {
  const out = saved(layoutFor(room), room.state, say);
  return { room: { ...room, state: out.state }, say: out.say, changed: true };
}

/** The prototype's words for why wood could not change. */
export function tell(why: string): string {
  if (why === 'high') return 'It touches the ceiling.';
  if (why === 'limit') return 'That is as far as it can go.';
  if (why === 'foot') return 'A divider stands on that part of the shelf.';
  if (why === 'side') return 'It has to stand on the shelf.';
  return why ? `${why} is in the way.` : 'Changed.';
}

/**
 * The value nearest to `want` (in steps) that `make` accepts, found by halving the way from `now`, with why it
 * stopped ('limit' when it stopped short for no named reason). Null when `want` is where it is now.
 */
export function reach<T>({ now, want: wanted, step }: { now: number; want: number; step: number }, make: (v: number) => Made<T>): { o: T | null; v: number; why: string } | null {
  const want = Math.round(wanted / step) * step;
  if (want === now) return null;
  const up = want > now;
  const first = make(want);
  if ('o' in first) return { o: first.o, v: want, why: '' };
  let [got, v, why] = [null as T | null, want, first.why];
  let [a, b] = [0, Math.ceil(Math.abs(want - now) / step)];
  while (b - a > 1) {
    const m = (a + b) >> 1;
    const x = now + (up ? m : -m) * step;
    const n = make(x);
    if ('o' in n) [got, v, a] = [n.o, x, m];
    else [why, b] = [n.why || why, m];
  }
  return { o: got, v, why: why || (v === want ? '' : 'limit') };
}

/** A change made as far as it goes, kept with the sentence for where it stopped. */
export function built(room: Furnished, r: { o: Furnished | null; why: string } | null): Built {
  if (!r) return refused(room, '');
  return r.o ? kept(r.o, tell(r.why)) : refused(room, tell(r.why));
}

/** The changed room when the bookcase is sound after the change, or why not. A coffin keeps its things centred. */
export function sound(before: Furnished, after: Furnished, id: string): Made<Furnished> {
  const room = centred(before, after, id);
  const why = flaw(room, id);
  return why ? { why } : { o: room };
}

function flaw(room: Furnished, id: string): string {
  const c = bookcaseIn(room.wall, id);
  const g = shapeOf(c);
  const last = g.rows.length - 1;
  if (g.H > WOOD.H[1] || g.rows.length > WOOD.n) return 'high';
  const bad = (q: Shape['rows'][number], j: number) =>
    g.w - q.left - q.right < WOOD.min || q.height < WOOD.h[0] || q.height > WOOD.h[1] || (j === last && !g.coffin && (q.left || q.right));
  if (g.rows.some(bad)) return 'limit';
  const d = dividerFlaw(c, g);
  if (d) return d;
  const thing = thingOutside(room, id);
  if (thing) return thing;
  if (room.wall.shelves.some((b) => b.x < c.x + g.W && b.x + b.w > c.x && bumps(room, b.id))) return 'The wall shelf above';
  const h = hangFlaw(room);
  return h ? h[0]!.toUpperCase() + h.slice(1) : '';
}

/** A divider standing off its row, past the coffin's sides, or in another divider. */
function dividerFlaw(c: Bookcase, g: Shape): string {
  for (const raw of c.dividers ?? []) {
    if (offFoot(g, raw)) return 'foot';
    const d = g.dividers.find((q) => q.id === raw.id)!;
    if (g.dividers.some((e) => e !== d && overlaps(e.box, d.box))) return 'Another divider';
  }
  return '';
}

/** True when a divider's rows are gone or upside down, or it stands past the end of its row or the coffin's side. */
function offFoot(g: Shape, raw: Divider): boolean {
  const top = g.rows.findIndex((q) => q.id === raw.from);
  const foot = g.rows.findIndex((q) => q.id === raw.to);
  const b = g.rows[foot];
  if (top < 0 || foot < top || !b || raw.x < b.left - 0.01 || raw.x + raw.thickness > g.w - b.right + 0.01) return true;
  if (!g.coffin) return false;
  const d = g.dividers.find((q) => q.id === raw.id)!;
  const e = coffinIn(g.w, g.rows[0]!.top, [d.top, d.box.y + d.box.h]);
  return d.x < e - 0.01 || d.x + d.thickness > g.w - e + 0.01;
}

/** The name of a thing in the bookcase that would no longer fit where it stands. */
function thingOutside(room: Furnished, id: string): string {
  const L = layoutFor(room);
  const spots = room.state.spots;
  const placer = new Placer(L);
  for (const k of Object.keys(spots)) {
    const B = L.board(rootOf(L, spots, spots[k]!.on)[0]);
    if (B?.bookcase === id && !placer.inside(B, placer.solid(spots, k))) return room.thing(k).name;
  }
  return '';
}

/** What a wall shelf (with what stands on it) would run into, by name; '' when nothing. */
export function bumps(room: Furnished, id: string): string {
  const L = layoutFor(room);
  const spots = room.state.spots;
  const b = room.wall.shelves.find((q) => q.id === id)!;
  const on = new Set(Object.keys(spots).filter((k) => rootOf(L, spots, spots[k]!.on)[0] === id));
  const all = Object.keys(spots).map((k) => ({ ...rectOf(L, spots, k), k, name: room.thing(k).name }));
  const me: Box[] = [{ x: b.x - 8, y: b.y, w: b.w + 16, h: (b.plinth ? 0 : 26) + depthOf(b) }, ...all.filter((r) => on.has(r.k))];
  const others: Obstacle[] = [...all.filter((r) => !on.has(r.k)), ...obstaclesOfWall(room.wall).filter((o) => o.id !== id), holeOf(room.wall)];
  const hit = others.find((o) => me.some((r) => overlaps(r, o))) ?? postersOf(room).find((o) => overlaps(me[0]!, o));
  if (hit) return hit.name;
  // The shelf and its things keep the room under the ceiling that placing leaves (bug B-010).
  return me.some((r) => r.y < CEILING + UNDER_CEILING - 0.01) ? 'the ceiling' : '';
}

/** What a wall shelf's things keep free under the ceiling, as `boardsOfWall` gives their clear height. */
const UNDER_CEILING = 14;

/**
 * The name of what stands on the floor where the wall would end, so the wall cannot end there; '' when nothing.
 * Measured by the wall itself, as the floor is, not by the posters past it (B-012; the prototype used both). Used
 * for bookcases (along.ts) and wall shelves (B-014).
 */
export function wallHolds(room: Furnished): string {
  const W = wallWidth(room.wall);
  const L = layoutFor(room);
  const spots = room.state.spots;
  const k = onTop(spots, 'floor').find((q) => {
    const r = rectOf(L, spots, q);
    return r.x + r.w > W - 20 + 0.01; // past the floor's end (the prototype allowed 1 more)
  });
  return k ? room.thing(k).name : '';
}

/**
 * A coffin narrows to its foot, so its rows are cut back by its shape: when the coffin changes, what stands on a
 * row moves to keep its place from the middle, and the dividers keep theirs when it gets wider or narrower.
 */
function centred(before: Furnished, after: Furnished, id: string): Furnished {
  const pair = coffinChanged(before, after, id);
  if (!pair) return after;
  const [was, now] = pair;
  const a = shapeOf(was);
  const now2 = dividersCentred(now, a.w);
  const b = shapeOf(now2);
  const spots: Record<string, Spots[string]> = { ...after.state.spots };
  for (const q of b.rows) {
    const p = a.rows.find((r) => r.id === q.id);
    const d = p ? p.left - a.w / 2 - q.left + b.w / 2 : 0;
    if (Math.abs(d) > 0.001) for (const k of onTop(after.state.spots, rowBoardId(id, q.id))) spots[k] = { ...spots[k]!, x: spots[k]!.x + d };
  }
  return { ...after, wall: now2 === now ? after.wall : withBookcase(after.wall, now2), state: { ...after.state, spots } };
}

/** The coffin before and after, when this change is to a coffin (or makes one). */
function coffinChanged(before: Furnished, after: Furnished, id: string): [Bookcase, Bookcase] | null {
  const was = bookcaseIn(before.wall, id);
  const now = bookcaseIn(after.wall, id);
  if (!was || !now || was === now) return null;
  return was.shape === 'coffin' || now.shape === 'coffin' ? [was, now] : null;
}

/** A coffin that was `was` wide inside, with its dividers keeping their place from the middle. */
function dividersCentred(now: Bookcase, was: number): Bookcase {
  const w = now.width ?? 700;
  if (!now.dividers || now.shape !== 'coffin' || was === w) return now;
  return { ...now, dividers: now.dividers.map((d) => ({ ...d, x: d.x + (w - was) / 2 })) };
}

/** What stands, at any height, on these boards. */
export function thingsOn(room: Furnished, boards: ReadonlySet<string>): string[] {
  const L = layoutFor(room);
  const spots = room.state.spots;
  return Object.keys(spots).filter((k) => boards.has(rootOf(L, spots, spots[k]!.on)[0]));
}

const owned = (room: Furnished, k: string) => {
  const t = room.thing(k);
  return t.shape !== 'decoration' && !t.placeOnly;
};

/** The room with these things off the wood: what the owner has goes in the unpacking box, the rest is put away. */
export function emptied(room: Furnished, ids: readonly string[]): Furnished {
  const spots = Object.fromEntries(Object.entries(room.state.spots).filter(([k]) => !ids.includes(k)));
  return { ...room, state: { ...room.state, spots, box: [...room.state.box, ...ids.filter((k) => owned(room, k))] } };
}

/** The sentence that says where they go. */
export function goesWhere(room: Furnished, ids: readonly string[]): string {
  const n = ids.filter((k) => owned(room, k)).length;
  if (!n) return 'What is on it is put away.';
  return n === 1 ? 'The one thing on it goes in the unpacking box.' : `The ${n} things on it go in the unpacking box.`;
}
