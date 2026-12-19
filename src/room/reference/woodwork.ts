// Tests only (package P4c): every piece of carpentry the owner can do, as moves made of plain numbers (moves.ts says
// how). Each picks a bookcase, row, divider or wall shelf of the room the owner is in, and asks for a size anywhere
// from below the smallest to above the largest, so the limits are tried too.
import { compact, dropBookcase, newBookcase, stepBookcase, takeAway, trade } from '../along';
import { shapeOf, type Bookcase, type Divider } from '../bookcase';
import type { Built, Furnished } from '../carpentry';
import { dividerFoot, dividerLength, dividerThickness, dropDivider, makeRoom, newDivider, setDivider } from '../dividers';
import { closeGaps, openGap } from '../gaps';
import { changeLook, type BookcaseLook } from '../look';
import { addRow, bookcaseHeight, bookcaseWidth, dropRow, freeEnd, rowHeight, rowLength, rowThickness, shove } from '../rows';
import { moveShelf, newPlinth, newShelf, putAwayShelf, shelfHeight, shelfLength, shelfThickness } from '../shelves';
import { layoutFor } from '../carpentry';
import { byBuilt, pick, span, type Doer, type Done, type Kit } from './moves';
import { newId, type Home } from '../home';

type Wood = (room: Furnished) => Built;
const done = (home: Home, kit: Kit, f: Wood): Done => byBuilt(home, f(home.here), kit);

/** A bookcase of the room here, with its shape, or null when there is none. */
function bookcaseAt(home: Home, n: number): { c: Bookcase; rows: number } | null {
  const c = pick(home.here.wall.bookcases, n);
  return c ? { c, rows: shapeOf(c).rows.length } : null;
}

/** A carpentry move on one row of a bookcase: `f` gets the bookcase id, the row and the next number. */
const onRow = (f: (a: { id: string; j: number; v: number; rows: number }) => Wood): Doer => (home, n, kit) => {
  const at = bookcaseAt(home, n[0]!);
  return at && done(home, kit, f({ id: at.c.id, j: n[1]! % at.rows, v: n[2]!, rows: at.rows }));
};

/** A carpentry move on one divider: `f` gets the bookcase, the divider and the next numbers. */
const onDivider = (f: (a: { id: string; d: Divider; v: number; w: number; rows: number }) => Wood): Doer => (home, n, kit) => {
  const cases = home.here.wall.bookcases.filter((c) => c.dividers?.length);
  const c = pick(cases, n[0]!);
  const d = c && pick(c.dividers!, n[1]!)!;
  return c && d ? done(home, kit, f({ id: c.id, d, v: n[2]!, w: n[3]!, rows: shapeOf(c).rows.length })) : null;
};

/** A carpentry move on one wall shelf or plinth. */
const onShelf = (f: (a: { id: string; v: number; w: number }) => Wood): Doer => (home, n, kit) => {
  const s = pick(home.here.wall.shelves, n[0]!);
  return s ? done(home, kit, f({ id: s.id, v: n[1]!, w: n[2]! })) : null;
};

/** A new id: the prefix and one more than any number already used with it. */
const fresh = (prefix: string, ids: readonly string[]) => `${prefix}${1 + Math.max(0, ...ids.filter((k) => k.startsWith(prefix)).map((k) => Number(k.slice(prefix.length)) || 0))}`;

const LOOKS: readonly BookcaseLook[] = ['wood', 'glass', 'stone', 'coffin'];
const STEPS = [4, 40, 200];

/** Rows and the bookcase's size. */
const ROWS: Record<string, Doer> = {
  rowHeight: onRow(({ id, j, v }) => (r) => rowHeight(r, { id, j, want: span(v, [40, 440]) })),
  rowThickness: onRow(({ id, j, v }) => (r) => rowThickness(r, { id, j, want: span(v, [4, 50]) })),
  rowLength: onRow(({ id, j, v }) => (r) => rowLength(r, { id, j, want: span(v, [0, 1500]) })),
  freeEnd: onRow(({ id, j, v }) => (r) => freeEnd(r, { id, j, side: v % 2 ? 'left' : 'right' })),
  addRow: onRow(({ id, v, rows }) => (r) => addRow(r, { id, j: v % (rows + 1) })),
  dropRow: onRow(({ id, j, v }) => (r) => dropRow(r, { id, j, yes: v % 3 > 0 })),
  shove: onRow(({ id, j, v, rows }) => (r) => (j < rows - 1 ? shove(r, { id, j, dy: span(v, [-120, 120]) }) : rowHeight(r, { id, j, want: span(v, [40, 440]) }))),
  bookcaseWidth: onRow(({ id, v }) => (r) => bookcaseWidth(r, { id, want: span(v, [200, 1500]) })),
  bookcaseHeight: onRow(({ id, v }) => (r) => bookcaseHeight(r, { id, want: span(v, [150, 1400]) })),
};

