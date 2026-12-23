// The shape of a bookcase and the boards things stand on (package P4b, carried over from the prototype's `geo`,
// `capOf`, `rowsOf` and the coffin in furniture.js). Pure numbers: a bookcase in, its rows and boards out.
//
// Measures are the room's own units (7 to the centimetre). The floor of the bookcase is at y 812, and y grows
// downwards. A bookcase is `width` wide inside, with 60 of wood and room on either side, so 120 wider outside.
import type { Box } from './things';

/** One row of a bookcase, from the top: the clear height above the board and the board's thickness. */
export interface ShelfRow {
  id: string;
  height: number;
  thickness: number;
  /** How far the row is cut back from the left and the right, for a stepped bookcase. */
  left?: number;
  right?: number;
  /** Which end is cut when the row is made shorter: the right one unless this says left. */
  side?: 'left';
}

/** A divider standing in a bookcase, through row `from` down to row `to`. */
export interface Divider {
  id: string;
  x: number;
  thickness: number;
  from: string;
  to: string;
  /** How high it is in its top row, when it does not reach the row above. */
  height?: number;
}

export interface Bookcase {
  id: string;
  x: number;
  name: string;
  /** Inside width. */
  width?: number;
  rows?: readonly ShelfRow[];
  dividers?: readonly Divider[];
  /** How it looks; only the coffin has a shape of its own: narrow at the top and the foot. */
  shape?: 'wood' | 'glass' | 'stone' | 'coffin';
}

/** The floor every bookcase stands on. */
export const BOOKCASE_FLOOR = 812;
/** The side of a bookcase, from its outer edge to the inside. */
export const SIDE = 60;
const DEFAULT_WIDTH = 700;
export const DEFAULT_ROWS: readonly ShelfRow[] = ['s1', 's2', 's3', 's4'].map((id) => ({ id, height: 152, thickness: 14 }));

/** A row laid out: `y` is the top of its board, `top` the top of the clear space above it. */
export interface PlacedRow extends Required<Pick<ShelfRow, 'id' | 'height' | 'thickness' | 'left' | 'right'>> {
  side?: 'left';
  y: number;
  top: number;
}

export interface PlacedDivider extends Divider {
  /** Index of its top and bottom row. */
  topRow: number;
  bottomRow: number;
  top: number;
  box: Box & { name: string };
}

export interface Shape {
  /** Inside and outside width. */
  w: number;
  W: number;
  coffin: boolean;
  rows: PlacedRow[];
  dividers: PlacedDivider[];
  /** How far the top is above the standard one (negative: higher). */
  up: number;
  /** Its height, from the floor of the room to its top. */
  H: number;
}

// The coffin: half its inside width at a height, widest at the shoulders.
const COFFIN = { top: 0.62, shoulder: 0.27, foot: 0.66 };
export function coffinHalf(w: number, top: number, y: number): number {
  const t = (y - top) / (BOOKCASE_FLOOR - top);
  const q = COFFIN;
  return (w / 2) * (t < q.shoulder ? q.top + ((1 - q.top) * t) / q.shoulder : 1 - ((1 - q.foot) * (t - q.shoulder)) / (1 - q.shoulder));
}
/** The height of the shoulders of a coffin whose top row starts at `top`. */
export const coffinShoulder = (top: number) => top + COFFIN.shoulder * (BOOKCASE_FLOOR - top);
/** How far a piece from y0 down to y1 must stay from the sides. The shape bulges out, so only its two ends count. */
export const coffinIn = (w: number, top: number, [y0, y1]: readonly [number, number]) => Math.ceil(w / 2 - Math.min(coffinHalf(w, top, y0), coffinHalf(w, top, y1)));

const shapes = new WeakMap<Bookcase, Shape>();

const placedRow = (row: ShelfRow, y: number): PlacedRow => ({
  id: row.id,
  height: row.height,
  thickness: row.thickness,
  left: row.left ?? 0,
  right: row.right ?? 0,
  ...(row.side ? { side: row.side } : {}),
  y,
  top: y - row.height,
});

/** The rows and dividers of a bookcase, laid out from the floor up. Worked out once per bookcase value. */
export function shapeOf(bookcase: Bookcase): Shape {
  const known = shapes.get(bookcase);
  if (known) return known;
  const w = bookcase.width ?? DEFAULT_WIDTH;
  const given = bookcase.rows ?? DEFAULT_ROWS;
  const rows: PlacedRow[] = [];
  let y = BOOKCASE_FLOOR;
  for (let j = given.length - 1; j >= 0; j--) {
    const row = given[j]!;
    y -= row.thickness;
    rows[j] = placedRow(row, y);
    y -= row.height;
  }
  const coffin = bookcase.shape === 'coffin';
  if (coffin) for (const q of rows) q.left = q.right = coffinIn(w, rows[0]!.top, [q.y, q.y + q.thickness]);
  const dividers = (bookcase.dividers ?? []).flatMap((d) => placeDivider(bookcase, rows, d));
  const shape = { w, W: w + 2 * SIDE, coffin, rows, dividers, up: rows[0]!.top - 148, H: 900 - rows[0]!.top };
  shapes.set(bookcase, shape);
  return shape;
}

function placeDivider(bookcase: Bookcase, rows: readonly PlacedRow[], d: Divider): PlacedDivider[] {
  const topRow = rows.findIndex((q) => q.id === d.from);
  const bottomRow = rows.findIndex((q) => q.id === d.to);
  if (topRow < 0 || bottomRow < 0) return []; // a divider through a row that is gone stands nowhere
  const A = rows[topRow]!;
  const top = d.height == null ? A.top : A.y - Math.min(d.height, A.height);
  return [{ ...d, topRow, bottomRow, top, box: { name: 'the divider', x: bookcase.x + SIDE + d.x, y: top, w: d.thickness, h: rows[bottomRow]!.y - top } }];
}

