// What a press on a book means (spec M9, M11 and M12): a click, a drag, walking the wall, or a drag that is stopped.
import { describe, expect, it } from 'vitest';
import { HOLD_MS, IDLE, MOUSE_SLOP, next, TOUCH_SLOP, type Effect, type Gesture, type Input } from './gesture';

const at = (x: number, y = 0) => ({ x, y });
const down = (pointer = 1, touch = false, id: string | null = 'b1'): Input => ({ type: 'down', pointer, touch, id, at: at(100, 50) });
const move = (x: number, pointer = 1): Input => ({ type: 'move', pointer, at: at(100 + x, 50) });

/** Runs the inputs from idle; the gesture at the end and every effect that was not 'none'. */
function run(...inputs: Input[]): { gesture: Gesture; effects: Effect[] } {
  let gesture: Gesture = IDLE;
  const effects: Effect[] = [];
  for (const input of inputs) {
    const r = next(gesture, input);
    gesture = r.gesture;
    if (r.effect.kind !== 'none') effects.push(r.effect);
  }
  return { gesture, effects };
}

describe('a press on a book', () => {
  it('uses the approved prototype’s numbers: 6 px for the mouse, 9 px for a finger, a rest of 300 ms', () => {
    expect([MOUSE_SLOP, TOUCH_SLOP, HOLD_MS]).toEqual([6, 9, 300]);
  });

  it('M9: pressed and let go without moving is a click: nothing is picked up, the browser opens the details', () => {
    expect(run(down(), move(2), { type: 'up', pointer: 1 })).toEqual({ gesture: IDLE, effects: [] });
  });

  it(`M9: the mouse picks the book up once it has moved ${MOUSE_SLOP} pixels, not before`, () => {
    expect(run(down(), move(MOUSE_SLOP - 0.5)).effects).toEqual([]);
    expect(run(down(), move(MOUSE_SLOP)).effects).toEqual([{ kind: 'pick', id: 'b1', from: at(100, 50), at: at(100 + MOUSE_SLOP, 50) }]);
  });

  it('M9: a picked-up book follows the pointer and is let go where the pointer is let go', () => {
    const r = run(down(), move(10), move(40), move(80), { type: 'up', pointer: 1 });
    expect(r.effects.slice(1)).toEqual([{ kind: 'follow', at: at(140, 50) }, { kind: 'follow', at: at(180, 50) }, { kind: 'drop', id: 'b1' }]);
    expect(r.gesture).toEqual(IDLE);
  });

  it('M9: resting the mouse does not pick anything up; only moving does', () => {
    expect(run(down(), { type: 'held', pointer: 1 }).gesture.kind).toBe('pressed');
  });

  it('M11: a finger that moves before it has rested is walking the wall: nothing is picked up, then or later', () => {
    const r = run(down(1, true), move(TOUCH_SLOP), { type: 'held', pointer: 1 }, move(60), { type: 'up', pointer: 1 });
    expect(r).toEqual({ gesture: IDLE, effects: [] });
  });

  it(`M11: a finger resting ${HOLD_MS} ms picks the book up where it rests (a small wobble allowed), then it follows the finger`, () => {
    const r = run(down(1, true), move(TOUCH_SLOP - 1), { type: 'held', pointer: 1 }, move(50), { type: 'up', pointer: 1 });
    expect(r.effects).toEqual([{ kind: 'pick', id: 'b1', from: at(100, 50), at: at(100, 50) }, { kind: 'follow', at: at(150, 50) }, { kind: 'drop', id: 'b1' }]);
  });

  it('M12: a second finger puts the book back and saves nothing; while only pressed it simply ends the press', () => {
    expect(run(down(1, true), { type: 'held', pointer: 1 }, down(2, true), { type: 'up', pointer: 1 }).effects.slice(1)).toEqual([{ kind: 'cancel' }]);
    expect(run(down(1, true), down(2, true), { type: 'held', pointer: 1 }, { type: 'up', pointer: 1 })).toEqual({ gesture: IDLE, effects: [] });
  });

  it('M12: stopped (Esc, the browser took the pointer, the window lost the focus, the room changed), it is put back', () => {
    expect(run(down(), move(20), { type: 'stop' }, { type: 'up', pointer: 1 }).effects.slice(1)).toEqual([{ kind: 'cancel' }]);
    expect(run(down(), { type: 'stop' }, move(20), { type: 'up', pointer: 1 })).toEqual({ gesture: IDLE, effects: [] });
    expect(run({ type: 'stop' })).toEqual({ gesture: IDLE, effects: [] });
  });

  it('another pointer moving or letting go changes nothing; a press beside the books is not a press on one', () => {
    const r = run(down(), move(20), move(90, 2), { type: 'up', pointer: 2 }, { type: 'held', pointer: 2 });
    expect(r.gesture).toEqual({ kind: 'carrying', pointer: 1, id: 'b1', at: at(120, 50) });
    expect(r.effects).toHaveLength(1);
    expect(run(down(1, false, null), move(50), { type: 'up', pointer: 1 })).toEqual({ gesture: IDLE, effects: [] });
  });
});
