// The rooms as they are saved (package P4a, ADR 0009). The Library and the Crypt are made of parts: a bookcase, a wall
// shelf, a decoration, a poster or sticker, the place a thing stands, how a thing looks there, the order of the
// unpacking box, a series' numbering, and the settings of each room. Every part is saved and synced the way items are:
// one change per detail, and the latest change of a detail wins (ADR 0006). This file has no rules about what may
// stand where; those are P4b's. It only says what a part is, and which edits turn one set of parts into another.

/**
 * The kinds of part. Each is its own `entity` in the change log (ADR 0008), so an older app keeps their changes and
 * passes them on without ever showing them, and a later kind (a newer app's) is kept the same way by this one.
 */
export const ROOM_KINDS = ['room', 'bookcase', 'wallShelf', 'place', 'look', 'decoration', 'hanging', 'box', 'series', 'wheel', 'picture'] as const;
export type RoomKind = (typeof ROOM_KINDS)[number];

export const isRoomKind = (kind: unknown): kind is RoomKind => (ROOM_KINDS as readonly unknown[]).includes(kind);

/**
 * One part: its id, its kind and its details. The details are plain JSON values; a detail that is a list or an
 * object (a bookcase's rows, a place) is one value, so a move is one change and two devices never mix halves of
 * two moves. The details each kind has are described below; P4b gives them their rules.
 */
export type RoomPart = { id: string; kind: RoomKind } & Record<string, unknown>;

/** Which room. The Choir (CDs) and the Summoning come later and are not saved here. */
export type RoomName = 'lib' | 'crypt';

/** One row of a bookcase, from the top: its own height and the thickness of the board under it. */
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

/** A divider standing in a bookcase, through row `from` down to row `to` (the same row for one row). */
export interface Divider {
  id: string;
  x: number;
  thickness: number;
  from: string;
  to: string;
  /** How high it is in its top row, when it does not reach the row above. */
  height?: number;
}

/** Where a thing stands: on a board (`<bookcase>:<row>`, a wall shelf, `floor`) or on another thing, by its id. */
export interface Placement {
  room: RoomName;
  on: string;
  x: number;
  /** `stand`, `face` (cover to the front), `flat` (lying down). */
  pose: 'stand' | 'face' | 'flat';
  /** Leaning, in degrees: below zero to the left. */
  angle?: number;
  /** Upside down or the back turned to the front. */
  flipped?: boolean;
  /** Which photo of a figure shows its pose. */
  view?: number;
}

/*
 * The details of each kind (all but id and kind are optional for an older or newer part):
 *  room        (id room:lib, room:crypt): wall colour, how far the built-in window or tomb is moved.
 *  bookcase    room, x, name, width, rows: ShelfRow[], dividers: Divider[], shape (plain, coffin).
 *  wallShelf   room, x, y, width, thickness, name, plinth (a stand on the floor rather than a shelf).
 *  place       (id place:<thing>) at: Placement. The thing is an item of the collection or a decoration.
 *  look        (id look:<thing>) a book's width, height, colour, text colour, title; a figure's size; own photo.
 *  decoration  shape (candle, skull, raven…), lit.
 *  hanging     room, shape (him, web, sbat… see hangings.ts), at {x, y}, size, flipped, tilt, w and h (an own picture's
 *              shape), picture (a photo hash, for own pictures), holds {edge, along} (a web), on {id, side, u, v, wall}
 *              (what a sticker lies on).
 *  box         (id box) order: the thing ids in the unpacking box, in the owner's order.
 *  series      (id series:<name>) roman: numbers in Roman numerals; colour and ink: of all its volumes (spec K11).
 *  wheel       (id wheel) order: the CDs on the Choir's wheel, in the owner's order (package P11a).
 *  picture     one of Your pictures: picture (a photo hash), ratio (width over height), use (poster or sticker), added.
 */

/** Detail names a part may never have: an item's two required details (ADR 0008), and the names the log uses itself. */
const RESERVED = new Set(['type', 'names', 'kind', 'id', '_deleted']);

/** Where a thing stands. A part of its own, with its own id, so moving a book never edits the book. */
export const placeId = (thing: string) => `place:${thing}`;
/** How a thing looks in the room (a book's width and colours, a figure's size). */
export const lookId = (thing: string) => `look:${thing}`;
/** The thing a place or look belongs to. */
export const thingOf = (partId: string) => partId.slice(partId.indexOf(':') + 1);
/** Fixed ids, so two devices that start the same room make the same part instead of two. */
export const roomSettingsId = (room: RoomName) => `room:${room}`;
export const BOX_ID = 'box';

