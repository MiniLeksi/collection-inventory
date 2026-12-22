// How close the owner stands to the rooms' walls (spec Z1 to Z6, decision 194): one number for the four rooms, kept on
// this device, apart from the app's own zoom (F8), which makes the words and buttons bigger. At 1 the whole height of
// the wall fits the window. Read where it is used, not handed down: a zoom then draws the stage again, not every book.
import { useSyncExternalStore } from 'react';

const KEY = 'shelf-room-zoom';

/** The steps of the buttons and keys: finer round the whole wall, wider when close. */
export const ROOM_ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3] as const;
export const ROOM_ZOOM_MIN = ROOM_ZOOMS[0];
export const ROOM_ZOOM_MAX = ROOM_ZOOMS[ROOM_ZOOMS.length - 1]!;

/** The next step closer (+1) or further (-1), also from between two steps; 0 is the whole wall. */
export function stepRoomZoom(zoom: number, direction: 1 | -1 | 0): number {
  if (direction === 0) return 1;
  if (direction === 1) return ROOM_ZOOMS.find((z) => z > zoom) ?? ROOM_ZOOM_MAX;
  return ROOM_ZOOMS.filter((z) => z < zoom).at(-1) ?? ROOM_ZOOM_MIN;
}

/** A notch of a mouse wheel is one big number and a pinch on a touchpad many small ones: a notch counts as at most this. */
const NOTCH = 20;

/** Closer or further by a turn of the wheel with Ctrl held, or a pinch (the browser tells of both in the same way). */
export function wheelRoomZoom(zoom: number, deltaY: number): number {
  if (!Number.isFinite(deltaY)) return zoom;
  const by = Math.exp(-Math.max(-NOTCH, Math.min(NOTCH, deltaY)) / 100);
  return Math.min(ROOM_ZOOM_MAX, Math.max(ROOM_ZOOM_MIN, Math.round(zoom * by * 1000) / 1000));
}

export interface ScreenPoint {
  x: number;
  y: number;
}

/** What to use when the browser keeps nothing (private browsing): the zoom holds until the app closes. */
let unsaved: number | null = null;
let aim: ScreenPoint | null = null;
const listeners = new Set<() => void>();

export function roomZoom(): number {
  if (unsaved !== null) return unsaved;
  try {
    const saved = localStorage.getItem(KEY);
    const zoom = saved === null ? 1 : Number(saved);
    return zoom >= ROOM_ZOOM_MIN && zoom <= ROOM_ZOOM_MAX ? zoom : 1;
  } catch {
    return 1;
  }
}

/** Zooms the rooms; `at` is the point of the screen to come closer to (the mouse), or nothing for the middle. */
export function zoomRooms(change: (zoom: number) => number, at: ScreenPoint | null = null): void {
  const next = change(roomZoom());
  aim = at;
  try {
    localStorage.setItem(KEY, String(next));
    unsaved = null;
  } catch {
    unsaved = next;
  }
  for (const tell of listeners) tell();
}

/** The point of the screen the last zoom was aimed at. */
export const zoomAim = (): ScreenPoint | null => aim;

function subscribe(tell: () => void): () => void {
  listeners.add(tell);
  return () => void listeners.delete(tell);
}

export const useRoomZoom = (): number => useSyncExternalStore(subscribe, roomZoom);
