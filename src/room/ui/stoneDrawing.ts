// A stone bookcase, carried over from the prototype's `DRAW.stone` (furniture.js): a tomb wall with a gable and a cross,
// and a round arch over every niche. Local coordinates as in woodDrawing.ts.
import { BOOKCASE_FLOOR, SIDE, type PlacedRow, type Shape } from '../bookcase';
import { n, polygon, rect } from './paths';

/** The niches of a row: the stretches between its ends and the dividers standing through it. */
function niches({ w, dividers }: Shape, row: PlacedRow, j: number): Array<readonly [number, number]> {
  const through = dividers.filter((d) => d.topRow <= j && j <= d.bottomRow).toSorted((a, b) => a.x - b.x);
  const from = [row.left, ...through.map((d) => d.x + d.thickness)];
  const to = [...through.map((d) => d.x), w - row.right];
  return from.map((a, i) => [SIDE + a + 4, SIDE + to[i]! - 4] as const).filter(([a, b]) => b - a > 24);
}

function arch({ top, y, height }: PlacedRow, [a, b]: readonly [number, number]): string {
  const spring = n(top + Math.min((b - a) / 2, height * 0.62) + 5);
  const crown = n(top + 5);
  return `M${n(a)} ${y}V${spring}Q${n(a)} ${crown} ${n((a + b) / 2)} ${crown}Q${n(b)} ${crown} ${n(b)} ${spring}V${y}`;
}

/** The joints between the stones of both sides, every other course with an upright one. */
function joints({ W, up }: Shape): string {
  let lines = '';
  for (let y = 176 + up, course = 0; y < 800; y += 46, course++)
    lines += `M24 ${y}H50M${W - 50} ${y}H${W - 24}${course % 2 ? `M37 ${y}v46M${W - 37} ${y}v46` : ''}`;
  return lines;
}

/** The gable, the back and the sides, in the layers of woodDrawing's `frame`. */
export function stoneFrame(shape: Shape): string[] {
  const { W, up, rows } = shape;
  const mid = W / 2;
  const eave = (mid - 20) * 0.78;
  const cross = `M${mid - 3} ${34 + up}h6v8h8v6h-8v16h-6v-16h-8v-6h8Z`;
  return [
    `M24 812V${124 + up}H${W - 24}V812Z`,
    polygon([[20, 122 + up], [mid, 58 + up], [W - 20, 122 + up]]) + rect([12, W - 12], [120 + up, 136 + up]) + cross,
    `${joints(shape)}M${n(mid - eave)} ${114 + up}L${mid} ${70 + up}L${n(mid + eave)} ${114 + up}`,
    rect([50, W - 50], [142 + up, 806]),
    rows.flatMap((row, j) => niches(shape, row, j).map((niche) => arch(row, niche))).join(''),
    rect([50, SIDE], [142 + up, 806]) + rect([W - SIDE, W - 50], [142 + up, 806]),
    rect([24, 29], [140 + up, BOOKCASE_FLOOR]) + rect([W - 50, W - 47], [140 + up, BOOKCASE_FLOOR]),
  ];
}

/** The two steps under it, where a wooden bookcase has its plinth. */
export const stoneFeet = ({ W }: Shape) => rect([16, W - 16], [806, 816]) + rect([8, W - 8], [816, 826]);
