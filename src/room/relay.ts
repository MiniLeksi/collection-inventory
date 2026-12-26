// A shelf laid out again with some of its things in another size or another pose (spec K14 and K15, decision 202). What
// touched still touches, the rest keeps its place and its order and slides along only where it has to, into the free
// places first; what lies on a changed thing stays on it. Nothing leaves its shelf: with no room for all of it the
// answer is why, and the caller tries less. Pure; what is allowed on a shelf are the rules of place.ts and support.ts.
import type { Board } from './bookcase';
import { Placer, type How } from './place';
import { bridges, isBridge, isStable, loadOf, onTop, pileExtent, rootOf, rowOn, sizeIn, type Layout } from './support';
import { carries, overlaps, posed, sizeOf, type Spot, type Spots, type Thing } from './things';

/** Why a shelf cannot be laid out so: it is full, its row is too low, something lies across the tops, or a pile would fall. */
export type Why = 'full' | 'tall' | 'across' | 'tip';

/** What changes on a shelf: things in another size, and how things will stand. */
export interface Change {
  things?: ReadonlyMap<string, Thing>;
  hows?: ReadonlyMap<string, How>;
}

/** The same room with these things looking different. */
export const withThings = (L: Layout, things: ReadonlyMap<string, Thing>): Layout => ({ ...L, thing: (k) => things.get(k) ?? L.thing(k) });

/** A thing in a row: where it was, how wide it was, and how wide it is now. */
interface Piece {
  x: number;
  was: number;
  now: number;
  /** Not changed, nor anything on it. */
  same?: boolean;
  /** Where it would go, when that is not where it was: a figure grows around its middle. */
  want?: number;
}

/** Closer than this they touch. */
const TOUCH = 1;

/** Where each of a row goes between lo and hi, in the same order; null when they are too wide together. */
export function slide(row: readonly Piece[], lo: number, hi: number): number[] | null {
  const xs: number[] = [];
  let end = lo;
  row.forEach((q, i) => {
    const before = row[i - 1];
    const gap = before ? q.x - before.x - before.was : TOUCH + 1;
    // Something wide on a pile may hang over the lower one beside it. Changed, they may no longer pass under each other.
    const near = q.same && before?.same ? gap : Math.max(gap, 0);
    const x = gap <= TOUCH ? end + near : Math.max(q.want ?? q.x, end);
    xs.push(x);
    end = x + q.now;
  });
  let stop = hi;
  for (let i = row.length - 1; i >= 0 && xs[i]! + row[i]!.now > stop + 0.01; i--) stop = xs[i] = stop - row[i]!.now;
  return !xs.length || xs[0]! >= lo - 0.01 ? xs : null;
}

/** The stretches of a board between what blocks it (dividers, or what stands on the floor). */
function stretches(b: Board): Array<[number, number]> {
  const walls = [...(b.blocked ?? [])].sort((p, q) => p[0] - q[0]);
  return [...walls, [b.w, b.w] as const].map(([a], i) => [walls[i - 1]?.[1] ?? 0, a]);
}

/** Everything one try needs: the room before, the room as it is made, and the shelf. */
interface Try {
  L: Layout;
  before: Spots;
  b: Board;
  placer: Placer;
  N: Record<string, Spot>;
  changed: (k: string) => boolean;
}

/** What stands on a changed thing keeps its middle over the same place of it; several there make room for each other. */
function settleOnTop({ L, before, placer, N }: Try, under: string): boolean {
  const on = [...onTop(before, under)].sort((p, q) => before[p]!.x - before[q]!.x);
  const width = (at: Layout, spots: Spots, k: string) => sizeIn(at, spots, k)[0];
  const [was, now] = [width(L, before, under), width(placer.L, N, under)];
  const sizes = on.map((k) => ({ was: width(L, before, k), now: width(placer.L, N, k) }));
  if (now === was && sizes.every((q) => q.now === q.was)) return true;
  const middle = on.map((k, i) => before[k]!.x + (now - was + sizes[i]!.was - sizes[i]!.now) / 2);
  const xs = on.length < 2 ? middle : slide(on.map((k, i) => ({ x: before[k]!.x, ...sizes[i]! })), 0, now);
  if (!xs) return false;
  on.forEach((k, i) => (N[k] = { ...N[k]!, x: xs[i]! }));
  return true;
}

/**
 * The ends of a stretch for a row whose sides slant (a coffin): as far in as the first and the last need to be to stand
 * under the wood. Null when one of them is too high wherever it stands.
 */
function innerEnds({ b, placer }: Try, sizes: ReadonlyArray<{ now: number; h: number }>, [lo, hi]: readonly [number, number]): [number, number] | null {
  if (!b.odd || !sizes.length) return [lo, hi];
  const clear = (x: number, { now, h }: { now: number; h: number }) => placer.inside(b, { x: b.x + x, y: b.y - h, w: now, h });
  const [first, last] = [sizes[0]!, sizes.at(-1)!];
  let [from, to] = [lo, hi - last.now];
  while (from + first.now <= hi && !clear(from, first)) from++;
  while (to >= lo && !clear(to, last)) to--;
  return from + first.now > hi || to < lo ? null : [from, to + last.now];
}

