// The owner's carpentry on screen, for bookcases, wall shelves and gaps (package P7a, spec W2, W5 to W8 and W10): each
// one an action for the state layer (room/session.ts), so it is worked out on what is stored, saved, and undone like a
// step. The rules are P4b's (along.ts, shelves.ts, gaps.ts, rows.ts, look.ts); rows and dividers are in joinery.ts.
import { compact, newBookcase, stepBookcase, takeAway } from './along';
import { rowBoardId } from './bookcase';
import { kept, refused, withBookcase } from './carpentry';
import type { Act } from './editing';
import { closeGaps, openGap } from './gaps';
import { changeLook, type BookcaseLook } from './look';
import { confirmed, doneOf, onBookcase, onRoom, onRow, onShelf, type RowRef } from './onWood';
import { bookcaseHeight, bookcaseWidth } from './rows';
import { moveShelf, newPlinth, newShelf, putAwayShelf, shelfHeight, shelfLength, shelfThickness } from './shelves';

/** The longest name a bookcase's plate holds (the prototype's). */
export const NAME_MAX = 22;

/** How the names of new parts start (decision 146); this device's mark and a number follow. */
export const NAME_STARTS = { bookcase: 'case-', shelf: 'shelf-', plinth: 'plinth-', row: 'row-', divider: 'div-' } as const;

/** The bookcase's name, as written on its plate: at most 22 letters, never empty. */
export const renameBookcase = ({ id, name }: { id: string; name: string }): Act =>
  onBookcase(id, (room, c) => {
    const now = name.trim().slice(0, NAME_MAX).trim();
    if (!now) return refused(room, 'A bookcase needs a name.');
    if (now === c.name) return refused(room, '');
    return kept({ ...room, wall: withBookcase(room.wall, { ...c, name: now }) }, 'Renamed.');
  });

/** The bookcase's inside width, as far as it goes (room units). */
export const widenBookcase = ({ id, want }: { id: string; want: number }): Act => onBookcase(id, (room) => bookcaseWidth(room, { id, want }));

/** The whole bookcase's height, as far as what stands on it allows (room units). */
export const heightenBookcase = ({ id, want }: { id: string; want: number }): Act => onBookcase(id, (room) => bookcaseHeight(room, { id, want }));

/** What the bookcase is made of: wood, glass, stone, or a coffin when everything still fits. */
export const lookOfBookcase = ({ id, look }: { id: string; look: BookcaseLook }): Act => onBookcase(id, (room) => changeLook(room, { id, look }));

/** One step along the wall (dx units, below zero to the left); `held` (a key or button held down) never goes past. */
export const stepTheBookcase = ({ id, dx, held }: { id: string; dx: number; held: boolean }): Act =>
  onBookcase(id, (room) => stepBookcase(room, { id, dx, run: held }));

/** The bookcase taken away; with things on it, only once the owner said yes to `agreed` (spec W8). One has to stay. */
export const takeAwayBookcase = ({ id, agreed }: { id: string; agreed?: string }): Act =>
  onBookcase(id, (room) => confirmed((yes) => takeAway(room, { id, yes }), agreed));

/** Compact: every empty strip of wall made narrow; the order stays. */
export const compactWall = (): Act => onRoom((room) => compact(room));

/** A new bookcase with four empty rows at the end of the wall, named with this device's mark. */
export const addBookcase = (): Act => (home, newName) => {
  const id = newName(NAME_STARTS.bookcase);
  return doneOf(home, newBookcase(home.here, { id }), id);
};

/** A new wall shelf where the wall is free, near `middle` (the middle of what the owner sees, room units). */
export const addWallShelf = ({ middle }: { middle: number }): Act => (home, newName) => {
  const id = newName(NAME_STARTS.shelf);
  return doneOf(home, newShelf(home.here, { id, middle }), id);
};

/** A new plinth near `middle`; with no free floor, at the end of the wall. */
export const addPlinth = ({ middle }: { middle: number }): Act => (home, newName) => {
  const id = newName(NAME_STARTS.plinth);
  return doneOf(home, newPlinth(home.here, { id, middle }), id);
};

/** The wall shelf or plinth moved by dx, dy (room units); where it would cover something, it stays. */
export const moveWallShelf = ({ id, dx, dy }: { id: string; dx: number; dy: number }): Act =>
  onShelf(id, (room, b) => moveShelf(room, { id, x: b.x + dx, y: b.y + dy }));

/** How long the wall shelf is, never shorter than what stands on it. */
export const lengthenWallShelf = ({ id, want }: { id: string; want: number }): Act => onShelf(id, (room) => shelfLength(room, { id, want }));

/** How thick the wall shelf's board is. */
export const thickenWallShelf = ({ id, want }: { id: string; want: number }): Act => onShelf(id, (room) => shelfThickness(room, { id, want }));

/** How high the wall shelf or plinth stands above the floor. */
export const raiseWallShelf = ({ id, want }: { id: string; want: number }): Act => onShelf(id, (room) => shelfHeight(room, { id, want }));

/** An empty wall shelf or plinth put away. */
export const putAwayWallShelf = ({ id }: { id: string }): Act => onShelf(id, (room) => putAwayShelf(room, { id }));

/** A gap a finger wide after a thing on a shelf (spec W6). */
export const gapAfter = ({ id }: { id: string }): Act => onRoom((room) => (room.state.spots[id] ? openGap(room, { id }) : null));

/** Everything on a row slid together, in the same order. */
export const closeRowGaps = (ref: RowRef): Act => onRow(ref, (room) => closeGaps(room, { board: rowBoardId(ref.bookcase, ref.row) }));
