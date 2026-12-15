// Colour maths for the readability check (F9, decision 51), using the WCAG contrast formula.
// The same idea as spotify-theme-studio's readability check.

export type Rgb = [number, number, number];

/** "#0e6b58" → [14, 107, 88] */
export function parseHex(hex: string): Rgb {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) throw new Error(`Not a #rrggbb colour: ${hex}`);
  const n = parseInt(m[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** How bright a colour looks to the eye, from 0 (black) to 1 (white). */
export function luminance([r, g, b]: Rgb): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** Contrast between two colours, from 1 (same) to 21 (black on white). Text needs 4.5 or more. */
export function contrast(a: Rgb | string, b: Rgb | string): number {
  const la = luminance(typeof a === 'string' ? parseHex(a) : a);
  const lb = luminance(typeof b === 'string' ? parseHex(b) : b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** The colour you see when `top` is laid over `bottom` at the given opacity. */
export function mix(top: Rgb | string, bottom: Rgb | string, opacity: number): Rgb {
  const t = typeof top === 'string' ? parseHex(top) : top;
  const u = typeof bottom === 'string' ? parseHex(bottom) : bottom;
  return [0, 1, 2].map((i) => Math.round(t[i]! * opacity + u[i]! * (1 - opacity))) as Rgb;
}

/** "#0e6b58", 0.2 → "rgb(14 107 88 / 0.2)" */
export function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = parseHex(hex);
  return `rgb(${r} ${g} ${b} / ${alpha})`;
}
