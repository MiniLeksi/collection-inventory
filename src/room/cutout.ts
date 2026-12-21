// Cutting a picture along its shape, for a sticker of your own (spec DP1; carried over from the prototype's cutOut).
// See-through parts stay see-through, a plain background is taken away from the edges inwards, and the empty room
// around what is left is cut off. Works on plain numbers, four to a point (red, green, blue, how solid).

export interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export interface Cut {
  x: number;
  y: number;
  w: number;
  h: number;
  /** False when there was no plain background: the picture stays whole. */
  cut: boolean;
  /** Everything went: the caller keeps the picture as it was. */
  gone?: boolean;
}

/** The points along the four sides. */
function edgeOf({ width: w, height: h }: Pixels): number[] {
  const edge: number[] = [];
  for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x);
  for (let y = 1; y < h - 1; y++) edge.push(y * w, y * w + w - 1);
  return edge;
}

/** How different the point is from a colour. */
const off = (d: Uint8ClampedArray, p: number, [r, g, b]: readonly number[]) => Math.abs(d[p * 4]! - r!) + Math.abs(d[p * 4 + 1]! - g!) + Math.abs(d[p * 4 + 2]! - b!);

/** The middle colour of the sides. */
function middleColour(d: Uint8ClampedArray, edge: readonly number[]): number[] {
  return [0, 1, 2].map((o) => {
    const l = edge.map((p) => d[p * 4 + o]!).sort((a, b) => a - b);
    return l[l.length >> 1]!;
  });
}

const beside = (p: number, { width: w, height: h }: Pixels): number[] => {
  const x = p % w;
  const y = (p - x) / w;
  return [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1].filter((q) => q >= 0);
};

/** The background: from the sides inwards, everything near the background colour that changes only slowly. */
function background(px: Pixels, edge: readonly number[], colour: readonly number[]): Uint8Array {
  const d = px.data;
  const out = new Uint8Array(px.width * px.height);
  const todo: number[] = [];
  for (const p of edge) {
    if (off(d, p, colour) < 72 && !out[p]) {
      out[p] = 1;
      todo.push(p);
    }
  }
  while (todo.length) {
    const p = todo.pop()!;
    const here = [d[p * 4]!, d[p * 4 + 1]!, d[p * 4 + 2]!];
    for (const q of beside(p, px)) {
      if (!out[q] && off(d, q, colour) < 72 && off(d, q, here) < 30) {
        out[q] = 1;
        todo.push(q);
      }
    }
  }
  return out;
}

/** Takes the background away and softens the edge it leaves. */
function clear(px: Pixels, out: Uint8Array): void {
  const { data: d, width: w } = px;
  const n = w * px.height;
  for (let p = 0; p < n; p++) {
    if (out[p]) {
      d[p * 4 + 3] = 0;
      continue;
    }
    const x = p % w;
    const near = Number(x > 0 && !!out[p - 1]) + Number(x < w - 1 && !!out[p + 1]) + Number(p >= w && !!out[p - w]) + Number(p < n - w && !!out[p + w]);
    if (near) d[p * 4 + 3] = Math.round(d[p * 4 + 3]! * (near > 1 ? 0.45 : 0.7));
  }
}

/** Takes away a plain background, if there is one. True when the picture is now cut (or came without a background). */
function unback(px: Pixels): boolean {
  const d = px.data;
  const edge = edgeOf(px);
  const already = edge.filter((p) => d[p * 4 + 3]! < 30).length > edge.length * 0.5;
  if (already) return true;
  const colour = middleColour(d, edge);
  if (edge.filter((p) => off(d, p, colour) < 60).length < edge.length * 0.72) return false;
  clear(px, background(px, edge, colour));
  return true;
}

/** The smallest box around what can still be seen. */
function seenBox({ data: d, width: w, height: h }: Pixels): { x0: number; y0: number; x1: number; y1: number } {
  const box = { x0: w, y0: h, x1: -1, y1: -1 };
  for (let p = 0; p < w * h; p++) {
    if (d[p * 4 + 3]! <= 40) continue;
    const x = p % w;
    const y = (p - x) / w;
    box.x0 = Math.min(box.x0, x);
    box.x1 = Math.max(box.x1, x);
    box.y0 = Math.min(box.y0, y);
    box.y1 = y;
  }
  return box;
}

/** Cuts the picture in place and says which part of it is left. */
export function cutOut(px: Pixels): Cut {
  const cut = unback(px);
  const whole = { x: 0, y: 0, w: px.width, h: px.height };
  // A busy background: nothing is taken away, and the picture is not trimmed either.
  if (!cut) return { ...whole, cut };
  const { x0, y0, x1, y1 } = seenBox(px);
  if (x1 - x0 < 8 || y1 - y0 < 8) return { ...whole, cut: false, gone: true };
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, cut };
}
