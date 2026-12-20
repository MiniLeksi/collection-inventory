// Dividers (package P4b stage 4, carried over from the prototype's `planted`, `nook`, `plant`, `newDiv`, `divSet`,
// `dropDiv`, `divL`, `span`, `divT`, `divOn` and `aside`). A divider stands in one row or through several, from
// the row it stands on up to a row above (or part of it). Where it does not fit, the owner's wish is kept as an
// outline, and "make room" slides the books aside for it, in the same order.
import { rowBoardId, rowName, shapeOf, type Bookcase, type Divider, type Shape } from './bookcase';
import { bookcaseIn, kept, layoutFor, reach, refused, sound, tell, withBookcase, WOOD, type Built, type Furnished, type Made, type Wish } from './carpentry';
import { Placer } from './place';
import { bridges, isStable, rootOf, rowOn } from './support';
import type { Spot } from './things';

/** The bookcase with this divider in it, new or moved. */
function planted(c: Bookcase, d: Divider): Bookcase {
  const l = c.dividers ?? [];
  return { ...c, dividers: l.some((q) => q.id === d.id) ? l.map((q) => (q.id === d.id ? d : q)) : [...l, d] };
}

const dividerIn = (c: Bookcase, id: string) => (c.dividers ?? []).find((q) => q.id === id)!;

/**
 * Where the divider can stand nearest to `want` (at most `tol` away), clear of the other dividers and of what stands
 * in its rows, or null; `why` says what is at `want` itself ('side' off the row, or the name of what is there).
 */
export function nook(room: Furnished, { id, d, want, tol = 1e4 }: { id: string; d: Divider; want: number; tol?: number }): { x: number | null; why: string } {
  const c = bookcaseIn(room.wall, id);
  const g = shapeOf(planted(c, d));
  const me = g.dividers.find((q) => q.id === d.id)!;
  const b = g.rows[me.bottomRow]!;
  const hi = g.w - b.right;
  const taken = takenBeside(room, { c, g, me });
  const hit = taken.find((q) => q[0] < want + d.thickness - 0.6 && q[1] > want + 0.6);
  const why = want < b.left - 0.6 || want + d.thickness > hi + 0.6 ? 'side' : (hit?.[2] ?? '');
  return { x: nearest(taken, { lo: b.left, hi, t: d.thickness, want, tol }), why };
}

/** What a divider standing as `me` must stay clear of, from the bookcase's inside left: dividers and things. */
function takenBeside(room: Furnished, { c, g, me }: { c: Bookcase; g: Shape; me: Shape['dividers'][number] }): Array<[number, number, string]> {
  const [y0, y1] = [me.top + 1, me.box.y + me.box.h - 1];
  const taken: Array<[number, number, string]> = g.dividers.filter((q) => q !== me && q.top < y1 && q.box.y + q.box.h > y0).map((q) => [q.x, q.x + q.thickness, 'Another divider']);
  const spots = room.state.spots;
  const L = layoutFor(room);
  const placer = new Placer(L);
  const O = c.x + 60;
  for (const k of Object.keys(spots)) {
    if (L.board(rootOf(L, spots, spots[k]!.on)[0])?.bookcase !== c.id) continue;
    const q = placer.solid(spots, k);
    if (q.y < y1 && q.y + q.h > y0) taken.push([q.x - O, q.x - O + q.w, room.thing(k).name]);
  }
  return taken.sort((a, z) => a[0] - z[0]);
}

/** The place nearest to `want`, at most `tol` from it, in a free stretch between lo and hi at least `t` wide. */
function nearest(taken: ReadonlyArray<readonly [number, number, string?]>, { lo, hi, t, want, tol }: { lo: number; hi: number; t: number; want: number; tol: number }): number | null {
  let [e, best] = [lo, null as number | null];
  for (const q of [...taken, [hi, hi] as const]) {
    if (q[0] - e >= t - 0.01) {
      const x = Math.max(e, Math.min(q[0] - t, want));
      if (Math.abs(x - want) <= tol && (best == null || Math.abs(x - want) < Math.abs(best - want))) best = x;
    }
    e = Math.max(e, q[1]);
  }
  return best == null ? null : +best.toFixed(2);
}

/** The divider put in the nearest nook, if the bookcase stays sound. */
function plant(room: Furnished, { id, d, tol }: { id: string; d: Divider; tol?: number }): Made<{ room: Furnished; x: number }> {
  const n = nook(room, { id, d, want: d.x, ...(tol == null ? {} : { tol }) });
  if (n.x == null) return { why: n.why };
  const r = sound(room, { ...room, wall: withBookcase(room.wall, planted(bookcaseIn(room.wall, id), { ...d, x: n.x })) }, id);
  return 'o' in r ? { o: { room: r.o, x: n.x } } : r;
}

const wished = (room: Furnished, say: string, wish: Wish): Built => ({ room, say, changed: false, wish });

/**
 * A new divider through rows ja to jb, near the middle of what the owner sees (`middle`, along the wall), named `name`
 * when given (the screen's, decision 146).
 */
