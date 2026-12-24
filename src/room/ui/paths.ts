// The small words the bookcase drawings are written in (woodDrawing.ts and one file for each other kind).

export const n = (v: number) => +v.toFixed(1);
type Pair = readonly [number, number];

/** A rectangle from its left and right edges, and its top and bottom. */
export const rect = ([a, b]: Pair, [y, z]: Pair) => `M${n(a)} ${n(y)}H${n(b)}V${n(z)}H${n(a)}Z`;

export const polygon = (points: readonly Pair[]) => `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z`;
