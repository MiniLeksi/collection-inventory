// What one change of the owner's writes (package P6, spec M2 to M6): an action, an undo or a redo, worked out on what is
// stored at that moment. Pure: it is given the stored parts and undo steps, and says what to write; room/session.ts
// and the store (data/roomRepo.ts) do the writing, in one transaction with the reading.
import type { Arranged } from './arranged';
import { actedHere, type Home } from './home';
import type { RoomPart } from './parts';
import { partsOf } from './saving';
import { CHANGED_SINCE, redoneSteps, stepOf, turned, undoneSteps, withStep, type Mine, type Step, type Steps, type Way } from './undoSteps';

/** What is stored: the parts of both rooms, this device's undo steps, and who changed the details they would turn last. */
export interface Saved {
  parts: readonly RoomPart[];
  steps: Steps;
  /** Answers for the parts of the next step to undo and to redo. */
  mine: Mine;
}

/** What to write: the edits between two lists of parts (only those differ), and the undo steps; then the result. */
export interface Plan<T> {
  write?: { before: readonly RoomPart[]; after: readonly RoomPart[] };
  steps?: Steps;
  result: T;
}

/** An action of the owner's on the home, as the room rules give it. */
export interface Done {
  home: Home;
  say: string;
  changed: boolean;
}

/** What the owner is told, whether anything changed, and the "press again to go past" memory. */
export interface Said {
  say: string;
  changed: boolean;
  push: string;
}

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

const told = (say: string): Said => ({ say, changed: false, push: '' });

/** The shown home with the "press again" memory put back, which is not saved (decision 128). */
const withPush = (home: Home, push: string): Home => (push ? actedHere(home, { ...home.here.state, push }) : home);

/**
 * An action on the home as shown. What is written: the shown home (the first arrangement, things that cannot stand
 * moved to the box) and the action, as edits over the stored parts. Undo gets only the action.
 */
export function planAction(saved: Saved, { arrange, act, push }: { arrange: Arrange; act: (home: Home) => Done; push: string }): Plan<Said> {
  const { basis, shown } = arrange(saved.parts);
  const done = act(withPush(shown, push));
  if (done.home.here.wall.room !== shown.here.wall.room) throw new Error('A room change must stay in the room it was made in');
  const result = { say: done.say, changed: done.changed, push: done.home.here.state.push ?? '' };
  if (!done.changed) return { result };
  const after = partsOf(done.home, saved.parts);
  const step = stepOf(partsOf(shown, saved.parts), after);
  return { write: { before: partsOf(basis, saved.parts), after }, steps: step ? withStep(saved.steps, step) : saved.steps, result };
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
  const parts = turned(step, saved.parts, { way, mine: saved.mine });
  if (parts === CHANGED_SINCE) return { steps: forgotten, result: told(way === 'back' ? UNDO_CHANGED_SINCE : REDO_CHANGED_SINCE) };
  if (newlyHidden(arrange, { was: saved.parts, now: parts })) return { result: told(TURN_BLOCKED) };
  return { write: { before: saved.parts, after: parts }, steps: moved, result: { say: way === 'back' ? PUT_BACK : DONE_AGAIN, changed: true, push: '' } };
}

/** Undo: the last step taken back. Changed since on another device: that step and all older ones are forgotten. */
export function planUndo(saved: Saved, arrange: Arrange): Plan<Said> {
  const { past, future } = saved.steps;
  const step = past[past.length - 1];
  if (!step) return { result: told(NOTHING_TO_UNDO) };
  return turn(saved, arrange, { step, way: 'back', moved: undoneSteps(saved.steps), forgotten: { past: [], future } });
}

/** Redo: the step undone last made again. Changed since on another device: it and all later ones are forgotten. */
export function planRedo(saved: Saved, arrange: Arrange): Plan<Said> {
  const { past, future } = saved.steps;
  const step = future[0];
  if (!step) return { result: told(NOTHING_TO_REDO) };
  return turn(saved, arrange, { step, way: 'forward', moved: redoneSteps(saved.steps), forgotten: { past, future: [] } });
}