export function newDivider(room: Furnished, { id, ja, jb, middle, name }: { id: string; ja: number; jb: number; middle: number; name?: string }): Built {
  const c = bookcaseIn(room.wall, id);
  const g = shapeOf(c);
  const at = middle - c.x - 67;
  const x = at < g.w * 0.1 || at > g.w * 0.9 - 14 ? g.w / 2 - 7 : at;
  const n = () => 1 + Math.max(0, ...(c.dividers ?? []).map((d) => Number(d.id.split('d').pop())));
  const d: Divider = { id: name ?? `${id}d${n()}`, x, thickness: 14, from: g.rows[ja]!.id, to: g.rows[jb]!.id };
  const q = plant(room, { id, d });
  if ('o' in q) return kept(q.o.room, 'The divider is in. Drag it to move it.');
  return wished(room, ja === jb ? 'This row has no free strip for it.' : `No strip is free in all ${jb - ja + 1} rows at once.`, { bookcase: id, divider: d });
}

/**
 * The divider changed to `d` (moved, made longer, stood on another row), within `tol` of where it was asked for.
 * Moved further than that, it says why, and the wish stays. Not at all: `now` decides, or the wish is kept.
 */
export function setDivider(room: Furnished, { id, d, key, tol, now }: { id: string; d: Divider; key: 'place' | 'tall' | 'foot'; tol?: number; now?: (why: string) => Built }): Built {
  const q = plant(room, { id, d, ...(tol == null ? {} : { tol }) });
  if ('why' in q) return now ? now(q.why) : wished(room, tell(q.why), { bookcase: id, divider: d });
  const far = Math.abs(q.o.x - d.x) > 3 && key === 'place';
  const there = nook(room, { id, d, want: d.x, tol: 0 });
  const out = kept(q.o.room, far ? tell(there.x == null ? there.why : '') : 'Changed.');
  return { ...out, wish: far ? { bookcase: id, divider: d } : null };
}

/** The divider taken out; the books stay where they are. */
export function dropDivider(room: Furnished, { id, divider }: { id: string; divider: string }): Built {
  const c = bookcaseIn(room.wall, id);
  return kept({ ...room, wall: withBookcase(room.wall, { ...c, dividers: (c.dividers ?? []).filter((d) => d.id !== divider) }) }, 'The divider is out. The books stay where they are.');
}

/** Where a divider `L` long, standing on row ib, reaches up to: the row, and how high in it unless all the way. */
function span(g: Shape, ib: number, L: number): Pick<Divider, 'from' | 'height'> {
  const y = g.rows[ib]!.y - L;
  for (let i = ib; i > 0; i--) {
    const q = g.rows[i]!;
    if (y > g.rows[i - 1]!.y - 24) return reaching(q, y);
  }
  return reaching(g.rows[0]!, y);
}
const reaching = (q: Shape['rows'][number], y: number) => (q.y - y >= q.height - 12 ? { from: q.id } : { from: q.id, height: Math.max(24, Math.round(q.y - y)) });

/** The divider `L` long, as far as it goes. */
export function dividerLength(room: Furnished, { id, divider, want: L }: { id: string; divider: string; want: number }): Built {
  const c = bookcaseIn(room.wall, id);
  const g = shapeOf(c);
  const d = g.dividers.find((q) => q.id === divider)!;
  const mk = (v: number): Divider => {
    const { height: _, ...rest } = dividerIn(c, divider);
    return { ...rest, ...span(g, d.bottomRow, v) };
  };
  const same = (a: Divider) => a.from === d.from && a.height === d.height;
  const want = mk(L);
  if (same(want)) return refused(room, '');
  return setDivider(room, {
    id,
    d: want,
    key: 'tall',
    tol: 0.6,
    now: (w) => {
      const q = reach({ now: Math.round(d.box.h), want: L, step: 1 }, (v) => {
        const e = mk(v);
        const n = plant(room, { id, d: e, tol: 0.6 });
        return 'o' in n ? { o: { room: n.o.room, e } } : n;
      });
      if (q?.o && !same(q.o.e)) return { ...kept(q.o.room, tell(w)), wish: { bookcase: id, divider: want } };
      return wished(room, tell(w), { bookcase: id, divider: want });
    },
  });
}

/** The divider `want` thick, keeping its middle, as far as it goes. */
export function dividerThickness(room: Furnished, { id, divider, want }: { id: string; divider: string; want: number }): Built {
  const d = dividerIn(bookcaseIn(room.wall, id), divider);
  const mk = (x: number): Divider => ({ ...d, thickness: x, x: Math.max(0, d.x - (x - d.thickness) / 2) });
  const q = reach({ now: d.thickness, want: Math.max(WOOD.t[0], Math.min(WOOD.t[1], want)), step: 1 }, (x) => {
    const n = plant(room, { id, d: mk(x), tol: Math.abs(x - d.thickness) / 2 + 1 });
    return 'o' in n ? { o: n.o.room } : n;
  });
  if (!q) return refused(room, '');
  const wish = { bookcase: id, divider: mk(want) };
  if (q.o) return { ...kept(q.o, tell(q.why)), wish: q.why ? wish : null };
  return wished(room, tell(q.why), wish);
}

