// Placing and taking (package P4b, carried over from the prototype's `solid`, `inside`, `fits`, `firm`, `keep`,
// `take`, `put`, `putAll` and `end`). A Placer answers for one room and remembers, like the prototype, why the last
// try was refused (`why`), which thing lying across books stopped it (`lid`), and what was carried along when one
// thing was taken with its pile (`up`). Spots are never changed in place: every success is a new Spots.
import type { Board } from './bookcase';
import { bridges, gapsOn, isBridge, isStable, loadOf, leansOn, onTop, pileExtent, postsUnder, rectOf, rootOf, rowOn, surfaceOf, type Layout } from './support';
import { carries, overlaps, posed, sizeOf, type Box, type Spot, type Spots } from './things';

/** How a thing should stand when it is placed. */
export type How = Pick<Spot, 'pose' | 'angle' | 'flipped' | 'view'>;
export const STANDING: How = { pose: 'stand' };

type Named = Box & { name: string };

/** One try at placing: the thing, how it stands, what it stands on, and where along it. */
export interface Placing {
  id: string;
  how: How;
  on: string;
  x: number;
  /** What lies on it, carried along. */
  up?: Readonly<Record<string, Spot>>;
  /** How far it may be shifted from x to find room (the prototype's `tol`). */
  reach?: number;
}

/** Everything one try needs to know, worked out once. */
interface Try extends Required<Placing> {
  spots: Spots;
  B: Board;
  extent: { l: number; r: number; h: number };
  /** Things placed with it: it and what it carries. */
  moving: string[];
  /** What it must not cover, when that needs checking. */
  solids: Named[];
  /** A bookcase row where things may stand lower than the row: cut back, or with something lying across books. */
  low: boolean;
}

export class Placer {
  /** Why the last placing was refused: 'tall', 'wide', or the name of what it would cover. */
  why = '';
  /** The thing lying across books that would fall. */
  lid = '';
  /** What lay on the one thing taken last, carried along with it. */
  up: Record<string, Spot> = {};

  constructor(readonly L: Layout) {}

  /** The box a thing really fills: a leaning book is as tall as it is, not as its leaning box. */
  solid(spots: Spots, k: string): Box {
    const r = rectOf(this.L, spots, k);
    const h = this.L.thing(k).h;
    const s = spots[k]!;
    return s.angle && s.pose !== 'flat' && h > r.h ? { ...r, y: r.y + r.h - h, h } : r;
  }

  /** Inside the bookcase: between its sides, under the row above, clear of the dividers. */
  inside(B: Board, r: Box): boolean {
    if (r.x < B.x - 0.5 || r.x + r.w > B.x + B.w + 0.5) return this.refuse('the side of the bookcase');
    if (r.y < B.y - B.cap!(r.x, r.x + r.w) - 0.01) return this.refuse('tall');
    if (B.wood!.some((o) => overlaps(r, o))) return this.refuse('the divider');
    return true;
  }

  /** True when these things cover nothing else, and stay inside their bookcase. */
  fits(spots: Spots, ids: readonly string[]): boolean {
    const B = this.L.board(rootOf(this.L, spots, spots[ids[0]!]!.on)[0])!;
    const rs = ids.map((k) => this.solid(spots, k));
    if (B.bookcase && rs.some((r) => !this.inside(B, r))) return false;
    const hit = this.others(spots, ids, !B.bookcase).find((o) => rs.some((r) => overlaps(r, o)));
    if (hit) this.why = hit.name;
    return !hit;
  }

  /** Every other thing, and off the bookcases also what stands solid on the wall. */
  private others(spots: Spots, ids: readonly string[], withWall: boolean): Named[] {
    const things = Object.keys(spots)
      .filter((k) => !ids.includes(k))
      .map((k) => ({ name: this.L.thing(k).name, ...this.solid(spots, k) }));
    return withWall ? [...things, ...this.L.obstacles] : things;
  }

  /** True when every thing lying across books on this board balances, but for those that did not before either. */
  firm(before: Spots, after: Spots, board: string): boolean {
    return bridges(this.L, after).every((k) => after[after[k]!.on]!.on !== board || this.stays(before, after, k));
  }

  /** It balances, or it was saved out of balance before the rule was this strict (B-049): then it is let be. */
  private stays(before: Spots, after: Spots, k: string): boolean {
    return isStable(this.L, after, k) || (!!before[k] && isBridge(this.L, before, k) && !isStable(this.L, before, k));
  }