/** Dividers. */
const DIVIDERS: Record<string, Doer> = {
  newDivider: onRow(({ id, j, v, rows }) => (r) => newDivider(r, { id, ja: Math.min(j, v % rows), jb: Math.max(j, v % rows), middle: r.wall.bookcases.find((c) => c.id === id)!.x + (v % 900) })),
  moveDivider: onDivider(({ id, d, v }) => (r) => setDivider(r, { id, d: { ...d, x: span(v, [-30, 1400]) }, key: 'place' })),
  dividerLength: onDivider(({ id, d, v }) => (r) => dividerLength(r, { id, divider: d.id, want: span(v, [0, 900]) })),
  dividerThickness: onDivider(({ id, d, v }) => (r) => dividerThickness(r, { id, divider: d.id, want: span(v, [2, 50]) })),
  dividerFoot: onDivider(({ id, d, v, rows }) => (r) => dividerFoot(r, { id, divider: d.id, j: v % rows })),
  dropDivider: onDivider(({ id, d }) => (r) => dropDivider(r, { id, divider: d.id })),
  makeRoom: onRow(({ id, j, v, rows }) => (r) => {
    const c = r.wall.bookcases.find((q) => q.id === id)!;
    const g = shapeOf(c);
    const k = v % rows;
    const divider = { id: fresh(`${id}d`, (c.dividers ?? []).map((d) => d.id)), x: v % Math.max(1, g.w - 14), thickness: 14, from: g.rows[Math.min(j, k)]!.id, to: g.rows[Math.max(j, k)]!.id };
    return makeRoom(r, { bookcase: id, divider });
  }),
};

/** Gaps on a row, bookcases along the wall, wall shelves and plinths, and a bookcase's look. */
const ALONG: Record<string, Doer> = {
  closeGaps: (home, n, kit) => {
    const b = pick(layoutFor(home.here).boards, n[0]!)!;
    return done(home, kit, (r) => closeGaps(r, { board: b.id }));
  },
  openGap: (home, n, kit) => {
    const id = pick(Object.keys(home.here.state.spots), n[0]!);
    return id ? done(home, kit, (r) => openGap(r, { id })) : null;
  },
  stepBookcase: (home, n, kit) => {
    const at = bookcaseAt(home, n[0]!);
    if (!at) return null;
    const dx = (n[1]! % 2 ? 1 : -1) * STEPS[n[2]! % 3]!;
    const run = n[3]! % 4 === 0;
    const first = done(home, kit, (r) => stepBookcase(r, { id: at.c.id, dx, run }));
    if (n[4]! % 2 === 0) return first;
    const second = done(first.home, kit, (r) => stepBookcase(r, { id: at.c.id, dx, run })); // pressed again: past
    return { ...second, changed: first.changed || second.changed };
  },
  dropBookcase: (home, n, kit) => {
    const at = bookcaseAt(home, n[0]!);
    return at && done(home, kit, (r) => dropBookcase(r, { id: at.c.id, want: span(n[1]!, [-200, 6000]) }));
  },
  trade: (home, n, kit) => {
    const [a, b] = [bookcaseAt(home, n[0]!), bookcaseAt(home, n[1]!)];
    return a && b && a.c.id !== b.c.id ? done(home, kit, (r) => trade(r, { id: a.c.id, other: b.c.id })) : null;
  },
  compact: (home, _n, kit) => done(home, kit, compact),
  takeAway: (home, n, kit) => {
    const at = bookcaseAt(home, n[0]!);
    return at && done(home, kit, (r) => takeAway(r, { id: at.c.id, yes: n[1]! % 3 > 0 }));
  },
  newBookcase: (home, _n, kit) => done(home, kit, (r) => newBookcase(r, { id: newId(home, 'nb') })),
  newShelf: (home, n, kit) => done(home, kit, (r) => newShelf(r, { id: newId(home, 'ns'), middle: span(n[0]!, [0, 5000]) })),
  newPlinth: (home, n, kit) => done(home, kit, (r) => newPlinth(r, { id: newId(home, 'np'), middle: span(n[0]!, [0, 5000]) })),
  putAwayShelf: onShelf(({ id }) => (r) => putAwayShelf(r, { id })),
  moveShelf: onShelf(({ id, v, w }) => (r) => moveShelf(r, { id, x: span(v, [-100, 6000]), y: span(w, [-600, 900]) })),
  shelfHeight: onShelf(({ id, v }) => (r) => shelfHeight(r, { id, want: span(v, [-50, 1400]) })),
  shelfLength: onShelf(({ id, v }) => (r) => shelfLength(r, { id, want: span(v, [0, 1200]) })),
  shelfThickness: onShelf(({ id, v }) => (r) => shelfThickness(r, { id, want: span(v, [2, 60]) })),
  changeLook: (home, n, kit) => {
    const at = bookcaseAt(home, n[0]!);
    return at && done(home, kit, (r) => changeLook(r, { id: at.c.id, look: LOOKS[n[1]! % 4]! }));
  },
};

/** The carpentry moves, by name. */
export const WOOD_MOVES: Record<string, Doer> = { ...ROWS, ...DIVIDERS, ...ALONG };
