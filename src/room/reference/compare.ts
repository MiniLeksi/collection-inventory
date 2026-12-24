// Test helpers only (package P4b): doing the same thing on both sides, the approved prototype and the new room
// rules, and comparing what comes out: where everything stands, what is in the box, and the sentence.
import { expect } from 'vitest';
import type { RoomState } from '../actions';
import { Placer, STANDING } from '../place';
import { posed, type Spots } from '../things';
import { isBridge, onTop, type Layout } from '../support';
import { ours, type Prototype } from './prototype';
import { DROP_POSES, everyAction, json1, numbers, posedP, randomStep, type Drop, type Step } from './steps';

/* eslint-disable @typescript-eslint/no-explicit-any -- the prototype is untyped JavaScript */
type Any = any;

/**
 * One drop, the heart of dragging, compared without changing the rooms: the thing (with what lies on it) taken up
 * and put down. Both sides must put it in the same place, or both refuse for the same reason.
 */
export function compareDrop(proto: Prototype, R: (n: number) => number) {
  const c = proto.c;
  const P = c.state.P;
  const placed = Object.keys(P);
  const id = (R(3) ? placed : c.state.box)[R(R(3) ? placed.length : c.state.box.length)];
  if (!id) return;
  const carried = P[id] ? c.tower(P, id) : [id];
  const targets = [...c.boards().map((b: Any) => b.id), ...placed.filter((k) => !carried.includes(k))];
  const on = targets[R(targets.length)];
  const x = P[on] ? R(90) - 40 : R(500) - 60;
  compareDropAt(proto, { id, on, x, reach: [1e4, 0, 40, 8][R(4)]!, pick: DROP_POSES[R(DROP_POSES.length)] ?? null });
}

/** Both sides take the thing up (or find it in the box): the rooms without it, and the pose to drop it in. */
export function takenUp(proto: Prototype, { id, pick }: Pick<Drop, 'id' | 'pick'>) {
  const c = proto.c;
  const P = c.state.P;
  const { L, spots } = ours(proto);
  const placer = new Placer(L);
  const say = c.state.say;
  const theirs = P[id] ? c.take(P, [id]) : P;
  c.state.say = say; // taking alone says nothing
  const mine = P[id] ? placer.take(spots, [id]).spots : spots;
  const [theirsHow, how] = pick ?? [P[id] ? posedP(P[id]) : { p: 'stand' }, spots[id] ? posed(spots[id]!) : STANDING];
  return { placer, theirs, mine, theirsHow, how, theirsUp: P[id] ? c.up : {} }; // the prototype's `up` is stale for a thing from the box
}

/** One drop, exactly as given, compared on both sides. */
export function compareDropAt(proto: Prototype, drop: Drop) {
  const c = proto.c;
  const { id, on, x, reach } = drop;
  const t = takenUp(proto, drop);
  expect(!!t.mine).toBe(!!t.theirs);
  if (!t.theirs) return;
  c.why = '';
  const theirs = c.put(t.theirs, id, t.theirsHow, on, x, t.theirsUp, reach);
  const mine = t.placer.put(t.mine!, { id, how: t.how, on: ours(proto).ids.get(on) ?? on, x, up: t.placer.up, reach });
  const other = theirs && ours(proto, theirs).spots;
  if (newlyShared(t.placer.L, t.mine!, [mine, other])) return;
  const what = { id, on, x, reach, how: t.how };
  expect({ ...what, ...apart(mine, other), why: t.placer.why }).toEqual({ ...what, ...apart(other, mine), why: c.why });
}

/** Each thing with two or more side by side on it, with who they are. */
const shared = (L: Layout, spots: Spots) =>
  Object.keys(spots).flatMap((k) => {
    const on = onTop(spots, k).filter((q) => !isBridge(L, spots, q));
    return on.length > 1 ? [`${k}: ${on.toSorted().join(' ')}`] : [];
  });

/**
 * True when either side has put things side by side on one that did not hold them so before. There the app does more
 * than the prototype, at the owner's wish (B-048, decision 197): sideBySide.test.ts and the promises check it instead.
 */
export function newlyShared(L: Layout, before: Spots, after: ReadonlyArray<Spots | null>): boolean {
  const was = new Set(shared(L, before));
  return after.some((spots) => spots && shared(L, spots).some((k) => !was.has(k)));
}

