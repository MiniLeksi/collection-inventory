// Tests only (package P4c): both rooms as one plain value that can be compared, saved as text, and read back. The
// order of lists the owner never sees is left out (bookcases and shelves go by where they stand, things by id), so
// two homes that look the same and keep the same things are equal (decision 127).
import type { Home } from '../home';
import type { Furnished } from '../carpentry';

const byKey = <T>(o: Readonly<Record<string, T>> | undefined): Record<string, T> =>
  Object.fromEntries(Object.entries(o ?? {}).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
const along = <T extends { id: string; x: number }>(l: readonly T[]): T[] => [...l].sort((a, b) => a.x - b.x || (a.id < b.id ? -1 : 1));

/** One room, as a plain value: its wall, where things stand, what hangs, the box and the looks. Never the passing `push`. */
export function roomPicture(room: Furnished) {
  const { wall, state, hangings } = room;
  return {
    room: wall.room,
    built: wall.built,
    bookcases: along(wall.bookcases),
    shelves: along(wall.shelves),
    spots: byKey(state.spots),
    box: [...state.box],
    looks: byKey(state.looks),
    hangings: [...hangings].sort((a, b) => (a.id < b.id ? -1 : 1)),
  };
}

/** Both rooms, the one the owner is in first. */
export function pictureOf(home: Home) {
  return { here: roomPicture(home.here), there: roomPicture(home.there) };
}

/** Each object with its keys in order, so the same values always give the same text. */
const ordered = (_: string, v: unknown) =>
  v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, (v as Record<string, unknown>)[k]])) : v;

/** The picture as text, so later changes to the home can never change it. The order of keys inside a value is left out. */
export const snapshotOf = (home: Home) => JSON.stringify(pictureOf(home), ordered);
