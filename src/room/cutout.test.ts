// Cutting a picture along its shape for a sticker (spec DP1): a plain background goes, see-through stays see-through,
// the empty room around is cut off, and a busy picture stays whole. The code is also held against the prototype's own.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cutOut, type Cut, type Pixels } from './cutout';

const image = (width: number, height: number, at: (x: number, y: number) => readonly [number, number, number, number]): Pixels => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set(at(x, y), (y * width + x) * 4);
  return { data, width, height };
};
const alpha = (px: Pixels, x: number, y: number) => px.data[(y * px.width + x) * 4 + 3]!;
const inBlock = (x: number, y: number) => x >= 10 && x < 30 && y >= 6 && y < 22;

describe('cutOut', () => {
  it('a plain background is taken away and the room around the shape cut off', () => {
    const px = image(40, 30, (x, y) => (inBlock(x, y) ? [200, 20, 20, 255] : [250, 250, 250, 255]));
    expect(cutOut(px)).toEqual({ x: 10, y: 6, w: 20, h: 16, cut: true });
    expect(alpha(px, 2, 2)).toBe(0);
    expect(alpha(px, 20, 14)).toBe(255);
  });

  it('a background that is a little uneven (a photographed sheet, a soft shadow) is still taken away', () => {
    let seed = 3;
    const jitter = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) % 9) - 4;
    const px = image(40, 30, (x, y) => (inBlock(x, y) ? [30, 60, 160, 255] : [235 + jitter(), 235 + jitter(), 230 + jitter(), 255]));
    expect(cutOut(px)).toEqual({ x: 10, y: 6, w: 20, h: 16, cut: true });
    expect(alpha(px, 1, 1)).toBe(0);
  });

  it('a picture that came with see-through edges keeps them, and is cut to what can be seen', () => {
    const px = image(40, 30, (x, y) => (inBlock(x, y) ? [20, 20, 200, 255] : [0, 0, 0, 0]));
    expect(cutOut(px)).toEqual({ x: 10, y: 6, w: 20, h: 16, cut: true });
  });

  it('a busy background is not taken away: the picture stays whole and is not cut', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * 255;
    const px = image(40, 30, () => [rnd(), rnd(), rnd(), 255]);
    const before = new Uint8ClampedArray(px.data);
    expect(cutOut(px)).toEqual({ x: 0, y: 0, w: 40, h: 30, cut: false });
    expect(px.data).toEqual(before);
  });

  it('when nothing is left, the picture is kept as it was and the answer says so', () => {
    const px = image(40, 30, () => [10, 10, 10, 255]);
    expect(cutOut(px)).toMatchObject({ x: 0, y: 0, w: 40, h: 30, cut: false, gone: true });
  });

  it('a speck smaller than 8 points is not a shape', () => {
    const px = image(40, 30, (x, y) => (x >= 5 && x < 9 && y >= 5 && y < 9 ? [200, 20, 20, 255] : [0, 0, 0, 0]));
    expect(cutOut(px).gone).toBe(true);
  });
});

describe('the same as the prototype', () => {
  const source = readFileSync('prototypes/round-4/figures.js', 'utf8');
  const text = source.slice(source.indexOf('const cutOut = (px) => {'), source.indexOf('// Cuts a picture along its shape')).trim();
  const prototype = new Function(`return ${text.replace('const cutOut = ', '').replace(/;$/, '')}`)() as (px: Pixels) => Cut;

  it('on a hundred pictures of every kind: the same box, and the same points left', () => {
    let seed = 99;
    const rnd = (n: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * n);
    for (let i = 0; i < 100; i++) {
      const [w, h] = [12 + rnd(30), 12 + rnd(30)];
      const style = i % 4;
      const [bx, by, bw, bh] = [rnd(w - 9), rnd(h - 9), 8 + rnd(10), 8 + rnd(10)];
      const base = 240 - rnd(30);
      const bg = (): [number, number, number, number] => (style === 1 ? [0, 0, 0, 0] : [base - (style === 2 ? rnd(9) : 0), base - (style === 2 ? rnd(9) : 0), base - (style === 2 ? rnd(9) : 0), 255]);
      const made = image(w, h, (x, y) => (style === 3 ? [rnd(256), rnd(256), rnd(256), 255] : x >= bx && x < bx + bw && y >= by && y < by + bh ? [rnd(200), rnd(200), rnd(200), 255] : bg()));
      const [mine, theirs] = [{ ...made, data: new Uint8ClampedArray(made.data) }, { ...made, data: new Uint8ClampedArray(made.data) }];
      expect([i, cutOut(mine)]).toEqual([i, prototype(theirs)]);
      expect(mine.data).toEqual(theirs.data);
    }
  });
});
