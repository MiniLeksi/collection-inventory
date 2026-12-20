// What a press on a book means (package P6 stage 2, spec M9, M11 and M12; the prototype's `grab`, `drag`, `drop` and
// `quit`). Pure: pointer events in, the gesture and what to do out, so every case can be tested without a screen.
// The mouse picks a book up once it moves a few pixels; a finger must rest on it first, or it is walking the wall.

/** A place on the screen, in CSS pixels. */
export interface Point {
  x: number;
  y: number;
}

/** How far the mouse (or a pen) moves before a press becomes a drag; a finger may wobble a little more. */
export const MOUSE_SLOP = 6;
export const TOUCH_SLOP = 9;
/** How long a finger rests on a book to pick it up, in milliseconds. */
export const HOLD_MS = 300;

export type Gesture =
  | { kind: 'idle' }
  /** Pressed on a book, not moved yet: let go, it is a click. A finger waits HOLD_MS before it picks the book up. */
  | { kind: 'pressed'; pointer: number; touch: boolean; id: string; from: Point }
  | { kind: 'carrying'; pointer: number; id: string; at: Point };

export type Input =
  | { type: 'down'; pointer: number; touch: boolean; id: string | null; at: Point }
  | { type: 'move'; pointer: number; at: Point }
  /** The finger has rested HOLD_MS (a timer started at 'down'). */
  | { type: 'held'; pointer: number }
  | { type: 'up'; pointer: number }
  /** The browser took the pointer, Esc, the window lost the focus, or the room changed. */
  | { type: 'stop' };

/** What to do: pick up (pressed at `from`, the pointer now at `at`), follow the pointer, let go (save), put back (save nothing). */
export type Effect = { kind: 'none' } | { kind: 'pick'; id: string; from: Point; at: Point } | { kind: 'follow'; at: Point } | { kind: 'drop'; id: string } | { kind: 'cancel' };

export const IDLE: Gesture = { kind: 'idle' };
const NONE: Effect = { kind: 'none' };
const stay = (gesture: Gesture) => ({ gesture, effect: NONE });

const far = (a: Point, b: Point, slop: number) => Math.hypot(a.x - b.x, a.y - b.y) >= slop;

/** The next gesture after an input, and what to do about it. */
export function next(g: Gesture, input: Input): { gesture: Gesture; effect: Effect } {
  if (input.type === 'stop') return { gesture: IDLE, effect: g.kind === 'carrying' ? { kind: 'cancel' } : NONE };
  if (input.type === 'down') return downed(g, input);
  if (g.kind === 'idle' || input.pointer !== g.pointer) return stay(g);
  if (input.type === 'up') return { gesture: IDLE, effect: g.kind === 'carrying' ? { kind: 'drop', id: g.id } : NONE };
  if (g.kind === 'carrying') return input.type === 'move' ? { gesture: { ...g, at: input.at }, effect: { kind: 'follow', at: input.at } } : stay(g);
  return pressed(g, input);
}

/** A second pointer (another finger) stops whatever was going on; a first one on a book presses it. */
function downed(g: Gesture, input: Extract<Input, { type: 'down' }>) {
  if (g.kind !== 'idle') return { gesture: IDLE, effect: g.kind === 'carrying' ? ({ kind: 'cancel' } as const) : NONE };
  if (!input.id) return stay(IDLE);
  return stay({ kind: 'pressed', pointer: input.pointer, touch: input.touch, id: input.id, from: input.at });
}

function pressed(g: Extract<Gesture, { kind: 'pressed' }>, input: Extract<Input, { type: 'move' | 'held' }>) {
  const pick = (at: Point) => ({ gesture: { kind: 'carrying', pointer: g.pointer, id: g.id, at } as Gesture, effect: { kind: 'pick', id: g.id, from: g.from, at } as Effect });
  if (input.type === 'held') return g.touch ? pick(g.from) : stay(g);
  if (!far(input.at, g.from, g.touch ? TOUCH_SLOP : MOUSE_SLOP)) return stay(g);
  // A finger that moves before it has rested is walking along the wall: the browser scrolls, the book stays.
  return g.touch ? stay(IDLE) : pick(input.at);
}
