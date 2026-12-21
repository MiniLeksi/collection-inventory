// How the Choir's wheel turns (package P11a, spec CH5 and CH6; the prototype's choir.js). Pure numbers, no screen.
// Where the wheel stands is `at`: a number of places along the order. Standing still it is a whole place and a half,
// j + 0.5, which puts the CD in place j left of the pole and the one in place j + 1 right of it, the two facing you.
// The two in front open OPEN degrees each way; the others share what is left of the circle behind them.

/** How far the two in front are opened, in degrees. */
export const OPEN = 66;

/** How far place i is from the front, in places: -0.5 and 0.5 are the two in front, and it is never more than N / 2 away. */
export function fromFront(i: number, at: number, N: number): number {
  return ((((i - at + N / 2) % N) + N) % N) - N / 2;
}

/** The angle round the pole, in degrees, of a CD u places from the front: 0 points at you, 180 away. */
export function angleOf(u: number, N: number): number {
  if (Math.abs(u) <= 0.5 || N < 3) return u * 2 * OPEN;
  return Math.sign(u) * (OPEN + ((Math.abs(u) - 0.5) * (180 - OPEN)) / (N / 2 - 0.5));
}

/** One CD on the wheel at this moment: its angle, whether it is one of the two in front (only those take a click), and how dark. */
export function spokeAt(u: number, N: number): { angle: number; near: boolean; dark: number } {
  const far = Math.abs(u);
  const near = far < 0.9;
  return { angle: angleOf(u, N), near, dark: near ? 0 : Math.min(0.82, 0.3 + (0.55 * far) / (N / 2)) };
}

/** Where the wheel stands still nearest below `to`: one CD left of the pole and one right. */
export const settled = (to: number): number => Math.floor(to) + 0.5;

/** One CD on (d = 1) or back (d = -1) from where it is going. */
export const stepped = (to: number, d: number): number => settled(to) + d;

const place = (j: number, N: number) => ((j % N) + N) % N;

/** The two facing you, left then right, when the wheel stands at `at` (one when only one CD is on it). */
export function frontTwo(order: readonly string[], at: number): string[] {
  const N = order.length;
  if (!N) return [];
  const j = Math.floor(at);
  return [...new Set([order[place(j, N)]!, order[place(j + 1, N)]!])];
}

/**
 * Where to stop so this CD faces you, turning the short way: it comes in on the left when it was to the left (back
 * along the order), on the right when it was to the right. When it is in front already the wheel only settles.
 */
export function turnedTo(order: readonly string[], to: number, id: string): number {
  const i = order.indexOf(id);
  if (i < 0) return to;
  const u = fromFront(i, to, order.length);
  return Math.round(to + u + (u > 0 ? -0.5 : 0.5) - 0.5) + 0.5;
}

/** One scroll of the mouse wheel, in places: about a CD per 100 pixels, at most one and a half at a time. */
export function spun({ dx, dy, mode }: { dx: number; dy: number; mode: number }): number {
  const d = Math.abs(dy) > Math.abs(dx) ? dy : dx;
  const px = d * (mode === 1 ? 33 : mode === 2 ? 400 : 1);
  return Math.max(-1.5, Math.min(1.5, px / 100));
}
