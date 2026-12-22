// The owner's changes to the Choir (packages P11a and P11b, spec CH2 to CH17, the prototype's choir.js): a place on
// or back, to a place of the list, into the unpacking box and out of it, own photos of the case and discs, more discs, and "I don't
// have it". They are actions on the home like any other (room/editing.ts), so they are saved, synced and undone the
// same way; the wheel's order is written only by them, so a change in the Library or the Crypt never writes it.
import type { Item } from '../domain/item';
import type { Done } from './editing';
import { actedHere, type Home, type Wheel } from './home';
import { libraryHome } from './library';
import type { RoomPart } from './parts';
import type { Look } from './things';
import { withWheel } from './wheel';

export { WHEEL_ID } from './parts';

export const NOT_ON_WHEEL = 'It is no longer on the wheel.';
export const ONLY_ONE = 'It is the only CD on the wheel.';
export const NOT_IN_BOX = 'It is not in the unpacking box.';
export const ONLY_CDS = 'Only a CD can go on the wheel.';
export const ONLY_DISC = 'It is the only disc in the case.';

/** The most discs one case holds here: they still stand side by side on a laptop (decision 193). */
export const MOST_DISCS = 12;
export const CASE_FULL = `A case holds ${MOST_DISCS} discs at most.`;

/** What of a CD can carry the owner's own photo. */
export type CdSide = 'cover' | 'disc' | 'back';

/** One CD on the wheel, as the Choir shows it. */
export interface ChoirCd {
  id: string;
  item: Item;
  /** The owner's own photos of the case and the back, by their hashes. */
  cover?: string;
  back?: string;
  /** Each disc in the case, by the hash of its own photo, '' without one; always at least one (spec CH17). */
  discs: readonly string[];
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
  const picture = (id: string, which: 'cover' | 'back') => {
    const hash = here.state.looks?.[id]?.[which];
    return typeof hash === 'string' && hash ? { [which]: hash } : {};
  };
  return { wheel: (wheel?.order ?? []).map((id) => ({ id, item: byId.get(id)!, ...picture(id, 'cover'), ...picture(id, 'back'), discs: discsOf(here.state.looks?.[id]), missing: wheel!.missing.has(id) })) };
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

/** The home with the CD's look changed; a look with nothing left in it is taken away. */
function relooked(home: Home, { id, look, say }: { id: string; look: Look; say: string }): Done {
  const state = home.here.state;
  const { [id]: _was, ...others } = state.looks ?? {};
  return { home: actedHere(home, { ...state, looks: Object.keys(look).length ? { ...others, [id]: look } : others }), say, changed: true };
}

const hashOr = (value: unknown): string => (typeof value === 'string' ? value : '');

/** The photo of each disc in the case, '' for none: the first as `disc`, the further ones as the list `discs` (decision 193). */
function discsOf(look: Look = {}): string[] {
  const further = Array.isArray(look.discs) ? look.discs.slice(0, MOST_DISCS - 1) : [];
  return [look.disc, ...further].map(hashOr);
}

function withDiscs({ disc: _disc, discs: _discs, ...rest }: Look, [first, ...further]: readonly string[]): Look {
  return { ...rest, ...(first ? { disc: first } : {}), ...(further.length ? { discs: further } : {}) };
}

/** A photo on disc `n` of the case, or off it. */
function photographDisc(home: Home, { id, n, hash }: { id: string; n: number; hash: string }): Done {
  const look = home.here.state.looks?.[id] ?? {};
  const discs = discsOf(look);
  if ((discs[n - 1] ?? hash) === hash) return refused(home, '');
  const [on, off] = discs.length > 1 ? [`That is disc ${n} now.`, `Back to the first disc ${n}.`] : SAID.disc;
  return relooked(home, { id, look: withDiscs(look, discs.map((was, i) => (i === n - 1 ? hash : was))), say: hash ? on : off });
}

/**
 * The owner's own photo of the case (`cover`), a disc (the `n`th, from 1) or the back, by its hash; an empty hash
 * takes it off (spec CH14 and CH17).
 */
export const photographCd =
  ({ id, which, hash, n = 1 }: { id: string; which: CdSide; hash: string; n?: number }) =>
  (home: Home): Done => {
    if (!home.wheel?.order.includes(id)) return refused(home, NOT_ON_WHEEL);
    if (which === 'disc') return photographDisc(home, { id, n, hash });
    const { [which]: was, ...rest } = home.here.state.looks?.[id] ?? {};
    if ((was ?? '') === hash) return refused(home, '');
    return relooked(home, { id, look: hash ? { ...rest, [which]: hash } : rest, say: SAID[which][hash ? 0 : 1] });
  };

/** One more disc in the case, the last (spec CH17). */
export const addDisc =
  (id: string) =>
  (home: Home): Done => {
    if (!home.wheel?.order.includes(id)) return refused(home, NOT_ON_WHEEL);
    const look = home.here.state.looks?.[id] ?? {};
    const discs = [...discsOf(look), ''];
    if (discs.length > MOST_DISCS) return refused(home, CASE_FULL);
    return relooked(home, { id, look: withDiscs(look, discs), say: `Disc ${discs.length} is in the case.` });
  };

/** Disc `n` out of the case with its photo; the ones after it move up. The last one stays. */
export const takeDisc =
  ({ id, n }: { id: string; n: number }) =>
  (home: Home): Done => {
    if (!home.wheel?.order.includes(id)) return refused(home, NOT_ON_WHEEL);
    const look = home.here.state.looks?.[id] ?? {};
    const discs = discsOf(look);
    if (discs.length < 2) return refused(home, ONLY_DISC);
    if (discs[n - 1] === undefined) return refused(home, '');
    return relooked(home, { id, look: withDiscs(look, discs.filter((_, i) => i !== n - 1)), say: `Disc ${n} is out of the case.` });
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
