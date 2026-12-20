// What the Carpentry panel offers for the wood the owner chose (package P7a, spec W1 to W5): a plain description of
// its controls (a slider, a button, a choice), each with the action it makes, worked out from the wall as shown. No
// React: the panel on screen (ui/WoodPanel.tsx) only draws this, so package P7b can restyle it without touching the
// logic. The bookcase, row and divider panels, and `panelFor`, are in bookcasePanel.ts.
import { shapeOf, type Bookcase } from './bookcase';
import { addBookcase, addPlinth, addWallShelf, compactWall, lengthenWallShelf, moveWallShelf, putAwayWallShelf, raiseWallShelf, thickenWallShelf } from './carpenter';
import type { Wish } from './carpentry';
import type { Act } from './editing';
import type { BookcaseLook } from './look';
import { FLOOR, type Wall, type WallShelf } from './wall';

/** The wood chosen: the whole wall (nothing in particular), a bookcase, one of its rows or dividers, or a wall shelf. */
export type WoodRef =
  | { kind: 'wall' }
  | { kind: 'bookcase'; id: string }
  | { kind: 'row'; bookcase: string; row: string }
  | { kind: 'divider'; bookcase: string; divider: string }
  | { kind: 'shelf'; id: string };

/** The picture on a button (spec W13): a bookcase drawn as the room draws it, a wall shelf or a plinth. */
export type Picture = { kind: 'bookcase'; bookcase: Bookcase } | { kind: 'shelf' } | { kind: 'plinth' };

/** How a button stands out: a thin dashed line that adds a row, or the strong red one for a wish. */
export type ButtonLook = 'add' | 'wish';

/** One control. An `act` is made when it is used; one that asks first is made again with the question agreed to. */
export type Control =
  | { kind: 'text'; key: string; label: string; value: string; max: number; act: (value: string) => Act }
  | { kind: 'range'; key: string; label: string; value: number; min: number; max: number; step?: number; words: (value: number) => string; act: (value: number) => Act }
  | { kind: 'button'; key: string; label: string; aria?: string; picture?: Picture; look?: ButtonLook; wide?: boolean; act: (agreed?: string) => Act }
  | { kind: 'held'; key: string; label: string; act: (held: boolean) => Act }
  | { kind: 'choose'; key: string; label: string; note?: string; picture?: Picture; to: WoodRef }
  | { kind: 'pick'; key: string; label: string; value: string; options: ReadonlyArray<{ value: string; label: string }>; act: (value: string) => Act }
  | { kind: 'pressed'; key: string; label: string; three?: boolean; options: ReadonlyArray<{ label: string; pressed: boolean; picture?: Picture; act: () => Act }> }
  | { kind: 'note'; key: string; text: string }
  // The book panel's own (package P8, bookPanel.ts).
  | { kind: 'check'; key: string; label: string; checked: boolean; act: (checked: boolean) => Act }
  | { kind: 'colours'; key: string; colour: string; ink: string; act: (change: { colour?: string; ink?: string }) => Act }
  | { kind: 'move'; key: string; label: string; button: string; options: ReadonlyArray<{ value: string; label: string }>; act: (value: string) => Act }
  | { kind: 'file'; key: string; label: string; spine: { w: number; h: number }; act: (photo: string) => Act };

/** A part of the panel, with its heading when it has one. */
export interface Group {
  key: string;
  heading?: string;
  /** How its controls stand: picture tiles side by side, buttons two by two, rows with their Take out beside, or a wide field beside a narrow one. */
  layout?: 'tiles' | 'pair' | 'rows' | 'words';
  controls: Control[];
}

export interface Panel {
  /** The wood as chosen, or what it fell back to when that is gone. */
  ref: WoodRef;
  title: string;
  /** Lines under the title: where it is, or a tip. */
  lines: string[];
  groups: Group[];
}

/** What the panel needs besides the wall: things per board, the middle of what the owner sees, a divider wished for. */
export interface PanelKit {
  /** How many things stand (at any height) on a board, by its id. */
  thingsOn: (board: string) => number;
  /** The middle of the stretch of wall on screen, in room units, when a control is used. */
  middle: () => number;
  wish: Wish | null;
}

/** A measure in centimetres, as the prototype shows it (7 room units to the centimetre). */
export const cm = (v: number) => `${+(v / 7).toFixed(1)} cm`;

/** How far a wall shelf moves with one press of its buttons, and with an arrow key (Shift: 1). */
export const SHELF_STEP = 6;

const sample = (look: BookcaseLook): Bookcase => ({
  id: `picture-${look}`,
  x: 0,
  name: '',
  width: 520,
  ...(look === 'wood' ? {} : { shape: look }),
  rows: [1, 2, 3].map((n) => ({ id: `s${n}`, height: 205, thickness: 18 })),
});

/** The approved prototype's small bookcase of each kind, only for the pictures on the buttons. */
export const SAMPLE_BOOKCASES: Readonly<Record<BookcaseLook, Bookcase>> = { wood: sample('wood'), glass: sample('glass'), stone: sample('stone'), coffin: sample('coffin') };

const shelfPicture = (b: WallShelf): Picture => ({ kind: b.plinth ? 'plinth' : 'shelf' });

const bookcaseOf = (wall: Wall, id: string) => wall.bookcases.find((c) => c.id === id);

