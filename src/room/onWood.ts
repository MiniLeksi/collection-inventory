// Carpentry as the owner's actions on screen (package P7a, spec W1 to W10): what every one of them shares. Each action
// names what it works on (a bookcase, a row, a divider, a wall shelf) and finds it again in the room as it is stored at
// that moment (room/editing.ts); gone by then (undone, or changed on another device), it is refused with a reason, so
// a rule is never handed a part that is not there. The rules themselves are P4b's, unchanged.
import { shapeOf, type Bookcase, type Divider } from './bookcase';
import type { Built, Furnished } from './carpentry';
import type { Act, Done } from './editing';
import { actedHere, type Home } from './home';
import type { WallShelf } from './wall';

/** Said when the wood acted on is no longer there (undone, or taken away on another device a moment ago). */
export const GONE = 'That is no longer there.';

/** What a rule gave, as what the screen is told. `made` is the name of a new part, kept only when it was made. */
export function doneOf(home: Home, b: Built, made?: string): Done {
  return {
    home: actedHere({ ...home, here: b.room }, b.room.state),
    say: b.say,
    changed: b.changed,
    ...(b.ask ? { ask: b.ask } : {}),
    ...(b.wish !== undefined ? { wish: b.wish } : {}),
    ...(made && b.changed ? { made } : {}),
  };
}

/** Refused: what it works on is gone. */
export const gone = (home: Home): Done => ({ home, say: GONE, changed: false });

/** Carpentry on the room here; `f` gives null when what it works on is gone. */
export const onRoom =
  (f: (room: Furnished, newName: Parameters<Act>[1]) => Built | null): Act =>
  (home, newName) => {
    const b = f(home.here, newName);
    return b ? doneOf(home, b) : gone(home);
  };

const bookcaseOf = (room: Furnished, id: string): Bookcase | undefined => room.wall.bookcases.find((c) => c.id === id);

/** Carpentry on one bookcase, found by name. */
export const onBookcase = (id: string, f: (room: Furnished, c: Bookcase) => Built): Act =>
  onRoom((room) => {
    const c = bookcaseOf(room, id);
    return c ? f(room, c) : null;
  });

/** Where a row is: its bookcase and its own name (kept when rows are added or taken out around it). */
export interface RowRef {
  bookcase: string;
  row: string;
}

/** Carpentry on one row: `f` gets where the row is now, counted from the top. */
export const onRow = ({ bookcase, row }: RowRef, f: (room: Furnished, at: { c: Bookcase; j: number }) => Built): Act =>
  onRoom((room) => {
    const c = bookcaseOf(room, bookcase);
    const j = c ? shapeOf(c).rows.findIndex((q) => q.id === row) : -1;
    return c && j >= 0 ? f(room, { c, j }) : null;
  });

/** Where a divider is: its bookcase and its own name. */
export interface DividerRef {
  bookcase: string;
  divider: string;
}

/** Carpentry on one divider that stands (its rows are there). */
export const onDivider = ({ bookcase, divider }: DividerRef, f: (room: Furnished, d: Divider) => Built): Act =>
  onRoom((room) => {
    const c = bookcaseOf(room, bookcase);
    const d = c?.dividers?.find((q) => q.id === divider);
    return c && d && shapeOf(c).dividers.some((q) => q.id === divider) ? f(room, d) : null;
  });

/** Carpentry on one wall shelf or plinth. */
export const onShelf = (id: string, f: (room: Furnished, b: WallShelf) => Built): Act =>
  onRoom((room) => {
    const b = room.wall.shelves.find((q) => q.id === id);
    return b ? f(room, b) : null;
  });

/**
 * An action that asks first when it would put things in the box (spec W8). Without `agreed` it asks (or does it at
 * once when there is nothing to ask). With `agreed`, the question the owner said yes to, it is done only if that is
 * still the question now; otherwise the new question is asked, and nothing changes yet.
 */
export function confirmed(make: (yes: boolean) => Built, agreed?: string): Built {
  const first = make(false);
  return first.ask && first.ask.question === agreed ? make(true) : first;
}
