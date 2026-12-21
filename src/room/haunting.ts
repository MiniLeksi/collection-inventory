// The haunting (package P13b part 2, spec HA1 to HA8): bats, someone at the window or in the tomb, dust or fog, and
// sounds, each with its own switch. The switches are kept on this device only. A computer set to ask for less movement
// gets nothing that moves, whatever the switches say.
import type { RoomName } from './wall';

export interface Haunting {
  bats: boolean;
  guest: boolean;
  smoke: boolean;
  dust: boolean;
  sound: boolean;
}

export type HauntPart = keyof Haunting;

export const ALL_ON: Haunting = { bats: true, guest: true, smoke: true, dust: true, sound: true };
export const PARTS = Object.keys(ALL_ON) as HauntPart[];

/** The two that have their own name in each room. */
export const PART_NAMES: Record<RoomName, Record<HauntPart, string>> = {
  lib: { bats: 'Bats', guest: 'Someone at the window', smoke: 'Smoke', dust: 'Dust in the air', sound: 'Sounds' },
  crypt: { bats: 'Bats', guest: 'Something in the tomb', smoke: 'Smoke', dust: 'Fog on the floor', sound: 'Sounds' },
};

export const NOISES = {
  lib: ['wind', 'creak', 'owl', 'bell', 'whisper'],
  crypt: ['drip', 'drip', 'scrape', 'hum', 'bell', 'whisper'],
} as const;

const KEY = 'room-haunting';

/** What this device chose; anything missing or unreadable is on. */
export function loadHaunting(store: Pick<Storage, 'getItem'>): Haunting {
  let saved: unknown;
  try {
    saved = JSON.parse(store.getItem(KEY) ?? '{}');
  } catch {
    return { ...ALL_ON };
  }
  const given = (typeof saved === 'object' && saved) || {};
  return Object.fromEntries(PARTS.map((k) => [k, (given as Partial<Haunting>)[k] !== false])) as unknown as Haunting;
}

export function saveHaunting(store: Pick<Storage, 'setItem'>, now: Haunting): void {
  try {
    store.setItem(KEY, JSON.stringify(now));
  } catch {
    // A full or closed storage keeps the choice for this visit only.
  }
}

/** Something that can happen by itself. */
export type Turn = 'bats' | 'guest' | 'noise';

/** What may happen next: one thing at a time; bats and the visitor count twice as much as a noise. */
export function turnsFor(on: Haunting, { inView, soundReady, still }: { inView: boolean; soundReady: boolean; still: boolean }): Turn[] {
  const moving: Turn[] = still ? [] : [...(on.bats ? (['bats', 'bats'] as const) : []), ...(on.guest && inView ? (['guest', 'guest'] as const) : [])];
  return on.sound && soundReady ? [...moving, 'noise'] : moving;
}