/** The wood as it is now: what was chosen, or what it stood in when that is gone (undone, or taken away elsewhere). */
export function resolved(wall: Wall, ref: WoodRef): WoodRef {
  if (ref.kind === 'wall') return ref;
  if (ref.kind === 'shelf') return wall.shelves.some((b) => b.id === ref.id) ? ref : { kind: 'wall' };
  const c = bookcaseOf(wall, ref.kind === 'bookcase' ? ref.id : ref.bookcase);
  if (!c) return { kind: 'wall' };
  const g = shapeOf(c);
  if (ref.kind === 'row' && !g.rows.some((q) => q.id === ref.row)) return { kind: 'bookcase', id: c.id };
  if (ref.kind === 'divider' && !g.dividers.some((q) => q.id === ref.divider)) return { kind: 'bookcase', id: c.id };
  return ref;
}

/** The part an action just made, as wood to choose: a bookcase, a wall shelf, or a row or divider of `within`. */
export function refOf(wall: Wall, { made, within }: { made: string; within?: string }): WoodRef | null {
  if (bookcaseOf(wall, made)) return { kind: 'bookcase', id: made };
  if (wall.shelves.some((b) => b.id === made)) return { kind: 'shelf', id: made };
  const c = within ? bookcaseOf(wall, within) : undefined;
  if (!c) return null;
  if (shapeOf(c).rows.some((q) => q.id === made)) return { kind: 'row', bookcase: c.id, row: made };
  return c.dividers?.some((d) => d.id === made) ? { kind: 'divider', bookcase: c.id, divider: made } : null;
}

/** The three pieces of furniture to add, each with its picture (the prototype's "Furniture"). */
function furniture(kit: PanelKit): Control[] {
  return [
    { kind: 'button', key: 'case', label: 'Bookcase', aria: 'Add a bookcase', picture: { kind: 'bookcase', bookcase: SAMPLE_BOOKCASES.wood }, act: () => addBookcase() },
    { kind: 'button', key: 'shelf', label: 'Wall shelf', aria: 'Add a wall shelf', picture: { kind: 'shelf' }, act: () => addWallShelf({ middle: kit.middle() }) },
    { kind: 'button', key: 'plinth', label: 'Plinth', aria: 'Add a plinth', picture: { kind: 'plinth' }, act: () => addPlinth({ middle: kit.middle() }) },
  ];
}

/** Nothing in particular chosen: new wood, the bookcases and wall shelves to choose, and Compact (the prototype's Decorate). */
export function wallPanel(wall: Wall, kit: PanelKit): Panel {
  const cases = wall.bookcases.map((c): Control => ({ kind: 'choose', key: c.id, label: c.name, picture: { kind: 'bookcase', bookcase: c }, to: { kind: 'bookcase', id: c.id } }));
  const shelves = wall.shelves.map((b): Control => ({ kind: 'choose', key: b.id, label: b.name, picture: shelfPicture(b), to: { kind: 'shelf', id: b.id } }));
  return {
    ref: { kind: 'wall' },
    title: 'Carpentry',
    lines: ['Choose a bookcase or a wall shelf to change it, or add one.'],
    groups: [
      { key: 'add', heading: 'Furniture', layout: 'tiles', controls: furniture(kit) },
      { key: 'cases', heading: 'Change a bookcase', layout: 'tiles', controls: cases },
      ...(shelves.length ? [{ key: 'shelves', heading: 'Wall shelves', layout: 'tiles' as const, controls: shelves }] : []),
      { key: 'compact', controls: [{ kind: 'button', key: 'compact', label: 'Compact: close the gaps on the wall', act: () => compactWall() }] },
    ],
  };
}

/** A wall shelf or plinth: its size, moving it, putting it away (the prototype's `sized2`). */
export function shelfPanel(b: WallShelf): Panel {
  const { id } = b;
  const thick = b.thickness ?? 22;
  const size: Control[] = [
    { kind: 'range', key: 'width', label: 'Width', value: Math.round(b.w), min: 70, max: 900, words: cm, act: (want) => lengthenWallShelf({ id, want }) },
    b.plinth
      ? { kind: 'range', key: 'height', label: 'Height', value: Math.round(FLOOR - b.y), min: 60, max: 420, words: cm, act: (want) => raiseWallShelf({ id, want }) }
      : { kind: 'range', key: 'thickness', label: 'Thickness', value: thick, min: 8, max: 42, words: cm, act: (want) => thickenWallShelf({ id, want }) },
  ];
  const step = (key: string, label: string, [dx, dy]: readonly [number, number]): Control => ({ kind: 'held', key, label, act: () => moveWallShelf({ id, dx, dy }) });
  const moves = [step('left', 'Left', [-SHELF_STEP, 0]), step('right', 'Right', [SHELF_STEP, 0])];
  if (!b.plinth) moves.push(step('up', 'Up', [0, -SHELF_STEP]), step('down', 'Down', [0, SHELF_STEP]));
  return {
    ref: { kind: 'shelf', id },
    title: b.plinth ? 'Plinth' : 'Wall shelf',
    lines: [b.plinth ? 'A stone column for one big piece. What stands on it comes along.' : 'What stands on it comes along when it moves.'],
    groups: [
      { key: 'size', controls: size },
      { key: 'move', heading: 'Move it', layout: 'pair', controls: moves },
      { key: 'away', controls: [{ kind: 'button', key: 'away', label: 'Put it away', act: () => putAwayWallShelf({ id }) }] },
    ],
  };
}
