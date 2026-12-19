// Tests only (package P4c, decision 127): the model-based run. fast-check makes a list of commands (any room action,
// undo, redo, undo all the way and back, save and reopen through the database) and runs it on a home; after every
// command the promises are checked. The model is the reference for undo: each step's picture as text, which no later
// action can change. A failure prints its seed and the shortest list of commands that breaks a promise.
import * as fc from 'fast-check';
import { expect } from 'vitest';
import { CollectionDb } from '../../data/db';
import { loadRoom, saveRooms } from '../../data/roomRepo';
import { HISTORY_LIMIT, recorded, redone, started, undone, type History } from '../history';
import type { Home } from '../home';
import type { RoomPart } from '../parts';
import { homeFrom, partsOf } from '../saving';
import { THING_MOVES, type Done, type Kit, type Move } from './moves';
import { pictureOf, roomPicture, snapshotOf } from './picture';
import { brokenPromises } from './promises';
import { WOOD_MOVES } from './woodwork';

const DOERS = { ...THING_MOVES, ...WOOD_MOVES };

/** The reference: the picture of each step that undo can reach (oldest first), and of each step undone. */
export interface Model {
  steps: string[];
  undone: string[];
}

export interface Real {
  history: History<Home>;
  kit: Kit;
  owned: ReadonlySet<string>;
  db: CollectionDb;
  /** The parts in the database now. */
  parts: RoomPart[];
}

/** Every object in the home frozen: an action that changed an earlier home in place would throw. */
function frozen<T>(v: T): T {
  if (typeof v !== 'object' || v === null || Object.isFrozen(v)) return v;
  Object.freeze(v);
  for (const x of Object.values(v)) frozen(x);
  return v;
}

/** The other room after an action here: the same, but for the box and looks both rooms share. */
const sameExceptShared = (a: Home['here'], b: Home['here']) => expect({ ...roomPicture(a), box: [], looks: {} }).toEqual({ ...roomPicture(b), box: [], looks: {} });

/** What must hold after every action: the promises, a refusal changes nothing, the other room is left alone, saving gives it back. */
export function checkAfter(real: Real, { before, done: { home, changed, say }, what }: { before: Home; done: Done; what: string }): void {
  const faults = brokenPromises(home, real.owned);
  if (faults.length) {
    if (process.env.ROOM_DEBUG) console.log(JSON.stringify({ what, before: pictureOf(before), after: pictureOf(home) }));
    throw new Error(`After ${what} (“${say}”): ${faults.slice(0, 8).join('; ')}`);
  }
  if (!changed) expect([what, pictureOf(home)]).toEqual([what, pictureOf(before)]);
  if (home.here.wall.room === before.here.wall.room) sameExceptShared(home.there, before.there);
  const again = homeFrom(partsOf(home), { here: home.here.wall.room, base: real.kit.base });
  expect([what, pictureOf(again)]).toEqual([what, pictureOf(home)]);
  frozen(home);
}

/** The home is the step the model has: compared as values, so a failure shows what differs. */
const sameAs = (home: Home, step: string) => expect(JSON.parse(snapshotOf(home))).toEqual(JSON.parse(step));

/** One of the owner's actions. */
export class Act implements fc.AsyncCommand<Model, Real> {
  constructor(readonly move: Move) {}
  check = () => true;
  async run(m: Model, r: Real): Promise<void> {
    const before = r.history.now;
    const done = DOERS[this.move.kind]!(before, this.move.n, r.kit);
    if (!done) return;
    checkAfter(r, { before, done, what: this.toString() });
    if (!done.changed) {
      r.history = { ...r.history, now: done.home }; // nothing to undo, but "press again" is remembered
      return;
    }
    r.history = recorded(r.history, done.home);
    m.steps = [...m.steps, snapshotOf(done.home)].slice(-HISTORY_LIMIT - 1);
    m.undone = [];
  }
  toString = () => `${this.move.kind}(${this.move.n.join(',')})`;
}

export class Undo implements fc.AsyncCommand<Model, Real> {
  check = () => true;
  async run(m: Model, r: Real): Promise<void> {
    r.history = undone(r.history);
    if (m.steps.length > 1) m.undone = [m.steps.pop()!, ...m.undone];
    sameAs(r.history.now, m.steps[m.steps.length - 1]!);
  }
  toString = () => 'undo';
}

export class Redo implements fc.AsyncCommand<Model, Real> {
  check = () => true;
  async run(m: Model, r: Real): Promise<void> {
    r.history = redone(r.history);
    if (m.undone.length) m.steps.push(m.undone.shift()!);
    sameAs(r.history.now, m.steps[m.steps.length - 1]!);
  }
  toString = () => 'redo';
}

