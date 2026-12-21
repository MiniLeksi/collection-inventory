// What one change of the owner's writes (package P6, spec M2 to M6): an action, an undo or a redo, worked out on what is
// stored at that moment. Pure: it is given the stored parts and undo steps, and says what to write; room/session.ts
// and the store (data/roomRepo.ts) do the writing, in one transaction with the reading. Items are written only by
// **Delete** in the unpacking box and by its undo and redo (package P9, spec U6 and U7).
import type { Item, Status } from '../domain/item';
import type { Arranged } from './arranged';
import type { Question, Wish } from './carpentry';
import { actedHere, newId, type Home } from './home';
import type { RoomPart } from './parts';
import { sameData } from './sameData';
import { partsOf } from './saving';
import { CHANGED_SINCE, listedInBox, redoneSteps, stepOf, turned, undoneSteps, withStep, type Gone, type Mine, type Owning, type Step, type Steps, type Way } from './undoSteps';

/** What is stored: the parts of both rooms, this device's undo steps, and who changed the details they would turn last. */
export interface Saved {
  parts: readonly RoomPart[];
  steps: Steps;
  /** Answers for the parts of the next step to undo and to redo. */
  mine: Mine;
  /** Of the items the action or the next undo or redo would delete or bring back, those in the collection now. */
  items: ReadonlyMap<string, Item>;
}

/** What to delete from the collection, and what to bring back to it. */
export interface ItemEdits {
  remove?: readonly string[];
  restore?: readonly Item[];
  /** Only the status of an item changed (**I don't have it** and **Found it**, package P11b). */
  status?: ReadonlyArray<{ id: string; status: Status }>;
}

/** What to write: the edits between two lists of parts (only those differ), and the undo steps; then the result. */
export interface Plan<T> {
  write?: { before: readonly RoomPart[]; after: readonly RoomPart[] };
  steps?: Steps;
  items?: ItemEdits;
  result: T;
}

/** What a piece of carpentry may add to what it says (package P7a): a question to ask first, a divider wished for, a new part's name. */
export interface Extra {
  /** Asked before anything changes; the owner's yes makes the action again with this question (room/carpenter.ts). */
  ask?: Question;
  /** The divider to offer room for from now on; null clears it (room/carpentry.ts, `Built`). */
  wish?: Wish | null;
  /** The name of the bookcase, wall shelf, row or divider the action made. */
  made?: string;
}

/** An action of the owner's on the home, as the room rules give it. */
export interface Done extends Extra {
  home: Home;
  say: string;
  changed: boolean;
  /** For what the home does not hold (a series' numbering, package P8): the parts to save, given those of the home. */
  also?: (parts: readonly RoomPart[]) => readonly RoomPart[];
  /** Items the action deletes from the collection: only **Delete** in the unpacking box (package P9, spec U6). */
  gone?: readonly string[];
  /** The item made owned or wished (package P11b, spec CH15). */
  status?: { id: string; to: Status };
  /** A run of moves of one thing: its undo step widens the last one of the same run (decision 174). */
  join?: string;
  /** As `also`, but for the parts before the action: what it changes as it is shown, so undo has it even if never saved. */
  was?: (parts: readonly RoomPart[]) => readonly RoomPart[];
}

/** What the owner is told, whether anything changed, and the "press again to go past" memory. */
export interface Said extends Extra {
  say: string;
  changed: boolean;
  push: string;
}

/**
 * A name for a new part (decision 146): `start`, this device's own mark and a number, used by no stored part (not even
 * one this version cannot read) and by none of `neighbours` (the rows or dividers of the same bookcase).
 */
export type NewName = (start: string, neighbours?: readonly string[]) => string;

/** An action of the owner's: on the home as shown, with the way to name what it makes and the parts stored now. */
export type Act = (home: Home, newName: NewName, stored: readonly RoomPart[]) => Done;

/** The home as saved and as shown, from the stored parts. */
export type Arrange = (parts: readonly RoomPart[]) => Arranged;

/** The prototype's words after an undo and a redo. */
export const PUT_BACK = 'Put back as it was.';
export const DONE_AGAIN = 'Done again.';
export const NOTHING_TO_UNDO = 'Nothing to undo.';
export const NOTHING_TO_REDO = 'Nothing to redo.';
export const UNDO_CHANGED_SINCE = 'Another device has changed this since, so undo cannot go further back.';
export const REDO_CHANGED_SINCE = 'Another device has changed this since, so it cannot be redone.';
export const TURN_BLOCKED = 'Something else stands there now (moved on another device), so nothing changed.';
export const ITEM_GONE = 'It is no longer in your collection.';
export const UNDO_ITEM_CHANGED = 'It has been changed since, so undo cannot go further back.';
export const REDO_ITEM_CHANGED = 'It has been changed since, so it cannot be redone.';
export const BACK_ELSEWHERE = 'It is back. Another device has changed the rooms since, so it may not be where it was.';

