// How a book looks and stands, as the owner's actions on screen (package P8, spec K2 to K9): thickness, height, colours,
// words, number, a photo of its spine, standing, leaning, moving to another shelf, and Roman numerals for a whole
// series. Each goes through the state layer (room/session.ts), so it is saved and undone like a step. The rules are
// P4b's (size.ts, actions.ts), unchanged; a book that is gone by then is refused.
import { lean, pose, toBoard, type Outcome, type RoomState } from './actions';
import type { Act } from './editing';
import { onThing } from './moving';
import { GONE } from './onWood';
import { sameValue, seriesLookId, type RoomPart } from './parts';
import { plain, resize } from './size';
import { rootOf } from './support';
import type { Look, Pose, Thing } from './things';

/** The longest words written on a spine, and the longest number, in letters (the prototype's). */
export const WORDS_MAX = 34;
export const NUMBER_MAX = 5;

/** What can be chosen for a book besides its sizes. An empty value takes the choice away. */
export interface Paint {
  colour?: string;
  ink?: string;
  title?: string;
  number?: string;
  /** The hash of the owner's photo of the real spine. */
  photo?: string;
}

/** At most `letters` letters, never half an emoji. */
const cut = (text: string, letters: number) => [...text.trim()].slice(0, letters).join('').trim();

/** The words to save for what was typed: none when it is empty or the item's own name, so it follows the item again. */
export function wordsFor(typed: string, name: string): string {
  const text = cut(typed, WORDS_MAX);
  return text === name.trim() ? '' : text;
}

/** The number to save for what was typed: none when it is empty or the item's own volume. */
export function numberFor(typed: string, volume: number | undefined): string {
  const text = cut(typed, NUMBER_MAX);
  return text === String(volume ?? '') ? '' : text;
}

/** The looks with this thing's one replaced; a look with nothing in it is left out. */
function withLook(looks: RoomState['looks'], id: string, look: Look): Record<string, Look> {
  const all = { ...looks };
  if (Object.keys(look).length) all[id] = look;
  else delete all[id];
  return all;
}

const unchanged = (state: RoomState): Outcome => ({ state, say: '', changed: false });

function painted(state: RoomState, id: string, change: Paint): Outcome {
  const was: Look = state.looks?.[id] ?? {};
  const now: Look = { ...was };
  for (const [name, value] of Object.entries(change)) {
    if (value) now[name] = value;
    else delete now[name];
  }
  if (sameValue(was, now)) return unchanged(state);
  const say = !('photo' in change) ? 'Changed.' : change.photo ? 'That is its real spine now.' : 'Back to the drawn spine.';
  return { state: { ...state, looks: withLook(state.looks, id, now), push: '' }, say, changed: true };
}

/** Colours, words, number or spine photo of one book. */
export const paintBook = ({ id, change }: { id: string; change: Paint }): Act => onThing(id, (_L, s) => painted(s, id, change));

/** A book's thickness (`w`) or height (`h`), as far as it fits. `base` is the book at its first size. */
export const resizeBook = ({ id, key, want, base }: { id: string; key: 'w' | 'h'; want: number; base: Thing }): Act =>
  onThing(id, (L, s) => resize(L, s, { id, key, want, base }));

/** Upright, cover out or lying flat. A book laid flat does not lean. */
export const poseBook = ({ id, pose: to }: { id: string; pose: Pose }): Act =>
  onThing(id, (L, s) => {
    const spot = s.spots[id]!; // onThing has checked it stands
    if (spot.pose === to) return unchanged(s);
    return pose(L, s, { id, change: { pose: to, angle: to === 'flat' ? 0 : spot.angle } });
  });

/** Leans it as far as `angle` degrees (below zero to the left), or as far as it can go. */
export const leanBook = ({ id, angle }: { id: string; angle: number }): Act => onThing(id, (L, s) => lean(L, s, { id, angle }));

/** Upside down, or the right way up again. */
export const flipBook = ({ id }: { id: string }): Act => onThing(id, (L, s) => pose(L, s, { id, change: { flipped: !s.spots[id]!.flipped } }));

/** Back to how it came: the first size, colours, words and spine. With nothing chosen, nothing happens. */
export const plainBook = ({ id, base }: { id: string; base: Thing }): Act =>
  onThing(id, (L, s) => (s.looks?.[id] ? plain(L, s, { id, base }) : unchanged(s)));

/** Moves it (with what lies on it) to a shelf, after what stands there. */
export const moveToBoard = ({ id, board }: { id: string; board: string }): Act =>
  onThing(id, (L, s) => {
    if (!L.board(board)) return { state: s, say: GONE, changed: false };
    const [here] = rootOf(L, s.spots, s.spots[id]!.on);
    return here === board ? unchanged(s) : toBoard(L, s, { ids: [id], board });
  });

/**
 * The parts with the series' numbering set. It is ticked under the series' own name; unticked under every name it goes
 * by, as another device may know the series by another of them.
 */
function numbered(parts: readonly RoomPart[], { series, names, on }: { series: string; names: readonly string[]; on: boolean }): RoomPart[] {
  const ids = new Set(names.map(seriesLookId));
  const roman = parts.filter((p) => p.kind === 'series' && ids.has(p.id) && p.roman === true);
  if (on === roman.length > 0) return [...parts];
  if (!on) return parts.map((p) => (roman.includes(p) ? { ...p, roman: false } : p));
  const id = seriesLookId(series);
  const was = parts.find((p) => p.id === id);
  return [...parts.filter((p) => p.id !== id), { ...was, id, kind: 'series', roman: true }];
}

/**
 * Roman numerals on all of a series, or plain numbers again. `series` is its name, `names` every name its volumes go
 * by. Saved as the series' own part; no item is touched.
 */
export const romanNumerals = (to: { series: string; names: readonly string[]; on: boolean }): Act => (home, _newName, stored) => {
  if (sameValue(numbered(stored, to), stored)) return { home, say: '', changed: false };
  return { home, say: `${to.series} has ${to.on ? 'Roman numerals now' : 'plain numbers again'}.`, changed: true, also: (parts) => numbered(parts, to) };
};
