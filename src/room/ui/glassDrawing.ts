// A glass cabinet, carried over from the prototype's `DRAW.glass`, `lightsOf` and `panesOf` (furniture.js): a dark metal
// frame with a pointed top, candlelight in every row behind the things, and two doors in front of them (spec W15, W16).
import { SIDE, type Shape } from '../bookcase';
import { n, rect } from './paths';

/** A flat arch of the crown, `w` wide from x. */
const arch = (x: number, { w, up }: { w: number; up: number }) =>
  `M${n(x)} ${124 + up}Q${n(x + w * 0.08)} ${98 + up} ${n(x + w / 2)} ${88 + up}Q${n(x + w * 0.92)} ${98 + up} ${n(x + w)} ${124 + up}`;

/** The upright lines of the back. */
function lines({ W, up }: Shape): string {
  let all = '';
  for (let x = 90; x < W - 80; x += 74) all += `M${x} ${150 + up}V800`;
  return all;
}

/** The outline, from the left foot over the pointed top to the right foot. */
function outline({ W, up }: Shape): string {
  const mid = W / 2;
  const slope = (mid - 50) * 0.32;
  const point = `Q${n(mid - slope)} ${112 + up} ${mid} ${52 + up}Q${n(mid + slope)} ${112 + up} ${W - 50} ${120 + up}`;
  return `M24 812V${146 + up}Q26 ${124 + up} 50 ${120 + up}${point}Q${W - 26} ${124 + up} ${W - 24} ${146 + up}V812Z`;
}

/** The crown, the back and the sides, in the layers of woodDrawing's `frame`. */
export function glassFrame(shape: Shape): string[] {
  const { W, up, rows } = shape;
  const mid = W / 2;
  const side = Math.max(0, (mid - 170) / 2);
  const last = rows.at(-1)!;
  return [
    outline(shape),
    `M${n(mid - 9)} ${62 + up}L${mid} ${34 + up}L${n(mid + 9)} ${62 + up}L${mid} ${74 + up}Z${rect([40, W - 40], [134 + up, 142 + up])}`,
    side > 50 ? arch(62, { w: side, up }) + arch(W - 62 - side, { w: side, up }) : '',
    rect([50, W - 50], [142 + up, 806]),
    lines(shape),
    rect([50, 58], [142 + up, 806]) + rect([W - 58, W - 50], [142 + up, 806]),
    rect([26, 32], [148 + up, 812]) + rect([W - 32, W - 26], [148 + up, 812]) + rect([50, W - 50], [last.y, last.y + last.thickness]),
  ];
}

/** The glass shelves: a bright front edge, then the pane under it. The lowest one is part of the frame. */
export function glassShelves({ rows }: Shape, ends: ReadonlyArray<readonly [number, number]>): [string, string] {
  const above = rows.slice(0, -1);
  return [
    above.map((r, j) => rect(ends[j]!, [r.y, r.y + Math.min(4, r.thickness / 3)])).join(''),
    above.map((r, j) => rect(ends[j]!, [r.y, r.y + r.thickness])).join(''),
  ];
}

export interface Pane {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The light of every row, from its top down. */
export function lightsOf({ W, rows }: Shape): Pane[] {
  return rows.map((r, j) => {
    const [left, right] = [r.left ? SIDE + r.left : 52, r.right ? SIDE + r.right : 52];
    const higher = j === 0 ? 4 : 0;
    return { left, top: r.top - higher, width: W - left - right, height: r.height + higher };
  });
}

/** The two doors, left and right, closed. */
export function doorsOf({ W, up }: Shape): [Pane, Pane] {
  const door = { top: 142 + up, width: (W - 100) / 2, height: 664 - up };
  return [{ ...door, left: 50 }, { ...door, left: 50 + door.width }];
}