const told = (say: string): Said => ({ say, changed: false, push: '' });

/** The shown home with the "press again" memory put back, which is not saved (decision 128). */
const withPush = (home: Home, push: string): Home => (push ? actedHere(home, { ...home.here.state, push }) : home);

/**
 * An action on the home as shown. What is written: the shown home (the first arrangement, things that cannot stand
 * moved to the box) and the action, as edits over the stored parts. Undo gets only the action.
 */
export function planAction(saved: Saved, { arrange, act, push, mark, given }: { arrange: Arrange; act: Act; push: string; mark: string; given: Set<string> }): Plan<Said> {
  const { basis, shown } = arrange(saved.parts);
  const taken = saved.parts.map((p) => p.id);
  // A name once given is not given again, even after undo took its part away: what another device did to the old one
  // would come with it (B-035).
  const name = (start: string, neighbours: readonly string[] = []) => {
    const id = newId(shown, `${start}${mark}-`, [...taken, ...given, ...neighbours]);
    given.add(id);
    return id;
  };
  const done = act(withPush(shown, push), name, saved.parts);
  if (done.home.here.wall.room !== shown.here.wall.room) throw new Error('A room change must stay in the room it was made in');
  const result: Said = { say: done.say, changed: done.changed, push: done.home.here.state.push ?? '', ...extraOf(done) };
  if (!done.changed) return { result };
  const gone = goneOf(done, saved.items);
  const owning = owningOf(done, saved.items);
  if (!gone || !owning) return { result: told(ITEM_GONE) };
  const made = partsOf(done.home, saved.parts);
  const after = done.also ? done.also(made) : made;
  const steps = withChange(saved.steps, { before: done.was ? done.was(partsOf(shown, saved.parts)) : partsOf(shown, saved.parts), after, gone, owning, join: done.join });
  return { write: { before: partsOf(basis, saved.parts), after }, steps, ...writtenItems(gone, owning), result };
}

interface Changed {
  before: readonly RoomPart[];
  after: readonly RoomPart[];
  gone: readonly Gone[];
  owning: readonly Owning[];
  join?: string;
}

/** The steps with this change added; nothing to undo adds none. */
function withChange(steps: Steps, { before, after, gone, owning, join }: Changed): Steps {
  const found = stepOf(before, after);
  if (!found && !owning.length) return steps;
  const step: Step = { parts: found?.parts ?? [], ...(gone.length ? { items: gone } : {}), ...(owning.length ? { status: owning } : {}), ...(join ? { join } : {}) };
  return withStep(steps, step);
}

/** What the store does to the collection for this change. */
function writtenItems(gone: readonly Gone[], owning: readonly Owning[]): { items?: ItemEdits } {
  if (!gone.length && !owning.length) return {};
  return { items: { ...(gone.length ? { remove: gone.map((g) => g.id) } : {}), ...(owning.length ? { status: owning.map((o) => ({ id: o.id, status: o.after })) } : {}) } };
}

/** The status the action changes, with what it was; null when the item is not in the collection any more. */
function owningOf({ status }: Done, items: ReadonlyMap<string, Item>): Owning[] | null {
  if (!status) return [];
  const item = items.get(status.id);
  if (!item) return null;
  return item.status === status.to ? [] : [{ id: status.id, before: item.status, after: status.to }];
}

/** The items the action deletes, as stored now; null when one of them is not in the collection any more. */
function goneOf({ gone = [] }: Done, items: ReadonlyMap<string, Item>): Gone[] | null {
  const found = gone.flatMap((id) => (items.has(id) ? [{ id, item: items.get(id)! }] : []));
  return found.length === gone.length ? found : null;
}

/**
 * What turning a step does to the collection: its deleted items come back (undo) or go again (redo). Null when one of
 * them is not as the step left it: brought back or deleted elsewhere, or changed since it was brought back.
 */
