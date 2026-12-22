// The owner's changes to the Choir (packages P11a and P11b, spec CH2 to CH16, the prototype's choir.js): a place on
// or back, to a place of the list, into the unpacking box and out of it, own photos of the case and disc, and "I don't
// have it". They are actions on the home like any other (room/editing.ts), so they are saved, synced and undone the
// same way; the wheel's order is written only by them, so a change in the Library or the Crypt never writes it.
import type { Item } from '../domain/item';
import type { Done } from './editing';
import { actedHere, type Home, type Wheel } from './home';
import { libraryHome } from './library';
import type { RoomPart } from './parts';
import { withWheel } from './wheel';

export { WHEEL_ID } from './parts';

export const NOT_ON_WHEEL = 'It is no longer on the wheel.';
export const ONLY_ONE = 'It is the only CD on the wheel.';
export const NOT_IN_BOX = 'It is not in the unpacking box.';
export const ONLY_CDS = 'Only a CD can go on the wheel.';

/** What of a CD can carry the owner's own photo. */
export type CdSide = 'cover' | 'disc' | 'back';

/** One CD on the wheel, as the Choir shows it. */
export interface ChoirCd {
  id: string;
  item: Item;
  /** The owner's own photos of the case, the disc and the back, by their hashes. */
  cover?: string;
  disc?: string;
  back?: string;
  /** Not the owner's (a kept place): shown faint. */
  missing: boolean;
}

export interface Choir {
  /** In the wheel's order. */
  wheel: readonly ChoirCd[];
}

/** The Choir: the CDs on the wheel, in order. Pure, and as cheap as opening the Library (the same answer is kept). */
export function choirOf(items: readonly Item[], parts: readonly RoomPart[]): Choir {
  const byId = new Map(items.map((i) => [i.id, i]));
  const { wheel, here } = libraryHome(items, parts).shown;
  const picture = (id: string, which: CdSide) => {
    const hash = here.state.looks?.[id]?.[which];
    return typeof hash === 'string' && hash ? { [which]: hash } : {};
  };
  return { wheel: (wheel?.order ?? []).map((id) => ({ id, item: byId.get(id)!, ...picture(id, 'cover'), ...picture(id, 'disc'), ...picture(id, 'back'), missing: wheel!.missing.has(id) })) };
}

const refused = (home: Home, say: string): Done => ({ home, say, changed: false });

/** The home with the wheel in a new order, written over the stored wheel when the action is saved. */
function turned(home: Home, { wheel, order, say, join }: { wheel: Wheel; order: readonly string[]; say: string; join?: string }): Done {
  return { home: { ...home, wheel: { ...wheel, order } }, say, changed: true, also: (parts) => withWheel(parts, order), was: (parts) => withWheel(parts, wheel.order), ...(join ? { join } : {}) };
}

const runOf = (id: string) => `wheel:${id}`;

/** One place on (d = 1) or back (d = -1); from the last place on goes to the first, and the other way round. */
export const turnOnWheel =
  ({ id, d }: { id: string; d: 1 | -1 }) =>
  (home: Home): Done => {
    const { wheel } = home;
    const i = wheel?.order.indexOf(id) ?? -1;
    if (!wheel || i < 0) return refused(home, NOT_ON_WHEEL);
    const N = wheel.order.length;
    if (N < 2) return refused(home, ONLY_ONE);
    const order = wheel.order.filter((k) => k !== id);
    order.splice((i + d + N) % N, 0, id);
    return turned(home, { wheel, order, say: `Moved one place ${d > 0 ? 'on' : 'back'}.`, join: runOf(id) });
  };

/** To the place `at` of the list (dragging a row, spec CH12); beyond the ends it is the first or the last. */
export const moveTo =
  ({ id, at }: { id: string; at: number }) =>
  (home: Home): Done => {
    const { wheel } = home;
    const i = wheel?.order.indexOf(id) ?? -1;
    if (!wheel || i < 0) return refused(home, NOT_ON_WHEEL);
    const order = wheel.order.filter((k) => k !== id);
    const to = Math.max(0, Math.min(order.length, at));
    if (to === i) return refused(home, '');
    order.splice(to, 0, id);
    return turned(home, { wheel, order, say: 'Moved.', join: runOf(id) });
  };