  /**
   * After something was taken away: what lay across the tops of books moves onto the tallest book still under it,
   * or the taking is refused (null, with `lid`), because it would fall.
   */
  keep(before: Spots, after: Spots): Spots | null {
    let M = after;
    for (const k of bridges(this.L, before)) {
      if (!M[k]) continue;
      const o = before[k]!;
      const m = before[o.on]!;
      if (M[o.on] === m && this.stays(before, M, k)) continue;
      const X = m.x + o.x;
      const q = postsUnder(this.L, M, { on: m.on, x: X, w: sizeOf(this.L.thing(k), o)[0] })[0];
      this.lid = k;
      if (!q) return null;
      const y = rectOf(this.L, before, k).y;
      M = { ...M, [k]: { ...o, on: q.k, x: X - M[q.k]!.x } };
      if (!isStable(this.L, M, k) || (Math.abs(rectOf(this.L, M, k).y - y) > 0.01 && !this.fits(M, loadOf(this.L, M, k)))) return null;
    }
    return M;
  }

  /**
   * Takes things out of the room. One thing takes its pile along (remembered in `up`); several things are refused
   * when something else lies on one of them. `spots` is null when refused, and `say` tells why.
   */
  take(spots: Spots, ids: readonly string[]): { spots: Spots | null; say?: string } {
    this.up = {};
    const rest: Record<string, Spot> = { ...spots };
    if (ids.length === 1) {
      const pile = spots[ids[0]!] ? loadOf(this.L, spots, ids[0]!) : [];
      for (const k of pile) delete rest[k];
      for (const k of pile.slice(1)) this.up[k] = spots[k]!;
      return this.lift(spots, rest);
    }
    if (ids.some((k) => spots[k] && onTop(spots, k).some((q) => !ids.includes(q) && !isBridge(this.L, spots, q))))
      return { spots: null, say: 'Something lies on top of one of them. Take that too, or move it first.' };
    for (const k of ids) delete rest[k];
    return this.lift(spots, rest);
  }

  private lift(before: Spots, after: Spots): { spots: Spots | null; say?: string } {
    const kept = this.keep(before, after);
    return kept ? { spots: kept } : { spots: null, say: `${this.L.thing(this.lid).name} lies across the top and would fall. Move that first.` };
  }

  private refuse(why: string): false {
    this.why = why;
    return false;
  }

  /** The right end of what stands on a board. */
  end(spots: Spots, board: Board): number {
    return rowOn(this.L, spots, board).reduce((m, q) => Math.max(m, q.x + q.w), 0);
  }

  /**
   * Places a thing (with what it carries) as close to x as it may stand: on a board, on top of something that
   * carries, or across the tops of standing books. Null when there is no such place; then `why` says what stopped it.
   */
  put(spots: Spots, placing: Placing): Spots | null {
    const b = surfaceOf(this.L, spots, placing.on);
    if (!('on' in b)) {
      const t = this.ready(spots, placing, false);
      return t && this.putOnBoard(t, b);
    }
    const across = !carries(this.L.thing(placing.on), spots[placing.on]!);
    const t = this.ready(spots, { ...placing, how: placing.how.angle ? posed({ ...placing.how, angle: 0 }) : placing.how }, across);
    if (!t) return null;
    return across ? this.putAcross(t) : this.putOnThing(t, b);
  }

  /** Everything one try needs, or null (with `why`) when the pile is too tall for the row it would stand in. */
  private ready(spots: Spots, placing: Placing, across: boolean): Try | null {
    const up = placing.up ?? {};
    const extent = pileExtent(this.L, up, { id: placing.id, how: { ...placing.how, on: '', x: 0 } });
    const [rt, used] = rootOf(this.L, spots, placing.on);
    const B = this.L.board(rt)!;
    if (!across && used + extent.h > B.c + 0.01) return this.refused('tall');
    const low = !!B.bookcase && (!!B.odd || bridges(this.L, spots).some((k) => rootOf(this.L, spots, k)[0] === B.id));
    const checked = !!spots[placing.on] || !B.bookcase || low;
    const solids = checked ? this.others(spots, [], !B.bookcase) : [];
    return { ...placing, up, reach: placing.reach ?? 1e4, spots, B, extent, low, moving: [placing.id, ...Object.keys(up)], solids };
  }

  private refused(why: string): null {
    this.why = why;
    return null;
  }

  /** The spots with the thing placed at x on its surface. */
  private at(t: Try, x: number, on = t.on): Spots {
    return { ...t.spots, ...t.up, [t.id]: { on, ...t.how, x } };
  }

