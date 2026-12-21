// Gaps on a row (package P4b stage 4, carried over from the prototype's `rowTight` in cases.js and `widen`): close
// every gap on a row, or open one after a thing. Things keep their order; dividers split a row into parts.
import type { Board } from './bookcase';
import { placed, refused, layoutFor, type Built, type Furnished } from './carpentry';
import { Placer } from './place';
import { bridges, isStable, rowOn, surfaceOf, towerOf, type Layout } from './support';
import type { Spot, Spots } from './things';

/** How far a gap opens: a finger's width, to take a book out. */
const TURN = 34;

/** The row's things with `o`, how far a thing's place is from the left of what it fills. */
const lined = (L: Layout, spots: Spots, b: Board) => rowOn(L, spots, b).map((q) => ({ ...q, o: spots[q.k]!.x - q.x }));

/** True when something lying across tops would fall, or something no longer fits its bookcase. */
function shaken(L: Layout, N: Spots, { b, row, also }: { b: Board; row: ReadonlyArray<{ k: string }>; also?: boolean }): boolean {
  const placer = new Placer(L);
  const fits = (k: string) => placer.fits(N, towerOf(L, N, k));
  return bridges(L, N).some((k) => !isStable(L, N, k) || (also && !fits(k))) || (!!b.odd && row.some((q) => !fits(q.k)));
}

/** Everything on row `board` slides left to close the gaps, between the dividers, in the same order. */
export function closeGaps(room: Furnished, { board }: { board: string }): Built {
  const L = layoutFor(room);
  const spots = room.state.spots;
  const b = L.board(board)!;
  const l = lined(L, spots, b);
  const N: Record<string, Spot> = { ...spots };
  // B-013: the floor's strips are taken in order along it; a bookcase row keeps the prototype's order, as approved
  const strips = b.bookcase ? (b.blocked ?? []) : [...(b.blocked ?? [])].sort((p, q) => p[0] - q[0]);
  const walls = [[-1, 0] as const, ...strips];
  let n = 0;
  walls.forEach((w, i) => {
    const [a, z] = [w[1], walls[i + 1]?.[0] ?? b.w];
    let e = a;
    for (const r of l.filter((q) => q.x + q.w / 2 > a && q.x + q.w / 2 < z)) {
      if (r.x - e > 0.5) {
        N[r.k] = { ...N[r.k]!, x: e + r.o };
        n++;
      } else e = r.x;
      e += r.w;
    }
  });
  if (!n) return refused(room, 'There is no gap to close on this row.');
  if (shaken(L, N, { b, row: l })) return refused(room, 'Something lies across the tops there and would fall. Move that first.');
  return placed({ ...room, state: { ...room.state, spots: N } }, 'Everything on this row stands together now, in the same order.');
}

/** A gap opened after a thing (the pile it is in): what follows slides right, or if there is no room, it and what is before it slide left. */
export function openGap(room: Furnished, { id: picked }: { id: string }): Built {
  const L = layoutFor(room);
  const P = room.state.spots;
  let id = picked;
  while (P[P[id]!.on]) id = P[id]!.on;
  const b = surfaceOf(L, P, P[id]!.on) as Board;
  if (b.id === 'floor') return refused(room, 'On the floor, just move it along.');
  const all = lined(L, P, b);
  const me = all.find((r) => r.k === id)!;
  const mid = me.x + me.w / 2;
  const no = b.blocked ?? [];
  const lo = Math.max(0, ...no.filter((q) => q[1] <= mid).map((q) => q[1]));
  const hi = Math.min(b.w, ...no.filter((q) => q[0] >= mid).map((q) => q[0]));
  const row = all.filter((r) => r.x + r.w / 2 > lo && r.x + r.w / 2 < hi);
  const j = row.findIndex((r) => r.k === id);
  const sum = (l: typeof row) => l.reduce((t, r) => t + r.w, 0);
  const next = row[j + 1];
  const N: Record<string, Spot> = { ...P };
  if (next && sum(row.slice(j + 1)) + next.x + TURN <= hi) {
    let e = next.x + TURN;
    for (const r of row.slice(j + 1)) {
      const x = Math.max(r.x, e);
      N[r.k] = { ...P[r.k]!, x: x + r.o };
      e = x + r.w;
    }
  } else if (row[j]!.x - TURN >= lo + sum(row.slice(0, j))) {
    let e = row[j]!.x + row[j]!.w - TURN;
    for (const r of row.slice(0, j + 1).reverse()) {
      const x = Math.min(r.x, e - r.w);
      N[r.k] = { ...P[r.k]!, x: x + r.o };
      e = x;
    }
  } else return refused(room, 'This shelf is full. Take something off it first.');
  if (shaken(L, N, { b, row, also: true })) return refused(room, 'Something is in the way there. Move that first.');
  return placed({ ...room, state: { ...room.state, spots: N } }, 'There is a gap after it now.');
}
