// The shape of a coffin bookcase, carried over from the prototype's `DRAW.coffin` (furniture.js): narrow at the top and
// the foot, widest at the shoulders, as the rules of its shelves are (coffinHalf). Local coordinates as in woodDrawing.ts.
import { BOOKCASE_FLOOR, coffinHalf, coffinShoulder, type Shape } from '../bookcase';
import { n, rect } from './woodDrawing';

type Point = readonly [number, number];
const polygon = (points: readonly Point[]) => `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z`;

/** Three heights of the coffin, each with its half width: the top, the shoulders and the foot. */
type Half = ReadonlyArray<readonly [y: number, half: number]>;

/** The coffin's measures: `mid` its middle, `half` its half width inside, and the inner and the outer edge of its planks. */
function measures({ w, W, up, rows }: Shape) {
  const top = rows[0]!.top;
  const half = (y: number) => coffinHalf(w, top, y);
  const shoulder = coffinShoulder(top);
  const lid = 70 + up;
  const inner: Half = [lid + 26, shoulder, 806].map((y) => [y, half(y)] as const);
  const outer: Half = [[lid, half(lid) + 26], [shoulder, half(shoulder) + 28], [826, half(826) + 26]];
  return { mid: W / 2, top, half, shoulder, lid, inner, outer };
}
type Measures = ReturnType<typeof measures>;

/** The left side from top to foot, then the right side back up. */
const around = (mid: number, l: Half) => [...l.map(([y, h]): Point => [mid - h, y]), ...l.toReversed().map(([y, h]): Point => [mid + h, y])];

/** The top board with its cross. */
function head({ mid, top, half, lid, outer }: Measures): string {
  const at = outer[0]![1];
  const board = polygon([[mid - at, lid], [mid + at, lid], [mid + half(top), top - 8], [mid - half(top), top - 8]]);
  return `${board}M${mid - 3} ${lid - 36}h6v9h9v6h-9v21h-6v-21h-9v-6h9Z`;
}

/** The buttons of the lining, in rows, every other row shifted. */
function lining({ mid, top, half }: Measures): string {
  const dot = (x: number, y: number) => `M${n(x)} ${n(y)}h.1`;
  let dots = '';
  for (let y = top + 22, row = 0; y < 800; y += 34, row++)
    for (let x = row % 2 ? 24 : 0; x < half(y) - 16; x += 48) dots += dot(mid + x, y) + (x ? dot(mid - x, y) : '');
  return dots;
}

/** One side's plank between two of the three heights. */
function plank({ mid, inner, outer }: Measures, side: -1 | 1, [a, b]: readonly [number, number]): string {
  const at = ([y, h]: readonly [number, number]): Point => [mid + side * h, y];
  return polygon([at(outer[a]!), at(outer[b]!), at(inner[b]!), at(inner[a]!)]);
}

/** The shadow along the inside of one side. */
function shade({ mid, inner }: Measures, side: -1 | 1): string {
  const [head, shoulder, foot] = inner as [Half[number], Half[number], Half[number]];
  const at = ([y, h]: Half[number], less = 0): Point => [mid + side * (h - less), y];
  return polygon([at(head), at(shoulder), at(foot), at(foot, 9), at(shoulder, 9), at(head, 7)]);
}

/** The crown, the back and the sides, in the layers of woodDrawing's `frame`. */
export function coffinFrame(shape: Shape): string[] {
  const m = measures(shape);
  const { mid, top, half, shoulder, inner, outer } = m;
  const joint = (side: -1 | 1) => `M${n(mid + side * outer[1]![1])} ${n(shoulder)}L${n(mid + side * inner[1]![1])} ${n(shoulder)}`;
  const sides = [-1, 1] as const;
  return [
    polygon(around(mid, outer)),
    head(m),
    sides.map(joint).join(''),
    polygon([[mid - half(top - 8), top - 8], [mid + half(top - 8), top - 8], [mid + half(shoulder), shoulder], [mid + half(806), 806], [mid - half(806), 806], [mid - half(shoulder), shoulder]]),
    lining(m),
    sides.map((s) => shade(m, s)).join(''),
    sides.flatMap((s) => [plank(m, s, [0, 1]), plank(m, s, [1, 2])]).join(''),
  ];
}

/** Where a shelf of a coffin is drawn from and to: from side to side at its height. */
export function coffinShelf({ w, W, rows }: Shape, y: number): readonly [number, number] {
  const half = coffinHalf(w, rows[0]!.top, y);
  return [W / 2 - half, W / 2 + half];
}

/** The two feet, where a bookcase has its plinth. */
export function coffinFeet({ w, W, rows }: Shape): string {
  const half = coffinHalf(w, rows[0]!.top, BOOKCASE_FLOOR);
  const [left, right] = [W / 2 - half, W / 2 + half];
  return rect([left - 34, left + 40], [BOOKCASE_FLOOR, 826]) + rect([right - 40, right + 34], [BOOKCASE_FLOOR, 826]);
}