  /** True when the try's result may stand: balanced, inside its bookcase, covering nothing. */
  private ok(t: Try, N: Spots): boolean {
    if (t.spots[t.on] && !isStable(this.L, N, t.id)) return false;
    if (!t.solids.length && !t.B.odd) return true;
    const rs = t.moving.map((k) => this.solid(N, k));
    if (t.B.bookcase && rs.some((r) => !this.inside(t.B, r))) return false;
    const hit = t.solids.find((o) => rs.some((r) => overlaps(r, o)));
    if (hit) this.why = hit.name;
    return !hit && this.firm(t.spots, N, t.B.id);
  }

  /** The first of these spots that may stand. Each is made only when tried: a copy of a big room costs (decision 143). */
  private first(t: Try, tries: Iterable<Spots>): Spots | null {
    for (const N of tries) if (this.ok(t, N)) return N;
    return null;
  }

  /** Across the tops of standing books: lying flat, onto the tallest book near x. Books never stand across books. */
  private putAcross(t: Try): Spots | null {
    if (t.how.pose !== 'flat' && this.L.thing(t.id).shape === 'book') return null;
    return this.first(t, this.acrossTries(t));
  }

  private *acrossTries(t: Try): Generator<Spots> {
    const under = t.spots[t.on]!;
    const X0 = under.x + t.x;
    const w = sizeOf(this.L.thing(t.id), t.how)[0];
    for (const X of outwards(X0, { step: 2, most: Math.min(t.reach, 60) })) {
      const m = postsUnder(this.L, t.spots, { on: under.on, x: X, w })[0];
      if (!m) continue;
      if (m.h + t.extent.h > t.B.c + 0.01) this.why = 'tall';
      else yield this.at(t, X - t.spots[m.k]!.x, m.k);
    }
  }

  /** On top of something that carries: a lying book may stick out a little, a boxed Pop less, anything else not at all. */
  private putOnThing(t: Try, b: Box): Spots | null {
    const range = this.rangeOn(t, b);
    if (!range) return this.refused('wide');
    const { lo, hi, X } = range;
    const beside = this.besideOthers(t, range).sort((p, q) => Math.abs(p - X) - Math.abs(q - X));
    const tries = [...beside, ...outwards(X, { step: 4, most: Math.min(t.reach, hi - lo + 4) })].filter((q) => q >= lo - 0.01 && q <= hi + 0.01);
    return this.first(t, lazily(tries, (q) => this.at(t, q)));
  }

  /** With others there already: the nearest place to X in each free stretch, touching the neighbour when close to it (B-048). */
  private besideOthers(t: Try, { lo, hi, X }: { lo: number; hi: number; X: number }): number[] {
    const w = sizeOf(this.L.thing(t.id), t.how)[0];
    return freeOnTop(this.L, t.spots, { on: t.on, lo, hi: hi + w })
      .filter(([a, z]) => z - a >= w - 0.01)
      .map(([a, z]) => snapped(Math.max(a, Math.min(z - w, X)), [a, z - w]));
  }

  /** Where on top of a thing it may go, and where to start: on a Pop's box it settles in the middle when close. */
  private rangeOn(t: Try, b: Box): { lo: number; hi: number; X: number } | null {
    const w = sizeOf(this.L.thing(t.id), t.how)[0];
    const pop = !!this.L.thing(t.on).views;
    const g = t.how.pose === 'flat' ? 0.22 : pop && carries(this.L.thing(t.id), t.how) ? 0.12 : 0;
    const middle = (b.w - w) / 2;
    let [lo, hi] = [-w * g, b.w - w * (1 - g)];
    if (lo > hi + 0.01) {
      if (pop) return null;
      lo = hi = middle;
    }
    const X = Math.max(lo, Math.min(hi, t.x));
    return { lo, hi, X: pop && t.reach && Math.abs(X - middle) < 7 ? middle : X };
  }

  /** On a board: the nearest gap wide enough, snapping to its ends, to something to lean on, or to a cut-back row. */
  private putOnBoard(t: Try, b: Board): Spots | null {
    const want = t.x + t.extent.l;
    const tries = gapsOn(this.L, t.spots, b).flatMap((gap) => this.candidates(t, { b, gap, want }));
    tries.sort((a, z) => a[0] - z[0]);
    return this.first(t, lazily(tries, ([, X]) => this.at(t, X - t.extent.l)));
  }

