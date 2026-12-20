// Undo and redo that survive closing the app and never take back another device's change (package P6, decision 76,
// spec M5 and M6). A step keeps, for each part a change touched, the part before and after it. Undo puts back only the
// details the step changed, and only while each is still what the step left; redo the same the other way.
import { HISTORY_LIMIT } from './history';
import { isRoomKind, roomEdits, sameValue, type RoomPart } from './parts';

/** One part a step touched: as it was before the step and after it; missing when there was none. */
export interface Touched {
  id: string;
  before?: RoomPart;
  after?: RoomPart;
}

/** One change of the owner's, as the parts it touched. */
export interface Step {
  parts: readonly Touched[];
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

/** After a new change: it can be undone (the oldest beyond 100 is forgotten), and redo is gone. */
export const withStep = (steps: Steps, step: Step): Steps => ({ past: [...steps.past, step].slice(-HISTORY_LIMIT), future: [] });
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

/** A part both before and after the step: the details the step changed, put the other way, if each is still as the step left it. */
function turnedDetails(current: RoomPart, { from, to, mine }: { from: RoomPart; to: RoomPart; mine: Mine }): RoomPart | typeof CHANGED_SINCE {
  const names = differing(from, to);
  if (names.some((k) => !sameValue(current[k], from[k]) || !mine(current.id, k))) return CHANGED_SINCE;
  const part: RoomPart = { ...current };
  for (const k of names) {
    if (to[k] === undefined) delete part[k];
    else part[k] = to[k];
  }
  return part;
}

/** One part as it is now, with the step's details turned; CHANGED_SINCE when one of them is no longer what the step left. */
function turnedPart(touched: Touched, current: RoomPart | undefined, { way, mine }: { way: Way; mine: Mine }): RoomPart | undefined | typeof CHANGED_SINCE {
  const [from, to] = way === 'back' ? [touched.after, touched.before] : [touched.before, touched.after];
  if (!from) return current || !mine(touched.id, DELETED) ? CHANGED_SINCE : to; // the step took it away: it must still be away
  if (!current) return CHANGED_SINCE;
  if (!to) return leftAsMade(current, from, mine) ? undefined : CHANGED_SINCE; // the step made it: taken away only as it was made
  return turnedDetails(current, { from, to, mine });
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

/** The parts a step touched, with their kinds: what the store reads the latest changes of. */
export const touchedOf = (step: Step | undefined): Array<{ id: string; kind: string }> =>
  (step?.parts ?? []).map((t) => ({ id: t.id, kind: (t.after ?? t.before)!.kind })); // a touched part has one of the two (touchedOk)

// ---- reading back: the steps come from storage, so they are checked; anything odd forgets them all

const obj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const partOk = (v: unknown, id: unknown) => v === undefined || (obj(v) && v.id === id && isRoomKind(v.kind));
const touchedOk = (v: unknown) => obj(v) && typeof v.id === 'string' && partOk(v.before, v.id) && partOk(v.after, v.id) && (!!v.before || !!v.after);
const stepOk = (v: unknown): v is Step => obj(v) && Array.isArray(v.parts) && v.parts.length > 0 && v.parts.every(touchedOk);
const stepsOk = (v: unknown): v is Step[] => Array.isArray(v) && v.every(stepOk);

/** The steps as stored, or none when they are missing or not sound (an older or damaged copy). */
export function stepsFrom(value: unknown): Steps {
  if (!obj(value) || !stepsOk(value.past) || !stepsOk(value.future)) return NO_STEPS;
  return { past: value.past.slice(-HISTORY_LIMIT), future: value.future.slice(0, HISTORY_LIMIT) };
}
