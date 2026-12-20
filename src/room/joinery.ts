// The owner's carpentry on screen, for the rows and dividers of one bookcase (package P7a, spec W2 to W4, W8 and W10).
// Each is an action for the state layer (room/session.ts), working on the row or divider by its own name, wherever it
// is by then. The rules are P4b's (rows.ts, dividers.ts). New rows and dividers are named with this device's mark.
import { shapeOf } from './bookcase';
import type { Wish } from './carpentry';
import { NAME_STARTS } from './carpenter';
import { dividerFoot, dividerLength, dividerThickness, dropDivider, makeRoom, newDivider, setDivider } from './dividers';
import type { Act } from './editing';
import { confirmed, doneOf, gone, onDivider, onRoom, onRow, type DividerRef, type RowRef } from './onWood';
import { addRow, dropRow, freeEnd, rowHeight, rowLength, rowThickness, shove } from './rows';

/** The clear space above a row (room units), as far as it goes; the bookcase grows or shrinks with it. */
export const spaceAboveRow = (ref: RowRef & { want: number }): Act => onRow(ref, (room, { j }) => rowHeight(room, { id: ref.bookcase, j, want: ref.want }));

/** The thickness of a row's board (room units). */
export const thickenRow = (ref: RowRef & { want: number }): Act => onRow(ref, (room, { j }) => rowThickness(room, { id: ref.bookcase, j, want: ref.want }));

/** How long a row is, cut back at its free end (room units). */
export const lengthenRow = (ref: RowRef & { want: number }): Act => onRow(ref, (room, { j }) => rowLength(room, { id: ref.bookcase, j, want: ref.want }));

/** Which end of a row is cut back. */
export const cutEnd = (ref: RowRef & { side: 'left' | 'right' }): Act => onRow(ref, (room, { j }) => freeEnd(room, { id: ref.bookcase, j, side: ref.side }));

/** The board under a row moved by dy (room units, below zero up): this row gets less space, the one below more. */
export const moveBoardUnder = (ref: RowRef & { dy: number }): Act => onRow(ref, (room, { j }) => shove(room, { id: ref.bookcase, j, dy: ref.dy }));

/** A new empty row at place `at` from the top (0: the top; the number of rows: the bottom). */
export const addRowAt = ({ bookcase, at }: { bookcase: string; at: number }): Act => (home, newName) => {
  const c = home.here.wall.bookcases.find((q) => q.id === bookcase);
  const rows = c ? shapeOf(c).rows : [];
  if (!c) return gone(home);
  if (at < 0 || at > rows.length) return { home, say: '', changed: false };
  const name = newName(NAME_STARTS.row, rows.map((q) => q.id));
  return doneOf(home, addRow(home.here, { id: bookcase, j: at, name }), name);
};

/** A new empty row right above or below this one. */
export const addRowBeside = (ref: RowRef & { below: boolean }): Act => (home, newName, stored) => {
  const c = home.here.wall.bookcases.find((q) => q.id === ref.bookcase);
  const j = c ? shapeOf(c).rows.findIndex((q) => q.id === ref.row) : -1;
  return j < 0 ? gone(home) : addRowAt({ bookcase: ref.bookcase, at: j + (ref.below ? 1 : 0) })(home, newName, stored);
};

/** The row taken out; with things on it only once the owner said yes to `agreed` (spec W8). One row has to stay. */
export const takeOutRow = (ref: RowRef & { agreed?: string }): Act =>
  onRow(ref, (room, { j }) => confirmed((yes) => dropRow(room, { id: ref.bookcase, j, yes }), ref.agreed));

/** A new divider through rows `from` to `to` (by name), near `middle` (the middle of what the owner sees, room units). */
export const addDivider = ({ bookcase, from, to, middle }: { bookcase: string; from: string; to: string; middle: number }): Act =>
  (home, newName) => {
    const c = home.here.wall.bookcases.find((q) => q.id === bookcase);
    const rows = c ? shapeOf(c).rows : [];
    const [ja, jb] = [rows.findIndex((q) => q.id === from), rows.findIndex((q) => q.id === to)];
    if (!c || ja < 0 || jb < ja) return gone(home);
    const name = newName(NAME_STARTS.divider, (c.dividers ?? []).map((d) => d.id));
    return doneOf(home, newDivider(home.here, { id: bookcase, ja, jb, middle, name }), name);
  };

/** The divider moved to x (from the bookcase's inside left, room units); where it does not fit it says why and is wished for. */
export const placeDivider = (ref: DividerRef & { x: number }): Act => onDivider(ref, (room, d) => setDivider(room, { id: ref.bookcase, d: { ...d, x: ref.x }, key: 'place' }));

/** How long the divider is, up through the rows above (room units). */
export const lengthenDivider = (ref: DividerRef & { want: number }): Act => onDivider(ref, (room) => dividerLength(room, { id: ref.bookcase, divider: ref.divider, want: ref.want }));

/** How thick the divider is (room units), keeping its middle. */
export const thickenDivider = (ref: DividerRef & { want: number }): Act => onDivider(ref, (room) => dividerThickness(room, { id: ref.bookcase, divider: ref.divider, want: ref.want }));

/** The divider standing on another row (by name), through as many rows as before. */
export const standDividerOn = (ref: DividerRef & { row: string }): Act =>
  onDivider(ref, (room) => {
    const j = shapeOf(room.wall.bookcases.find((c) => c.id === ref.bookcase)!).rows.findIndex((q) => q.id === ref.row); // onDivider found the bookcase
    return j < 0 ? { room, say: '', changed: false } : dividerFoot(room, { id: ref.bookcase, divider: ref.divider, j });
  });

/** The divider taken out; the books stay where they are. */
export const takeOutDivider = (ref: DividerRef): Act => onDivider(ref, (room) => dropDivider(room, { id: ref.bookcase, divider: ref.divider }));

/** Room made for the divider the owner wished for: the books in its rows slide aside, in the same order. */
export const slideAsideFor = (wish: Wish): Act =>
  onRoom((room) => {
    const c = room.wall.bookcases.find((q) => q.id === wish.bookcase);
    const rows = c ? shapeOf(c).rows.map((q) => q.id) : [];
    const [a, b] = [rows.indexOf(wish.divider.from), rows.indexOf(wish.divider.to)];
    return a >= 0 && b >= a ? makeRoom(room, wish) : null; // its rows were taken out meanwhile
  });