/** The things on the board slid along, stretch by stretch; what stopped it, or null. */
function slideRow(t: Try): Why | null {
  const { L, before, b, placer, N, changed } = t;
  const row = rowOn(L, before, b).map((q) => {
    const e = pileExtent(placer.L, N, { id: q.k, how: N[q.k]! });
    const now = e.r - e.l;
    const middle = L.thing(q.k).shape === 'book' ? {} : { want: q.x + (q.w - now) / 2 };
    return { k: q.k, x: q.x, was: q.w, now, l: e.l, h: e.h, same: !loadOf(L, before, q.k).some(changed), ...middle };
  });
  for (const [lo, hi] of stretches(b)) {
    const here = row.filter((q) => q.x + q.was / 2 > lo && q.x + q.was / 2 < hi);
    const ends = innerEnds(t, here, [lo, hi]);
    if (!ends) return 'tall';
    const xs = slide(here, ...ends);
    if (!xs) return 'full';
    here.forEach((q, i) => (N[q.k] = { ...N[q.k]!, x: xs[i]! - q.l }));
  }
  return null;
}

/** Whether no pile in this bookcase row covers another one. */
function apart(placer: Placer, N: Spots, piles: ReadonlyArray<readonly string[]>): boolean {
  const boxes = piles.map((load) => load.map((k) => placer.solid(N, k)));
  return boxes.every((p, i) => boxes.slice(i + 1).every((q) => !p.some((a) => q.some((c) => overlaps(a, c)))));
}

/** A figure or a loose Pop on something narrower than itself; a book that lies, or a Pop's box, may stick out. */
function sticksOut(L: Layout, N: Spots, k: string): boolean {
  const o = N[k]!;
  const under = N[o.on];
  if (!under || L.thing(k).shape === 'book' || carries(L.thing(k), o)) return false;
  return sizeOf(L.thing(k), o)[0] > sizeOf(L.thing(o.on), under)[0] + 0.5;
}

/** Whether a pile may stand as it does now: under the wood, and no less balanced than before; else why not. */
function pileWhy({ L: was, before, b, placer, N }: Try, load: readonly string[]): Why | null {
  const { L } = placer;
  placer.why = '';
  const stands = b.bookcase ? load.every((q) => placer.inside(b, placer.solid(N, q))) : placer.fits(N, load);
  if (!stands) return placer.why === 'tall' ? 'tall' : 'full';
  if (load.some((q) => sticksOut(L, N, q) && !sticksOut(was, before, q))) return 'tip';
  return load.length === 1 || load.every((q) => isStable(L, N, q) || !isStable(L, before, q)) ? null : 'tip';
}

/** Whether what lies across the tops of books on the board still does, on books that still carry it. */
function acrossHolds({ before, b, placer, N }: Try): boolean {
  const { L } = placer;
  const across = bridges(L, N).filter((k) => rootOf(L, N, k)[0] === b.id);
  return !across.length || (placer.firm(before, N, b.id) && across.every((k) => placer.fits(N, loadOf(L, N, k))));
}

/** Whether everything on the board may stand as it does now, covering nothing; else why not. */
function checked(t: Try): Why | null {
  const { b, placer, N } = t;
  const piles = onTop(N, b.id).map((k) => loadOf(placer.L, N, k));
  for (const load of piles) {
    const why = pileWhy(t, load);
    if (why) return why;
  }
  if (b.bookcase && !apart(placer, N, piles)) return 'full';
  return acrossHolds(t) ? null : 'across';
}

/** The room with the things on this board changed, or why that cannot be. */
export function relaid(L: Layout, before: Spots, { board, things = new Map(), hows = new Map() }: { board: string } & Change): { spots: Spots } | { why: Why } {
  const N: Record<string, Spot> = { ...before };
  for (const [k, how] of hows) N[k] = { ...posed(how), on: before[k]!.on, x: before[k]!.x };
  const t: Try = { L, before, b: L.board(board)!, placer: new Placer(withThings(L, things)), N, changed: (k) => things.has(k) || hows.has(k) };
  // From the top of the piles down: how wide a pile is follows from what is on it.
  const under = Object.keys(before).filter((k) => onTop(before, k).length && rootOf(L, before, k)[0] === board);
  if (!under.every((k) => settleOnTop(t, k))) return { why: 'tip' };
  const why = slideRow(t) ?? checked(t);
  return why ? { why } : { spots: N };
}

/** Whether something stands on it or lies across it. */
export const isLoaded = (L: Layout, spots: Spots, k: string): boolean => onTop(spots, k).length > 0 || isBridge(L, spots, k);
