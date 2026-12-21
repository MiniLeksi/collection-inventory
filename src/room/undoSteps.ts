// Undo and redo that survive closing the app and never take back another device's change (package P6, decision 76,
// spec M5 and M6). A step keeps, for each part a change touched, the part before and after it. Undo puts back only the
// details the step changed, and only while each is still what the step left; redo the same the other way.
import type { Item, Status } from '../domain/item';
import { HISTORY_LIMIT } from './history';
import { BOX_ID, isRoomKind, placeId, roomEdits, sameValue, type RoomPart } from './parts';

/** One part a step touched: as it was before the step and after it; missing when there was none. */
export interface Touched {
  id: string;
  before?: RoomPart;
  after?: RoomPart;
}

/** An item a step deleted from the collection, as it was (package P9, spec U6): what undo puts back. */
export interface Gone {
  id: string;
  item: Item;
}

/** An item a step made owned or wished (package P11b, spec CH15). */
export interface Owning {
  id: string;
  before: Status;
  after: Status;
}

/** One change of the owner's, as the parts it touched, the items it deleted and the statuses it changed. */
export interface Step {
  parts: readonly Touched[];
  items?: readonly Gone[];
  status?: readonly Owning[];
  /** The run of moves it belongs to (decision 174). */
  join?: string;
}

/** The steps undo can take (oldest first) and the steps redo can take (the next one first). */
export interface Steps {
  past: readonly Step[];
  future: readonly Step[];
}

export const NO_STEPS: Steps = { past: [], future: [] };

/** The step that turns `before` into `after`, or null when no part differs. */
export function stepOf(before: readonly RoomPart[], after: readonly RoomPart[]): Step | null {
  const was = new Map(before.map((p) => [p.id, p]));
  const now = new Map(after.map((p) => [p.id, p]));
  const parts = roomEdits(before, after).map(({ id }): Touched => ({ id, ...defined({ before: was.get(id), after: now.get(id) }) }));
  return parts.length ? { parts } : null;
}

const defined = <T extends object>(o: T): Partial<T> => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;

/**
 * After a new change: it can be undone (the oldest beyond 100 is forgotten), and redo is gone. A further move of the
 * same run widens the last step instead, unless something was undone since or the parts were changed elsewhere.
 */
export function withStep(steps: Steps, step: Step): Steps {
  const last = steps.past[steps.past.length - 1];
  const joined = step.join && !steps.future.length && last?.join === step.join ? joinedStep(last, step) : null;
  const past = joined ? [...steps.past.slice(0, -1), ...(joined.parts.length ? [joined] : [])] : [...steps.past, step];
  return { past: past.slice(-HISTORY_LIMIT), future: [] };
}

/** The two moves as one: as before the first, as after the second. Null when the parts changed in between. */
function joinedStep(was: Step, now: Step): Step | null {
  const earlier = new Map(was.parts.map((t) => [t.id, t]));
  if (now.parts.some((t) => earlier.has(t.id) && !sameValue(earlier.get(t.id)!.after, t.before))) return null;
  for (const { id, before, after } of now.parts) {
    const first = earlier.get(id);
    earlier.set(id, { id, ...defined({ before: first ? first.before : before, after }) });
  }
  return { ...now, parts: [...earlier.values()].filter((t) => !sameValue(t.before, t.after)) };
}
/** After an undo: the last step moves over to redo. */
export const undoneSteps = ({ past, future }: Steps): Steps => ({ past: past.slice(0, -1), future: [...past.slice(-1), ...future] });
/** After a redo: the next step moves back to undo. */
export const redoneSteps = ({ past, future }: Steps): Steps => ({ past: [...past, ...future.slice(0, 1)].slice(-HISTORY_LIMIT), future: future.slice(1) });

/** Which way a step is turned: back is undo, forward is redo. */
export type Way = 'back' | 'forward';

/** Another device changed a detail the step would put back. */
export const CHANGED_SINCE = Symbol('changed since');

/** The names of the details that differ between two parts, without the id and kind. */
function differing(a: RoomPart, b: RoomPart): string[] {
  const names = new Set([...Object.keys(a), ...Object.keys(b)].filter((k) => k !== 'id' && k !== 'kind'));
  return [...names].filter((k) => !sameValue(a[k], b[k]));
}

/**
 * Whether the latest change of a detail of a part was made on this device, or there is none (a part shown but never
 * saved, as in the first arrangement). `_deleted` stands for the part being there or not. Undo and redo turn a detail only when it is, so another device's change is never taken back, even when it
 * happens to have the same value as the step left.
 */
export type Mine = (id: string, detail: string) => boolean;

const DELETED = '_deleted';

/** True when the part is exactly as the step left it, and every detail of it was last changed here. */
const leftAsMade = (part: RoomPart, made: RoomPart, mine: Mine) =>
  sameValue(part, made) && [DELETED, ...Object.keys(part).filter((k) => k !== 'id' && k !== 'kind')].every((k) => mine(part.id, k));

/** One detail turned: what it is now and what the step left it as, and what it goes back to. */
interface Detail {
  now: unknown;
  left: unknown;
  back: unknown;
}

/**
 * The box's order, turned (bug B-028). Since the step the room may have tidied things into the box at its end (a new
 * book, a thing that cannot stand where it was saved): they stay there, and everything else must be as the step left it.
 */
function turnedOrder({ now, left, back }: Detail): unknown {
  if (!Array.isArray(now) || !Array.isArray(left) || !Array.isArray(back)) return sameValue(now, left) ? back : CHANGED_SINCE;
  const [known, listed] = [new Set(left), new Set(back)];
  if (!sameValue(now.filter((x) => known.has(x)), left)) return CHANGED_SINCE;
  return [...back, ...now.filter((x) => !known.has(x) && !listed.has(x))];
}