/** The divider standing on row j, through as many rows as before. */
export function dividerFoot(room: Furnished, { id, divider, j }: { id: string; divider: string; j: number }): Built {
  const c = bookcaseIn(room.wall, id);
  const g = shapeOf(c);
  const o = g.dividers.find((q) => q.id === divider)!;
  const d = { ...dividerIn(c, divider), to: g.rows[j]!.id, from: g.rows[Math.max(0, j - (o.bottomRow - o.topRow))]!.id };
  return setDivider(room, { id, d, key: 'foot', tol: 60 });
}

/**
 * Room made for the divider the owner wished for: in each of its rows the books on either side slide away from it,
 * keeping their order. It goes where that works nearest to the wish.
 */
export function makeRoom(room: Furnished, { bookcase: id, divider: d }: Wish): Built {
  const c = bookcaseIn(room.wall, id);
  const g = shapeOf(c);
  const L = layoutFor(room);
  let full = '';
  const tryAt = (x: number): Furnished | null => {
    const me = shapeOf(planted(c, { ...d, x })).dividers.find((q) => q.id === d.id)!;
    const N: Record<string, Spot> = { ...room.state.spots };
    for (let j = me.topRow; j <= me.bottomRow; j++) {
      const r = slideAside(room, { b: rowBoardId(id, g.rows[j]!.id), z0: x - g.rows[j]!.left, d, N });
      if (r === 'blocked') return null;
      if (r === 'full') {
        full ||= rowName(j, g.rows.length);
        return null;
      }
    }
    const s = sound(room, { ...room, wall: withBookcase(room.wall, planted(c, { ...d, x })), state: { ...room.state, spots: N } }, id);
    if ('why' in s || bridges(L, N).some((k) => !isStable(L, N, k))) {
      full ||= 'that row';
      return null;
    }
    return s.o;
  };
  for (let k = 0; k <= g.w; k += 6)
    for (const x of k ? [d.x - k, d.x + k] : [d.x]) {
      if (x < 0 || x + d.thickness > g.w) continue;
      const o = tryAt(+x.toFixed(2));
      if (o) return kept(o, 'The divider is in. The books beside it slid along, in the same order.');
    }
  return { room, say: `${full === 'that row' ? 'There' : full} has no room for it. Take something out of that row first.`, changed: false, wish: null };
}

/** In one row, the books slid away from a divider from z0 (from the row's left end): into N, or why not. */
function slideAside(room: Furnished, { b, z0, d, N }: { b: string; z0: number; d: Divider; N: Record<string, Spot> }): '' | 'blocked' | 'full' {
  const L = layoutFor(room);
  const B = L.board(b)!;
  const z1 = z0 + d.thickness;
  const m = (z0 + z1) / 2;
  if (z1 <= 0 || z0 >= B.w) return '';
  const no = (B.dividers ?? []).filter((q) => q.id !== d.id);
  if (no.some((q) => q.x < z1 - 0.01 && q.x + q.w > z0 + 0.01)) return 'blocked';
  const lo = Math.max(0, ...no.filter((q) => q.x < m).map((q) => q.x + q.w));
  const hi = Math.min(B.w, ...no.filter((q) => q.x > m).map((q) => q.x));
  const spots = room.state.spots;
  const l = rowOn(L, spots, B)
    .filter((q) => q.x + q.w / 2 > lo && q.x + q.w / 2 < hi)
    .map((q) => ({ ...q, o: spots[q.k]!.x - q.x }));
  const k = splitAt(l, { m, room: [z0 - lo, hi - z1] });
  if (k < 0) return 'full';
  slide(l, { k, z0, z1, N });
  return '';
}

/** Where the row splits for the divider: as near to where it stands now as both sides have room; -1 if never. */
function splitAt(l: ReadonlyArray<{ x: number; w: number }>, { m, room: [left, right] }: { m: number; room: readonly [number, number] }): number {
  const sum = (a: typeof l) => a.reduce((u, q) => u + q.w, 0);
  const k0 = l.filter((q) => q.x + q.w / 2 < m).length;
  let k = -1;
  for (let i = 0; i <= l.length; i++) if (sum(l.slice(0, i)) <= left && sum(l.slice(i)) <= right && (k < 0 || Math.abs(i - k0) < Math.abs(k - k0))) k = i;
  return k;
}

/** The things before k slide left to end at z0, the rest right to start at z1, each only as far as it must. */
function slide(l: ReadonlyArray<{ k: string; x: number; w: number; o: number }>, { k, z0, z1, N }: { k: number; z0: number; z1: number; N: Record<string, Spot> }): void {
  let e = z0;
  for (let i = k - 1; i >= 0; i--) {
    const q = l[i]!;
    const X = Math.min(q.x, e - q.w);
    if (X !== q.x) N[q.k] = { ...N[q.k]!, x: X + q.o };
    e = X;
  }
  e = z1;
  for (const q of l.slice(k)) {
    const X = Math.max(q.x, e);
    if (X !== q.x) N[q.k] = { ...N[q.k]!, x: X + q.o };
    e = X + q.w;
  }
}
