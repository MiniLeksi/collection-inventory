// Undo steps (package P6, spec M5 and M6): what a step keeps, turning it back and forward, refusing when another
// device changed what it would turn, and reading steps back from storage.
import { describe, expect, it } from 'vitest';
import { HISTORY_LIMIT } from './history';
import type { RoomPart } from './parts';
import { CHANGED_SINCE, NO_STEPS, redoneSteps, stepOf, stepsFrom, turned, undoneSteps, withStep, type Mine, type Step } from './undoSteps';

const place = (thing: string, x: number, extra: Record<string, unknown> = {}): RoomPart => ({ id: `place:${thing}`, kind: 'place', at: { room: 'lib', on: 'c1:s1', x, pose: 'stand' }, ...extra });
const oak: RoomPart = { id: 'c1', kind: 'bookcase', room: 'lib', x: 0, name: 'Oak' };
const all: Mine = () => true;
const back = { way: 'back' as const, mine: all };
const forward = { way: 'forward' as const, mine: all };
const byId = (parts: readonly RoomPart[] | typeof CHANGED_SINCE) => (parts === CHANGED_SINCE ? parts : Object.fromEntries(parts.map((p) => [p.id, p])));

describe('M5 undo steps', () => {
  it('a step keeps only the parts that changed, as they were and as they are', () => {
    expect(stepOf([oak, place('a', 0)], [oak, place('a', 0)])).toBeNull();
    expect(stepOf([oak, place('a', 0)], [oak, place('a', 4)])).toEqual({ parts: [{ id: 'place:a', before: place('a', 0), after: place('a', 4) }] });
    expect(stepOf([oak], [oak, place('a', 0)])!.parts).toEqual([{ id: 'place:a', after: place('a', 0) }]);
    expect(stepOf([oak, place('a', 0)], [oak])!.parts).toEqual([{ id: 'place:a', before: place('a', 0) }]);
  });

  it('a new step ends redo, and only the last 100 are kept', () => {
    const step = (n: number): Step => ({ parts: [{ id: `place:${n}`, after: place(String(n), n) }] });
    let steps = NO_STEPS;
    for (let n = 0; n <= HISTORY_LIMIT; n++) steps = withStep(steps, step(n));
    expect(steps.past).toHaveLength(HISTORY_LIMIT);
    expect(steps.past[0]).toEqual(step(1));
    const undone = undoneSteps(undoneSteps(steps));
    expect(undone.future).toEqual([step(HISTORY_LIMIT - 1), step(HISTORY_LIMIT)]);
    expect(redoneSteps(undone).future).toEqual([step(HISTORY_LIMIT)]);
    expect(withStep(undone, step(500)).future).toEqual([]);
    expect(undoneSteps(NO_STEPS)).toEqual(NO_STEPS);
    expect(redoneSteps(NO_STEPS)).toEqual(NO_STEPS);
  });

  it('turning back puts back only what the step changed, keeping what another device changed beside it', () => {
    const step = stepOf([oak], [{ ...oak, x: 100 }])!;
    const theirs = { ...oak, x: 100, name: 'Oak by the door', colour: 'black' }; // another device renamed it since
    expect(byId(turned(step, [theirs, place('a', 0)], back))).toEqual(byId([{ ...theirs, x: 0 }, place('a', 0)]));
    expect(byId(turned(step, [{ ...oak, x: 0 }], forward))).toEqual(byId([{ ...oak, x: 100 }]));
  });

  it('a detail cleared by the step comes back, and a detail added goes again', () => {
    const step = stepOf([{ ...oak, width: 900 }], [{ ...oak, shape: 'coffin' }])!;
    expect(turned(step, [{ ...oak, shape: 'coffin' }], back)).toEqual([{ ...oak, width: 900 }]);
    expect(turned(step, [{ ...oak, width: 900 }], forward)).toEqual([{ ...oak, shape: 'coffin' }]);
  });

  it('a part the step made is taken away again, and a part it took away comes back whole', () => {
    const made = stepOf([], [place('a', 0, { note: 'kept' })])!;
    expect(turned(made, [place('a', 0, { note: 'kept' }), oak], back)).toEqual([oak]);
    const gone = stepOf([place('a', 0, { note: 'kept' })], [])!;
    expect(turned(gone, [oak], back)).toEqual([oak, place('a', 0, { note: 'kept' })]);
    expect(turned(gone, [oak, place('a', 0, { note: 'kept' })], forward)).toEqual([oak]);
  });

  it('M6: refuses when another device changed a detail the step would turn, or the part itself', () => {
    const moved = stepOf([place('a', 0)], [place('a', 4)])!;
    expect(turned(moved, [place('a', 40)], back)).toBe(CHANGED_SINCE); // moved again on another device
    expect(turned(moved, [], back)).toBe(CHANGED_SINCE); // put in the box on another device
    expect(turned(moved, [place('a', 0)], forward)).not.toBe(CHANGED_SINCE);
    expect(turned(moved, [place('a', 9)], forward)).toBe(CHANGED_SINCE);
    const made = stepOf([], [place('a', 0)])!;
    expect(turned(made, [place('a', 0, { note: 'theirs' })], back)).toBe(CHANGED_SINCE); // something added to it since
    const gone = stepOf([place('a', 0)], [])!;
    expect(turned(gone, [place('a', 7)], back)).toBe(CHANGED_SINCE); // put back up on another device
  });

  it('M6: refuses when the last change of such a detail came from another device, even with the same value', () => {
    const moved = stepOf([place('a', 0)], [place('a', 4)])!;
    const theirs: Mine = (id, detail) => !(id === 'place:a' && detail === 'at');
    expect(turned(moved, [place('a', 4)], { way: 'back', mine: theirs })).toBe(CHANGED_SINCE);
    const gone = stepOf([place('a', 0)], [])!;
    expect(turned(gone, [], { way: 'back', mine: (_id, detail) => detail !== '_deleted' })).toBe(CHANGED_SINCE);
    const made = stepOf([], [place('a', 0)])!;
    expect(turned(made, [place('a', 0)], { way: 'back', mine: (_id, detail) => detail !== '_deleted' })).toBe(CHANGED_SINCE);
    // The other parts of the step and the details it did not touch do not matter.
    expect(turned(moved, [place('a', 4), oak], { way: 'back', mine: (id) => id === 'place:a' })).not.toBe(CHANGED_SINCE);
  });
});