  /** Where in one gap to try, each with how far it is from where it was wanted (less is tried first). */
  private candidates(t: Try, { b, gap: [a, z], want }: { b: Board; gap: [number, number]; want: number }): Array<[number, number]> {
    const w = t.extent.r - t.extent.l;
    if (z - a < w - 0.01) return [];
    const X = snapped(Math.max(a, Math.min(z - w, want)), [a, z - w]);
    const out: Array<[number, number]> = [[Math.abs(X - want), X], ...this.leanSpot(t, { gap: [a, z], want, w })];
    const along = (q: number) => q >= a && q <= z - w;
    if (!t.B.bookcase || t.low) for (let q = a; q <= z - w; q += 20) out.push([Math.abs(q - want) + 1, q]);
    if (b.odd) out.push(...(b.cuts ?? []).flatMap((u) => [u, u - w]).filter(along).map((q): [number, number] => [Math.abs(q - want) + 0.5, q]));
    return out;
  }

  /** A leaning thing tries first the end of the gap it leans towards, when it would lean on something there. */
  private leanSpot(t: Try, { gap: [a, z], want, w }: { gap: [number, number]; want: number; w: number }): Array<[number, number]> {
    if (!t.how.angle) return [];
    const F = t.how.angle > 0 ? z - w : a;
    return Math.abs(F - want) <= 45 && leansOn(this.L, this.at(t, F - t.extent.l), t.id) ? [[-1, F]] : [];
  }

  /**
   * Places several things side by side, starting at x (or, for several on a board, in the nearest gap wide enough
   * for all of them). Those that do not fit are returned in `rest`.
   */
  putAll(spots: Spots, { ids, how, on, x, up }: { ids: readonly string[]; how: (id: string) => How; on: string; x: number; up?: Readonly<Record<string, Spot>> }) {
    let N = spots;
    let px = x;
    const done: string[] = [];
    const rest: string[] = [];
    const B = surfaceOf(this.L, spots, on);
    if (ids.length > 1 && !('on' in B)) px = this.nearestRoomFor(spots, { B, ids, how, x }) ?? px;
    for (const id of ids) {
      const T = this.put(N, { id, how: how(id), on, x: px, up: ids.length > 1 ? {} : up });
      if (!T) {
        rest.push(id);
        continue;
      }
      N = T;
      done.push(id);
      px = N[id]!.x + sizeOf(this.L.thing(id), N[id]!)[0];
    }
    return { spots: N, done, rest };
  }

  private nearestRoomFor(spots: Spots, { B, ids, how, x }: { B: Board; ids: readonly string[]; how: (id: string) => How; x: number }): number | null {
    const total = ids.reduce((m, k) => m + sizeOf(this.L.thing(k), how(k))[0], 0);
    let best: number | null = null;
    for (const [a, e] of gapsOn(this.L, spots, B)) {
      if (e - a < total) continue;
      const X = Math.max(a, Math.min(e - total, x));
      if (best == null || Math.abs(X - x) < Math.abs(best - x)) best = X;
    }
    return best;
  }
}

/** The free stretches between lo and hi on top of a thing that has something on it; none when nothing is. */
export function freeOnTop(L: Layout, spots: Spots, { on, lo, hi }: { on: string; lo: number; hi: number }): Array<[number, number]> {
  const taken = onTop(spots, on).map((k) => ({ x: spots[k]!.x, ...pileExtent(L, spots, { id: k, how: spots[k]! }) }));
  if (!taken.length) return [];
  const free: Array<[number, number]> = [];
  let end = lo;
  for (const q of taken.sort((a, b) => a.x + a.l - b.x - b.l)) {
    if (q.x + q.l > end) free.push([end, q.x + q.l]);
    end = Math.max(end, q.x + q.r);
  }
  if (hi > end) free.push([end, hi]);
  return free;
}

/** Within `most` of x, nearest first: x, x - step, x + step, x - 2 steps... */
export function* outwards(x: number, { step, most }: { step: number; most: number }): Generator<number> {
  yield x;
  for (let d = step; d <= most; d += step) yield* [x - d, x + d];
}

/** A place within 9 of a gap's end goes to the end. */
function snapped(X: number, [a, e]: readonly [number, number]): number {
  if (X - a < 9) return a;
  return e - X < 9 ? e : X;
}

/** Each value turned into a try only when it is reached, in the same order (a copy of 2,000 spots is not free). */
function* lazily<T>(values: readonly T[], make: (value: T) => Spots): Generator<Spots> {
  for (const v of values) yield make(v);
}
