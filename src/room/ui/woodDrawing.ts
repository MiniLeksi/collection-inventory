// The drawing of one bookcase, carried over from the prototype's `artOf`: wood here, a coffin's own shape in
// coffinDrawing.ts. Glass and stone are still drawn as wood in their own colours (their shape is the same). Local coordinates: x from the bookcase's left edge, y the room's own y.
import { SIDE, type Shape } from '../bookcase';
import { coffinFeet, coffinFrame, coffinShelf } from './coffinDrawing';

export interface Piece {
  d: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  strokeLinecap?: 'round';
}

// The approved colours of each kind of bookcase, in the order of the drawing's layers.
const COLOURS = {
  wood: ['#2c2022', '#473335', '#191213', '#0d0b0d', '#1f1a1d', '#1c1416', '#473335', '#4a3638', '#1c1416', '#3a292b', '#4a3638', '#1c1416', '#634a4c'],
  glass: ['#17161b', '#34323a', '#8a7758', '#0e1216', '#1a2127', '#1d232a', '#34323a', '#6f8088', '#232d33', '#232127', '#3a454b', '#59666c', '#8fa0a8'],
  stone: ['#37323a', '#4b464e', '#25212a', '#100e12', '#2a262d', '#1b181d', '#49444c', '#57515a', '#17141a', '#423d45', '#4b464e', '#1f1b22', '#6a636c'],
  coffin: ['#1e1517', '#3f2b2c', '#140d0e', '#2c0f13', '#5f2027', '#17080a', '#39282a', '#4a3638', '#120709', '#2a1c1d', '#4a3638', '#1c1416', '#634a4c'],
} as const;
export type BookcaseLook = keyof typeof COLOURS;

export const n = (v: number) => +v.toFixed(1);
/** A rectangle from its left and right edges, and its top and bottom. */
export const rect = ([a, b]: readonly [number, number], [y, z]: readonly [number, number]) => `M${n(a)} ${n(y)}H${n(b)}V${n(z)}H${n(a)}Z`;

/** The gothic arches behind the top row. */
function arches(shape: Shape, W: number): string {
  const top = shape.rows[0]!;
  const count = Math.max(1, Math.round(shape.w / 175));
  const width = (W - 116) / count;
  const spring = n(top.y - top.height * 0.5526);
  const point = n(spring - top.height * 0.421);
  return Array.from({ length: count }, (_, i) => {
    const x = 58 + i * width;
    return `M${n(x)} ${top.y}V${spring}Q${n(x + width / 2)} ${point} ${n(x + width)} ${spring}V${top.y}`;
  }).join('');
}

/** The crown, the back and the sides. */
function frame(shape: Shape): string[] {
  const { W, up } = shape;
  const mid = W / 2;
  const q = 56 + (mid - 56) * 0.4158;
  const crest = `Q${n(q)} ${112 + up} ${mid} ${64 + up}Q${n(W - q)} ${112 + up} ${W - 56} ${120 + up}`;
  return [
    `M24 812V${150 + up}L56 ${120 + up}${crest}L${W - 24} ${150 + up}V812Z`,
    `M56 ${120 + up}${crest}L${W - 60} ${134 + up}H60ZM${n(mid - 12.7)} ${64 + up}L${mid} ${34 + up}L${n(mid + 12.7)} ${64 + up}L${mid} ${72 + up}Z`,
    W < 480 ? '' : `M117.3 ${126 + up}q35 -18 73.2 -6M${n(W - 190.5)} ${120 + up}q38.2 -12 73.2 6`,
    rect([50, W - 50], [142 + up, 806]),
    arches(shape, W),
    rect([50, SIDE], [142 + up, 806]) + rect([W - SIDE, W - 50], [142 + up, 806]),
    rect([28, 40], [150 + up, 812]) + rect([W - 40, W - 28], [150 + up, 812]),
  ];
}

/** The boards of the rows, their edges, and the plinth. */
function boards(shape: Shape): string[] {
  const { W, rows } = shape;
  const ends = rows.map((r) => (shape.coffin ? coffinShelf(shape, r.y) : ([r.left ? SIDE + r.left : 50, r.right ? W - SIDE - r.right : W - 50] as const)));
  const last = rows.length - 1;
  return [
    rows.map((r, j) => rect(ends[j]!, [r.y, r.y + r.thickness - (j === last ? 0 : 2)])).join(''),
    rows.slice(0, -1).map((r, j) => rect(ends[j]!, [r.y + r.thickness - 2, r.y + r.thickness + 4])).join(''),
    shape.coffin ? coffinFeet(shape) : `M16 812H${W - 16}V826H16Z`,
  ];
}

function dividers(shape: Shape): string[] {
  const all = shape.dividers.map((d) => {
    const top = d.topRow === 0 && d.height === undefined && !shape.coffin ? d.top - 6 : d.top;
    return { a: SIDE + d.x, b: SIDE + d.x + d.thickness, y: top, z: shape.rows[d.bottomRow]!.y };
  });
  return [
    all.map((d) => rect([d.a, d.b], [d.y, d.z])).join(''),
    all.map((d) => rect([d.b - Math.min(4, (d.b - d.a) * 0.3), d.b], [d.y, d.z]) + rect([d.a, d.b], [d.z - 3, d.z])).join(''),
    all.map((d) => rect([d.a, d.a + 2], [d.y, d.z]) + rect([d.a, d.b], [d.y, d.y + 2])).join(''),
  ];
}

/** The pieces of a bookcase, back to front. */
export function woodDrawing(shape: Shape, look: BookcaseLook = 'wood'): Piece[] {
  const colours = COLOURS[look] ?? COLOURS.wood;
  return [...(shape.coffin ? coffinFrame(shape) : frame(shape)), ...boards(shape), ...dividers(shape)].flatMap((d, i): Piece[] => {
    if (!d) return [];
    const colour = colours[i]!;
    // Two layers are lines, not areas: the carving on the crown and the arches (a coffin's joints and lining).
    if (i === 2) return [{ d, fill: 'none', stroke: colour, strokeWidth: 4 }];
    if (i === 4) return [{ d, fill: 'none', stroke: colour, strokeWidth: 3, strokeLinecap: 'round' }];
    return [{ d, fill: colour }];
  });
}