describe('M5 undo steps read back from storage', () => {
  const good = { past: [{ parts: [{ id: 'place:a', before: place('a', 0), after: place('a', 4) }] }], future: [] };

  it('reads sound steps, also after a trip through JSON', () => {
    expect(stepsFrom(good)).toEqual(good);
    expect(stepsFrom(JSON.parse(JSON.stringify(good)))).toEqual(good);
  });

  it('forgets them all when they are missing, old, damaged or the wrong shape', () => {
    for (const bad of [
      undefined,
      null,
      'steps',
      [],
      { past: [] },
      { past: 'x', future: [] },
      { past: [{ parts: [] }], future: [] },
      { past: [{ parts: [{ id: 'place:a' }] }], future: [] },
      { past: [{ parts: [{ id: 'place:a', after: { id: 'place:b', kind: 'place' } }] }], future: [] },
      { past: [{ parts: [{ id: 'place:a', after: { id: 'place:a', kind: 'shoe' } }] }], future: [] },
      { past: [{ parts: [{ id: 7, after: { id: 7, kind: 'place' } }] }], future: [] },
      { ...good, future: [null] },
    ])
      expect(stepsFrom(bad)).toEqual(NO_STEPS);
  });

  it('keeps at most 100 each way', () => {
    const many = Array.from({ length: 150 }, (_, n) => ({ parts: [{ id: `place:${n}`, after: place(String(n), n) }] }));
    const read = stepsFrom({ past: many, future: many });
    expect(read.past).toHaveLength(HISTORY_LIMIT);
    expect(read.past[HISTORY_LIMIT - 1]).toEqual(many[149]);
    expect(read.future).toHaveLength(HISTORY_LIMIT);
    expect(read.future[0]).toEqual(many[0]);
  });
});