/** The id of the Choir's wheel: one part, as the box is one. */
export const WHEEL_ID = 'wheel';
export const seriesLookId = (series: string) => `series:${series.trim().toLowerCase().replace(/\s+/g, ' ')}`;

/** What one part needs saved: details set to a new value, null for a detail taken away, `_deleted` for a part gone or back. */
export interface RoomEdit {
  kind: RoomKind;
  id: string;
  details: Record<string, unknown>;
}

const DELETED = '_deleted';

/** True when two JSON values are the same, whatever the order of their keys. */
export function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keysA = Object.keys(a).filter((k) => (a as Record<string, unknown>)[k] !== undefined);
  const keysB = Object.keys(b).filter((k) => (b as Record<string, unknown>)[k] !== undefined);
  if (keysA.length !== keysB.length) return false;
  return keysA.every((k) => sameValue((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

/** A part's details, without its id and kind. Throws on a detail name the change log could mistake. */
function detailsOf(part: RoomPart): Record<string, unknown> {
  const details: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(part)) {
    if (name === 'id' || name === 'kind' || value === undefined) continue;
    if (RESERVED.has(name)) throw new Error(`A room part cannot have a detail named "${name}"`);
    details[name] = value;
  }
  return details;
}

/**
 * The details to record: for a part taken away the delete marker and every detail cleared, so putting it back later
 * brings no old detail with it; for a new part the marker set back to "not deleted"; otherwise only what changed.
 */
function changedDetails(was: Record<string, unknown> | undefined, now: Record<string, unknown> | undefined): Record<string, unknown> {
  if (!now) return { [DELETED]: true, ...Object.fromEntries(Object.keys(was ?? {}).map((k) => [k, null])) };
  const details: Record<string, unknown> = was ? {} : { [DELETED]: false };
  for (const [name, value] of Object.entries(now)) if (!sameValue(was?.[name], value)) details[name] = value;
  for (const name of Object.keys(was ?? {})) if (!(name in now)) details[name] = null;
  return details;
}

/** What changed in one part, or null when nothing did. */
function editOf(before: RoomPart | undefined, after: RoomPart | undefined): RoomEdit | null {
  const part = (after ?? before)!; // one of the two is there
  if (!isRoomKind(part.kind)) throw new Error(`"${String(part.kind)}" is not a kind of room part`);
  const details = changedDetails(before && detailsOf(before), after && detailsOf(after));
  return Object.keys(details).length ? { kind: part.kind, id: part.id, details } : null;
}

/** The edits that turn the rooms `before` into the rooms `after`: one per changed part, holding only what changed. */
export function roomEdits(before: readonly RoomPart[], after: readonly RoomPart[]): RoomEdit[] {
  const was = new Map(before.map((p) => [p.id, p]));
  const now = new Map(after.map((p) => [p.id, p]));
  const edits: RoomEdit[] = [];
  for (const id of new Set([...was.keys(), ...now.keys()])) {
    const edit = editOf(was.get(id), now.get(id));
    if (edit) edits.push(edit);
  }
  return edits;
}

/** The rooms after the edits: the same result the change log rebuilds (sync/merge.ts), worked out without it. */
export function applyEdits(parts: readonly RoomPart[], edits: readonly RoomEdit[]): RoomPart[] {
  const byId = new Map(parts.map((p) => [p.id, { ...p }]));
  for (const { kind, id, details } of edits) {
    if (details[DELETED] === true) {
      byId.delete(id);
      continue;
    }
    const part: RoomPart = byId.get(id) ?? { id, kind };
    for (const [name, value] of Object.entries(details)) {
      if (name === DELETED) continue;
      if (value === null) delete part[name];
      else part[name] = value;
    }
    byId.set(id, part);
  }
  return [...byId.values()];
}

/** The details that hold a picture of the owner's own (a sticker, a poster, a photo of a spine), by its hash. */
const PICTURE_DETAILS = ['picture', 'photo', 'cover', 'disc', 'back'];

/** The own pictures the rooms use: kept in backups, and copied between devices that show the rooms. */
export const picturesOf = (parts: readonly RoomPart[]): string[] =>
  parts.flatMap((part) => [...PICTURE_DETAILS.map((name) => part[name]), ...furtherDiscs(part)].filter((v): v is string => typeof v === 'string' && v !== ''));

/** The photos of a CD's second disc and on: one list, '' for a disc without one (decision 193). */
const furtherDiscs = (part: RoomPart): readonly unknown[] => (Array.isArray(part.discs) ? part.discs : []);