function itemsTurned(step: Step, saved: Saved, way: Way): ItemEdits | null {
  const { items = [], status = [] } = step;
  const sound = ({ id, item }: Gone) => (way === 'back' ? !saved.items.has(id) : sameData(saved.items.get(id), item)) && saved.mine(id, '_deleted');
  const owned = ({ id, before, after }: Owning) => saved.items.get(id)?.status === (way === 'back' ? after : before) && saved.mine(id, 'status');
  if (!items.every(sound) || !status.every(owned)) return null;
  const edits: ItemEdits = way === 'back' ? { restore: items.map((g) => g.item) } : { remove: items.map((g) => g.id) };
  return { ...edits, ...(status.length ? { status: status.map((o) => ({ id: o.id, status: way === 'back' ? o.before : o.after })) } : {}) };
}

/** Only the extras that are there, so a plain step says exactly what it did before. */
function extraOf({ ask, wish, made }: Extra): Extra {
  return { ...(ask ? { ask } : {}), ...(wish !== undefined ? { wish } : {}), ...(made ? { made } : {}) };
}

/** True when the parts would leave out a thing that can be drawn now: something else stands in its way. */
function newlyHidden(arrange: Arrange, { was, now }: { was: readonly RoomPart[]; now: readonly RoomPart[] }): boolean {
  const before = new Set(arrange(was).hidden);
  return arrange(now).hidden.some((id) => !before.has(id));
}

interface Turn {
  step: Step;
  way: Way;
  /** The steps after it is taken, and after it is found changed since. */
  moved: Steps;
  forgotten: Steps;
}

function turn(saved: Saved, arrange: Arrange, { step, way, moved, forgotten }: Turn): Plan<Said> {
  const back = way === 'back';
  const items = itemsTurned(step, saved, way);
  if (!items) return { steps: forgotten, result: told(back ? UNDO_ITEM_CHANGED : REDO_ITEM_CHANGED) };
  const parts = turnedIfFree(saved, arrange, { step, way });
  if (parts === CHANGED_SINCE || parts === BLOCKED) {
    if (back && step.items) return backElsewhere(saved, step.items, items);
    if (parts === BLOCKED) return { result: told(TURN_BLOCKED) };
    return { steps: forgotten, result: told(back ? UNDO_CHANGED_SINCE : REDO_CHANGED_SINCE) };
  }
  return { write: { before: saved.parts, after: parts }, steps: moved, items, result: { say: back ? PUT_BACK : DONE_AGAIN, changed: true, push: '' } };
}

/** Turning the step would leave something that can be drawn now with no room to stand. */
const BLOCKED = Symbol('blocked');

/** The parts with the step turned, or why they cannot be. */
function turnedIfFree(saved: Saved, arrange: Arrange, { step, way }: Pick<Turn, 'step' | 'way'>) {
  const parts = turned(step, saved.parts, { way, mine: saved.mine });
  if (parts === CHANGED_SINCE) return parts;
  return newlyHidden(arrange, { was: saved.parts, now: parts }) ? BLOCKED : parts;
}

/**
 * Deleted things come back even when their old spot cannot (bug B-029): an undo step is the only place they are kept.
 * The rooms are left as they are, and each thing without a place is listed in the box.
 */
function backElsewhere(saved: Saved, gone: readonly Gone[], items: ItemEdits): Plan<Said> {
  const { past, future } = saved.steps;
  const after = listedInBox(saved.parts, gone.map((g) => g.id));
  return { write: { before: saved.parts, after }, steps: { past: past.slice(0, -1), future }, items, result: { say: BACK_ELSEWHERE, changed: true, push: '' } };
}

/** Steps given up after a clash still keep those that hold a deleted thing (bug B-029). */
const holdingItems = (steps: readonly Step[]): Step[] => steps.filter((s) => s.items);

/** Undo: the last step taken back. Changed since on another device: it and older ones are forgotten, but no deleted thing. */
export function planUndo(saved: Saved, arrange: Arrange): Plan<Said> {
  const { past, future } = saved.steps;
  const step = past[past.length - 1];
  if (!step) return { result: told(NOTHING_TO_UNDO) };
  return turn(saved, arrange, { step, way: 'back', moved: undoneSteps(saved.steps), forgotten: { past: holdingItems(past.slice(0, -1)), future } });
}

/** Redo: the step undone last made again. Changed since on another device: it and all later ones are forgotten. */
export function planRedo(saved: Saved, arrange: Arrange): Plan<Said> {
  const { past, future } = saved.steps;
  const step = future[0];
  if (!step) return { result: told(NOTHING_TO_REDO) };
  return turn(saved, arrange, { step, way: 'forward', moved: redoneSteps(saved.steps), forgotten: { past, future: [] } });
}
