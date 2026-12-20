// Tests only (package P7a): the carpentry as the app makes it (carpenter.ts and joinery.ts, the actions the Carpentry
// panel and the keys call), as moves made of plain numbers like moves.ts. Each picks a bookcase, row, divider or wall
// shelf of the room as shown, asks for a size anywhere from below the smallest to above the largest, and says yes or
// no when the room asks first.
import { shapeOf } from '../bookcase';
import { addBookcase, addPlinth, addWallShelf, closeRowGaps, compactWall, gapAfter, heightenBookcase, lengthenWallShelf, lookOfBookcase, moveWallShelf, putAwayWallShelf, raiseWallShelf, renameBookcase, stepTheBookcase, takeAwayBookcase, thickenWallShelf, widenBookcase } from '../carpenter';
import type { Act } from '../editing';
import type { Home } from '../home';
import { addDivider, addRowAt, addRowBeside, cutEnd, lengthenDivider, lengthenRow, moveBoardUnder, placeDivider, spaceAboveRow, standDividerOn, takeOutDivider, takeOutRow, thickenDivider, thickenRow } from '../joinery';
import { pick } from './moves';

/** An app action, given the question the owner agreed to when the room asked first. */
export type AppMake = (agreed?: string) => Act;
type AppDoer = (home: Home, n: readonly number[]) => AppMake | null;

const LOOKS = ['wood', 'glass', 'stone', 'coffin'] as const;
/** A size from 20 below the smallest to 20 above the largest, so the limits are tried. */
const size = (v: number, [lo, hi]: readonly [number, number]) => lo - 20 + (v % (hi - lo + 40));

const caseAt = (home: Home, n: number) => pick(home.here.wall.bookcases, n);
const onCase = (f: (id: string, v: number, w: number) => AppMake): AppDoer => (home, n) => {
  const c = caseAt(home, n[0]!);
  return c ? f(c.id, n[2]!, n[3]!) : null;
};
const onRow = (f: (ref: { bookcase: string; row: string }, v: number, w: number) => AppMake): AppDoer => (home, n) => {
  const c = caseAt(home, n[0]!);
  const q = c && pick(shapeOf(c).rows, n[1]!);
  return c && q ? f({ bookcase: c.id, row: q.id }, n[2]!, n[3]!) : null;
};
const onDivider = (f: (ref: { bookcase: string; divider: string }, v: number, rows: readonly string[]) => AppMake): AppDoer => (home, n) => {
  const c = pick(home.here.wall.bookcases.filter((k) => k.dividers?.length), n[0]!);
  const d = c && pick(c.dividers!, n[1]!);
  return c && d ? f({ bookcase: c.id, divider: d.id }, n[2]!, shapeOf(c).rows.map((q) => q.id)) : null;
};
const onShelf = (f: (id: string, v: number, w: number) => AppMake): AppDoer => (home, n) => {
  const b = pick(home.here.wall.shelves, n[0]!);
  return b ? f(b.id, n[2]!, n[3]!) : null;
};
const middleOf = (v: number) => v % 4000;

/** Every action the Carpentry panel and the keys offer. */
export const APP_WOOD: Record<string, AppDoer> = {
  rename: onCase((id, v) => () => renameBookcase({ id, name: ['', '  ', 'Oak', 'A name far too long for the plate'][v % 4]! })),
  widen: onCase((id, v) => () => widenBookcase({ id, want: size(v, [240, 1400]) })),
  heighten: onCase((id, v) => () => heightenBookcase({ id, want: size(v, [220, 1260]) })),
  look: onCase((id, v) => () => lookOfBookcase({ id, look: LOOKS[v % 4]! })),
  stepCase: onCase((id, v, w) => () => stepTheBookcase({ id, dx: [-14, 14, -6, 6, -1, 1][v % 6]!, held: w % 2 === 0 })),
  takeAway: onCase((id) => (agreed) => takeAwayBookcase({ id, agreed })),
  compact: () => () => compactWall(),
  addCase: () => () => addBookcase(),
  addShelf: (_, n) => () => addWallShelf({ middle: middleOf(n[2]!) }),
  addPlinth: (_, n) => () => addPlinth({ middle: middleOf(n[2]!) }),
  moveShelf: onShelf((id, v, w) => () => moveWallShelf({ id, dx: (v % 13) * 6 - 36, dy: (w % 13) * 6 - 36 })),
  shelfLength: onShelf((id, v) => () => lengthenWallShelf({ id, want: size(v, [70, 900]) })),
  shelfThick: onShelf((id, v) => () => thickenWallShelf({ id, want: size(v, [8, 42]) })),
  shelfRaise: onShelf((id, v) => () => raiseWallShelf({ id, want: size(v, [20, 400]) })),
  putAway: onShelf((id) => () => putAwayWallShelf({ id })),
  gapAfter: (home, n) => {
    const ids = Object.keys(home.here.state.spots);
    const id = pick(ids, n[0]!);
    return id ? () => gapAfter({ id }) : null;
  },
  closeGaps: onRow((ref) => () => closeRowGaps(ref)),
  rowSpace: onRow((ref, v) => () => spaceAboveRow({ ...ref, want: size(v, [60, 420]) })),
  rowThick: onRow((ref, v) => () => thickenRow({ ...ref, want: size(v, [8, 42]) })),
  rowLength: onRow((ref, v) => () => lengthenRow({ ...ref, want: size(v, [24, 1400]) })),
  cutEnd: onRow((ref, v) => () => cutEnd({ ...ref, side: v % 2 ? 'left' : 'right' })),
  board: onRow((ref, v) => () => moveBoardUnder({ ...ref, dy: v % 2 ? -7 : 7 })),
  addRow: onCase((id, v) => () => addRowAt({ bookcase: id, at: v % 6 })),
  addBeside: onRow((ref, v) => () => addRowBeside({ ...ref, below: v % 2 === 0 })),
  takeOutRow: onRow((ref) => (agreed) => takeOutRow({ ...ref, agreed })),
  addDivider: (home, n) => {
    const c = caseAt(home, n[0]!);
    if (!c) return null;
    const rows = shapeOf(c).rows;
    const [a, b] = [pick(rows, n[1]!)!, pick(rows, n[2]!)!].sort((x, y) => rows.indexOf(x) - rows.indexOf(y)); // a bookcase has a row
    return () => addDivider({ bookcase: c.id, from: a!.id, to: b!.id, middle: middleOf(n[3]!) });
  },
  placeDivider: onDivider((ref, v) => () => placeDivider({ ...ref, x: (v % 1500) - 50 })),
  dividerLength: onDivider((ref, v) => () => lengthenDivider({ ...ref, want: size(v, [24, 1260]) })),
  dividerThick: onDivider((ref, v) => () => thickenDivider({ ...ref, want: size(v, [8, 42]) })),
  standOn: onDivider((ref, v, rows) => () => standDividerOn({ ...ref, row: pick(rows, v)! })),
  takeOutDivider: onDivider((ref) => () => takeOutDivider(ref)),
};