/** The things where `a` differs from `b`, and the order of all of them: enough to see a difference at a glance. */
export function apart(a: Spots | null, b: Spots | null) {
  if (!a) return { apart: null, order: null };
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b ?? {})])];
  return { apart: Object.fromEntries(keys.filter((k) => json1(a[k]) !== json1(b?.[k])).map((k) => [k, a[k] ?? null])), order: Object.keys(a).join(' ') };
}

/** Does one step on both sides and compares the rooms, the box and the sentence. Returns our room after it. */
export function compareStep(proto: Prototype, state: RoomState, { step, t }: { step: Step; t: number }): { state: RoomState; said: boolean; beside?: boolean } {
  const c = proto.c;
  const { L } = ours(proto);
  const before = c.state.say;
  const was = c.state;
  step.theirs();
  const got = step.mine(L, state);
  if (newlyShared(L, state.spots, [got.state.spots, ours(proto).spots])) {
    c.state = was; // not taken, on either side
    return { state, said: false, beside: true };
  }
  const theirs = { spots: Object.entries(ours(proto).spots), box: c.state.box, looks: c.state.look, say: c.state.say };
  const mine = { spots: Object.entries(got.state.spots), box: got.state.box, looks: got.state.looks, say: got.say || before };
  // Compared as text first, as that is fast; the slower deep comparison shows the difference.
  if (JSON.stringify(mine) !== JSON.stringify(theirs)) expect({ t, what: step.what, ...mine }, `step ${t}: ${step.what}`).toEqual({ t, what: step.what, ...theirs });
  return { state: { ...got.state, spots: ours(proto).spots }, said: !!got.say }; // the same object order for the next step
}

/** What things really fill (a leaning book its full height) and where each row ends, on both sides. */
export function compareMeasures(proto: Prototype) {
  const c = proto.c;
  const P = c.state.P;
  const { L, spots, ids } = ours(proto);
  const placer = new Placer(L);
  for (const k of Object.keys(P)) expect([k, placer.solid(spots, k)]).toEqual([k, c.solid(P, k)]);
  for (const b of c.boards()) expect([b.id, placer.end(spots, L.board(ids.get(b.id) ?? b.id)!)]).toEqual([b.id, c.end(P, b)]);
}

/** Runs `steps` random actions on both sides, comparing after each, with two drops compared before each. */
export function lockstep(proto: Prototype, { steps, seed }: { steps: number; seed: number }) {
  const R = numbers(seed);
  const c = proto.c;
  let state: RoomState = { spots: ours(proto).spots, box: [...c.state.box], looks: { ...c.state.look } };
  let [said, beside] = [0, 0];
  let again: Step | null = null;
  for (let t = 0; t < steps; t++) {
    const v = c.view();
    const step: Step | null = again && R(3) ? again : randomStep(proto, R, (v.x0 + v.x1) / 2);
    again = step && /^(nudge|lean)/.test(step.what) ? step : null; // pressed again: to go past, or to lean further
    if (!step) continue;
    compareDrop(proto, R);
    compareDrop(proto, R);
    const r = compareStep(proto, state, { step, t });
    state = r.state;
    if (r.said) said++;
    if (r.beside) beside++;
    compareMeasures(proto);
  }
  expect(beside).toBeLessThan(steps * 0.05); // nearly every step was really compared
  return said;
}

/** Tries every action on every thing standing on these boards, each run from the same room, comparing every step. */
export function everyActionOn(proto: Prototype, boards: readonly string[], actions: typeof everyAction = everyAction) {
  const c = proto.c;
  const start = { ...c.state, P: { ...c.state.P }, box: [...c.state.box] };
  const here = Object.keys(start.P).filter((k) => boards.includes(c.root(start.P, start.P[k].s)[0]));
  const reset = () => {
    c.save({ look: start.look }, ''); // the prototype keeps its looks outside its state too; saving sets them
    c.state = { ...start, P: { ...start.P }, box: [...start.box] };
    c.push = '';
  };
  let n = 0;
  for (const id of here) {
    reset();
    for (const run of actions(proto, { id, boards })) {
      reset();
      let state: RoomState = { spots: ours(proto).spots, box: [...c.state.box], looks: { ...c.state.look } };
      for (const step of run) state = compareStep(proto, state, { step, t: n++ }).state;
    }
  }
  c.state = start;
  return n;
}