/**
 * The clear height above row j between inside positions a and b. Where the rows above are cut back over the
 * whole stretch, the space reaches up through them.
 */
export function capacityOf(shape: Shape, j: number, [a, b]: readonly [number, number]): number {
  const row = shape.rows[j]!;
  if (shape.coffin) {
    const e = Math.max(Math.abs(a - shape.w / 2), Math.abs(b - shape.w / 2)) / (shape.w / 2);
    const top = shape.rows[0]!.top;
    const t = Math.max(0, ((e - COFFIN.top) * COFFIN.shoulder) / (1 - COFFIN.top));
    return Math.min(row.height, row.y - (top + t * (BOOKCASE_FLOOR - top)));
  }
  let h = row.height;
  for (let i = j - 1; i >= 0; i--) {
    const q = shape.rows[i]!;
    if (Math.min(b, shape.w - q.right) - Math.max(a, q.left) > 0.5) break;
    h += q.thickness + q.height;
  }
  return h;
}

/** A divider's piece inside one row, measured from the row's left end. */
export interface DividerPiece {
  id: string;
  x: number;
  w: number;
  h: number;
}

/** Something things stand on: a row of a bookcase, a wall shelf, a built-in sill or chest, or the floor. */
export interface Board {
  id: string;
  x: number;
  /** The top of the board, where things stand. */
  y: number;
  w: number;
  /** The clear height above it (the most anywhere along it). */
  c: number;
  name: string;
  /** The bookcase it belongs to. */
  bookcase?: string;
  /** Needs the full check: a coffin row, a divider, a cut-back row above, or a low row. */
  odd?: boolean;
  /** The dividers of its bookcase, as boxes on the wall. */
  wood?: readonly Box[];
  /** Clear height between two wall x positions. */
  cap?: (a: number, b: number) => number;
  /** Where a row above ends, measured from the left end: good places to stop. */
  cuts?: readonly number[];
  /** The row is cut back on the left or right, so nothing leans on that side. */
  openLeft?: boolean;
  openRight?: boolean;
  dividers?: readonly DividerPiece[];
  /** Stretches where nothing may stand, from the left end. */
  blocked?: ReadonlyArray<readonly [number, number]>;
  /** A plinth: a wall shelf standing on the floor. */
  plinth?: boolean;
}

const ORDINAL = ['Top', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'];
/** A row's name in the owner's words: Top shelf, Second shelf … Bottom shelf, or Only shelf. */
export const rowName = (j: number, n: number) => (n === 1 ? 'Only shelf' : j === n - 1 ? 'Bottom shelf' : `${ORDINAL[j] ?? `Row ${j + 1}`} shelf`);

/** The id of the board of a row: `<bookcase>:<row>`. */
export const rowBoardId = (bookcase: string, row: string) => `${bookcase}:${row}`;

const boards = new WeakMap<Bookcase, Board[]>();

/** Every board of a bookcase, from the top row down. */
export function boardsOfBookcase(bookcase: Bookcase): Board[] {
  const known = boards.get(bookcase);
  if (known) return known;
  const shape = shapeOf(bookcase);
  const made = shape.rows.map((_, j) => rowBoard(bookcase, shape, j));
  boards.set(bookcase, made);
  return made;
}

/** Where the rows above end inside this one: there the clear height changes. */
function cutsAbove(shape: Shape, j: number, [lo, hi]: readonly [number, number]): number[] {
  if (shape.coffin) return [];
  const ends = shape.rows.slice(0, j).flatMap((u) => [u.left, shape.w - u.right]);
  return [...new Set(ends.filter((v) => v > lo && v < hi))].sort((a, b) => a - b);
}

function rowBoard(bookcase: Bookcase, shape: Shape, j: number): Board {
  const q = shape.rows[j]!;
  const inner = bookcase.x + SIDE;
  const lo = q.left;
  const hi = shape.w - q.right;
  const cuts = cutsAbove(shape, j, [lo, hi]);
  const ends = [lo, ...cuts, hi];
  const tall = shape.coffin ? q.height : Math.max(...ends.slice(1).map((v, k) => capacityOf(shape, j, [ends[k]!, v])));
  const dividers = shape.dividers
    .filter((d) => d.topRow <= j && j <= d.bottomRow && d.x < hi && d.x + d.thickness > lo)
    .map((d) => {
      const x = Math.max(d.x, lo);
      return { id: d.id, x: x - lo, w: Math.min(d.x + d.thickness, hi) - x, h: j > d.topRow ? q.height : q.y - d.top };
    });
  return {
    id: rowBoardId(bookcase.id, q.id),
    bookcase: bookcase.id,
    x: inner + lo,
    y: q.y,
    w: hi - lo,
    c: tall,
    name: `${bookcase.name}, ${rowName(j, shape.rows.length).toLowerCase()}`,
    odd: shape.coffin || dividers.length > 0 || tall > q.height || q.height < 151,
    wood: shape.dividers.map((d) => d.box),
    cap: (a, b) => capacityOf(shape, j, [a - inner, b - inner]),
    cuts: cuts.map((v) => v - lo),
    openLeft: lo > 0,
    openRight: q.right > 0,
    dividers,
    ...(dividers.length ? { blocked: dividers.map((d) => [d.x, d.x + d.w] as const) } : {}),
  };
}