const plainDetail = ({ now, left, back }: Detail): unknown => (sameValue(now, left) ? back : CHANGED_SINCE);

/** A part both before and after the step: the details the step changed, put the other way, if each is still as the step left it. */
function turnedDetails(current: RoomPart, { from, to, mine }: { from: RoomPart; to: RoomPart; mine: Mine }): RoomPart | typeof CHANGED_SINCE {
  const part: RoomPart = { ...current };
  for (const k of differing(from, to)) {
    const turn = current.id === BOX_ID && k === 'order' ? turnedOrder : plainDetail;
    const value = turn({ now: current[k], left: from[k], back: to[k] });
    if (value === CHANGED_SINCE || !mine(current.id, k)) return CHANGED_SINCE;
    if (value === undefined) delete part[k];
    else part[k] = value;
  }
  return part;
}

/** A box never written because it was empty, as it was when the step was made. */
const unwrittenBox = (made: RoomPart | undefined): RoomPart | undefined =>
  made?.id === BOX_ID && Array.isArray(made.order) && !made.order.length ? made : undefined;

/** One part as it is now, with the step's details turned; CHANGED_SINCE when one of them is no longer what the step left. */
function turnedPart(touched: Touched, current: RoomPart | undefined, { way, mine }: { way: Way; mine: Mine }): RoomPart | undefined | typeof CHANGED_SINCE {
  const [from, to] = way === 'back' ? [touched.after, touched.before] : [touched.before, touched.after];
  if (!from) return current || !mine(touched.id, DELETED) ? CHANGED_SINCE : to; // the step took it away: it must still be away
  const now = current ?? unwrittenBox(from);
  if (!now) return CHANGED_SINCE;
  if (!to) return leftAsMade(now, from, mine) ? undefined : CHANGED_SINCE; // the step made it: taken away only as it was made
  return turnedDetails(now, { from, to, mine });
}

/** The parts with these things listed at the end of the box, unless a thing has a place or is listed already. */
export function listedInBox(parts: readonly RoomPart[], ids: readonly string[]): RoomPart[] {
  const box: RoomPart = parts.find((p) => p.id === BOX_ID) ?? { id: BOX_ID, kind: 'box', order: [] };
  const order: unknown[] = Array.isArray(box.order) ? box.order : [];
  const add = ids.filter((id) => !order.includes(id) && !parts.some((p) => p.id === placeId(id)));
  return [...parts.filter((p) => p.id !== BOX_ID), { ...box, order: [...order, ...add] }];
}

/** The parts with the step turned back (undo) or forward (redo), or CHANGED_SINCE. Parts it did not touch stay as they are. */
export function turned(step: Step, parts: readonly RoomPart[], { way, mine }: { way: Way; mine: Mine }): RoomPart[] | typeof CHANGED_SINCE {
  const byId = new Map(parts.map((p) => [p.id, p]));
  for (const touched of step.parts) {
    const part = turnedPart(touched, byId.get(touched.id), { way, mine });
    if (part === CHANGED_SINCE) return CHANGED_SINCE;
    if (part) byId.set(touched.id, part);
    else byId.delete(touched.id);
  }
  return [...byId.values()];
}

/** The parts and items a step touched, with the parts' kinds: what the store reads the latest changes of. */
export const touchedOf = (step: Step | undefined): Array<{ id: string; kind?: string }> => [
  ...(step?.parts ?? []).map((t) => ({ id: t.id, kind: (t.after ?? t.before)!.kind })), // a touched part has one of the two (touchedOk)
  ...(step?.items ?? []).map(({ id }) => ({ id })),
  ...(step?.status ?? []).map(({ id }) => ({ id })),
];

// ---- reading back: the steps come from storage, so they are checked; anything odd forgets them all

const obj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const partOk = (v: unknown, id: unknown) => v === undefined || (obj(v) && v.id === id && isRoomKind(v.kind));
const touchedOk = (v: unknown) => obj(v) && typeof v.id === 'string' && partOk(v.before, v.id) && partOk(v.after, v.id) && (!!v.before || !!v.after);
const goneOk = (v: unknown) => obj(v) && typeof v.id === 'string' && obj(v.item) && v.item.id === v.id && typeof v.item.type === 'string' && Array.isArray(v.item.names);
const goneListOk = (v: unknown) => v === undefined || (Array.isArray(v) && v.every(goneOk));
const statusOk = (v: unknown) => obj(v) && typeof v.id === 'string' && ['Owned', 'Wishlist'].includes(v.before as string) && ['Owned', 'Wishlist'].includes(v.after as string);
const statusListOk = (v: unknown) => v === undefined || (Array.isArray(v) && v.every(statusOk));
const stepOk = (v: unknown): v is Step =>
  obj(v) && Array.isArray(v.parts) && v.parts.every(touchedOk) && goneListOk(v.items) && statusListOk(v.status) && (v.parts.length > 0 || !!(v.status as unknown[] | undefined)?.length);
const stepsOk = (v: unknown): v is Step[] => Array.isArray(v) && v.every(stepOk);

/** The steps as stored, or none when they are missing or not sound (an older or damaged copy). */
export function stepsFrom(value: unknown): Steps {
  if (!obj(value) || !stepsOk(value.past) || !stepsOk(value.future)) return NO_STEPS;
  return { past: value.past.slice(-HISTORY_LIMIT), future: value.future.slice(0, HISTORY_LIMIT) };
}