const SAID = { cover: ['That is its case now.', 'Back to the first cover.'], disc: ['That is its disc now.', 'Back to the first disc.'], back: ['That is its back now.', 'Back to the plain back.'] } as const;

/** The owner's own photo of the case (`cover`), the disc or the back, by its hash; an empty hash takes it off (spec CH14). */
export const photographCd =
  ({ id, which, hash }: { id: string; which: CdSide; hash: string }) =>
  (home: Home): Done => {
    if (!home.wheel?.order.includes(id)) return refused(home, NOT_ON_WHEEL);
    const state = home.here.state;
    const { [id]: was = {}, ...others } = state.looks ?? {};
    if ((was[which] ?? '') === hash) return refused(home, '');
    const { [which]: _old, ...rest } = was;
    const now = hash ? { ...rest, [which]: hash } : rest;
    const looks = Object.keys(now).length ? { ...others, [id]: now } : others;
    return { home: actedHere(home, { ...state, looks }), say: SAID[which][hash ? 0 : 1], changed: true };
  };

/** "I don't have it, only keep its place": wished in the collection, faint on the wheel (decision 176). */
export const loseIt =
  (id: string) =>
  (home: Home): Done => {
    const { wheel } = home;
    if (!wheel?.order.includes(id) || wheel.missing.has(id)) return refused(home, NOT_ON_WHEEL);
    const missing = new Set([...wheel.missing, id]);
    const done = turned(home, { wheel: { ...wheel, missing }, order: wheel.order, say: `${home.here.thing(id).name} keeps its place, marked as not yours.` });
    return { ...done, status: { id, to: 'Wishlist' } };
  };

/** A kept place filled again: the CD is the owner's. */
export const foundIt =
  (id: string) =>
  (home: Home): Done => {
    const { wheel } = home;
    if (!wheel?.missing.has(id)) return refused(home, NOT_ON_WHEEL);
    const missing = new Set([...wheel.missing].filter((k) => k !== id));
    const done = turned(home, { wheel: { ...wheel, missing }, order: wheel.order, say: `${home.here.thing(id).name} is yours again.` });
    return { ...done, status: { id, to: 'Owned' } };
  };

/** Takes a kept place off the wheel; the CD stays wished. */
export const giveUpPlace =
  (id: string) =>
  (home: Home): Done => {
    const { wheel } = home;
    if (!wheel?.missing.has(id)) return refused(home, NOT_ON_WHEEL);
    return turned(home, { wheel, order: wheel.order.filter((k) => k !== id), say: `Its place is free. ${home.here.thing(id).name} stays on your wish list.` });
  };

/** Off the wheel, to the end of the unpacking box (decision 89: the CD panel's one way out). */
export const offWheel =
  (id: string) =>
  (home: Home): Done => {
    const { wheel } = home;
    if (!wheel?.order.includes(id)) return refused(home, NOT_ON_WHEEL);
    const state = home.here.state;
    const boxed = actedHere(home, { ...state, box: [...state.box.filter((k) => k !== id), id] });
    return turned(boxed, { wheel, order: wheel.order.filter((k) => k !== id), say: `${home.here.thing(id).name} is in the unpacking box.` });
  };

/** From the unpacking box onto the wheel, after `after` when that is on the wheel, else in the first place (decision 88). */
export const onWheel =
  ({ id, after }: { id: string; after?: string }) =>
  (home: Home): Done => {
    const { wheel } = home;
    const state = home.here.state;
    if (!wheel?.cds.has(id)) return refused(home, ONLY_CDS);
    if (!state.box.includes(id)) return refused(home, NOT_IN_BOX);
    const order = wheel.order.filter((k) => k !== id);
    order.splice(after ? order.indexOf(after) + 1 : 0, 0, id);
    const unboxed = actedHere(home, { ...state, box: state.box.filter((k) => k !== id) });
    return turned(unboxed, { wheel, order, say: `${home.here.thing(id).name} is on the wheel.` });
  };