/**
 * Undo all the way: the first step undo can reach (the start, in runs this short); redo all the way: the furthest
 * step (now, unless something was undone). The home stays where it was.
 */
export function undoAllAndBack(m: Model, r: Real): void {
  let h = r.history;
  while (h.past.length) h = undone(h);
  sameAs(h.now, m.steps[0]!);
  while (h.future.length) h = redone(h);
  sameAs(h.now, m.undone[m.undone.length - 1] ?? m.steps[m.steps.length - 1]!);
}

export class UndoAll implements fc.AsyncCommand<Model, Real> {
  check = () => true;
  async run(m: Model, r: Real): Promise<void> {
    undoAllAndBack(m, r);
  }
  toString = () => 'undo all the way, then redo all the way';
}

/** Saved through the database and opened again, as after a reload; the run goes on from the reopened home. */
export class SaveReopen implements fc.AsyncCommand<Model, Real> {
  check = () => true;
  async run(_m: Model, r: Real): Promise<void> {
    const now = r.history.now;
    const parts = partsOf(now, r.parts);
    await saveRooms(r.db, r.parts, parts);
    r.parts = await loadRoom(r.db);
    const again = homeFrom(r.parts, { here: now.here.wall.room, base: r.kit.base });
    expect(pictureOf(again)).toEqual(pictureOf(now));
    expect(brokenPromises(again, r.owned)).toEqual([]);
    r.history = { ...r.history, now: frozen(again) };
  }
  toString = () => 'save and reopen';
}

/** A move: one of every kind of action, with the numbers that pick what it is done to. Things' moves come more often. */
export function moveArb(kinds: readonly string[] = Object.keys(DOERS)): fc.Arbitrary<Move> {
  const weighted = kinds.flatMap((k) => (k in THING_MOVES ? [k, k, k] : [k]));
  return fc.record({ kind: fc.constantFrom(...weighted), n: fc.array(fc.nat(9999), { minLength: 8, maxLength: 8 }) });
}

/** Lists of commands: mostly actions, sometimes undo, redo, all the way back, or a save and reopen. */
export function commandsArb(moves: fc.Arbitrary<Move>, maxCommands: number) {
  const command = fc.oneof(
    { weight: 24, arbitrary: moves.map((m) => new Act(m)) },
    { weight: 2, arbitrary: fc.constant(new Undo()) },
    { weight: 1, arbitrary: fc.constant(new Redo()) },
    { weight: 1, arbitrary: fc.constant(new UndoAll()) },
    { weight: 1, arbitrary: fc.constant(new SaveReopen()) },
  );
  return fc.commands([command], { maxCommands, size: 'max' }); // "max": lists of every length up to maxCommands, not the default handful
}

/** A fresh model and real home for one run. */
export function setup(start: { home: Home; kit: Kit; owned: ReadonlySet<string>; db: CollectionDb }): { model: Model; real: Real } {
  return { model: { steps: [snapshotOf(start.home)], undone: [] }, real: { history: started(frozen(start.home)), kit: start.kit, owned: start.owned, db: start.db, parts: [] } };
}

/** A home to run from: the home, how its things are at first, and what the owner has. */
export interface RunFrom {
  home: Home;
  base: Kit['base'];
  owned: ReadonlySet<string>;
}

/**
 * Random runs of commands from one home, each with its own database, checked after every command and, at the end,
 * all the way back to the start. `kinds` are the moves allowed; ROOM_SEED repeats a failing run.
 */
export async function checkRuns(start: RunFrom, { kinds, numRuns, longest }: { kinds?: readonly string[]; numRuns: number; longest: number }): Promise<void> {
  const seed = Number(process.env.ROOM_SEED) || undefined;
  const path = process.env.ROOM_PATH; // with ROOM_SEED: replays exactly the failing run fast-check printed
  await fc.assert(
    fc.asyncProperty(commandsArb(moveArb(kinds), longest), async (cmds) => {
      const db = new CollectionDb(`promises-${crypto.randomUUID()}`);
      let last: { model: Model; real: Real } | null = null;
      try {
        await fc.asyncModelRun(() => (last = setup({ home: start.home, kit: { base: start.base }, owned: start.owned, db })), cmds);
        undoAllAndBack(last!.model, last!.real); // and at the end of every run, all the way back to the start
      } finally {
        await db.delete();
      }
    }),
    { numRuns, ...(seed ? { seed } : {}), ...(seed && path ? { path, endOnFailure: true } : {}) },
  );
}
