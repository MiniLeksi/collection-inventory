// The colours of the phone's templates (spec P6, decisions 103 and 117), ported from the approved prototype
// (prototypes/round-4/phlook.js). A template is five colours; everything else is worked out from them, and the
// worked-out colours are kept readable.
import { BUILT_IN_TEMPLATES, type BuiltInTemplate, type TemplateColor } from '../domain/template';
import { contrast, luminance, mix, parseHex } from './contrast';

export type FiveColors = Record<TemplateColor, string>;

export interface Palette extends FiveColors {
  card: string;
  bar: string;
  /** Quieter text: counts, hints. */
  soft: string;
  line: string;
  /** The words on the Have mark. */
  haveInk: string;
  /** Behind "You don't have it". */
  missBg: string;
}

/** What text needs to be read (WCAG AA). */
const READABLE = 4.5;

const toHex = (rgb: readonly number[]) => `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
/** `from` moved the given share of the way towards `to`. */
const towards = (from: string, to: string, share: number) => toHex(mix(to, from, share));

/** The strongest step (from `start`, down by 0.05) that stays readable, or nothing. */
function firstReadable(start: number, make: (share: number) => string, reads: (color: string) => boolean): string | undefined {
  for (let share = start; share > 0.01; share -= 0.05) {
    const color = make(share);
    if (reads(color)) return color;
  }
  return undefined;
}

export function derivePalette(colors: FiveColors): Palette {
  const { bg, ink, accent, have, miss } = colors;
  const card = towards(bg, ink, 0.07);
  const soft = firstReadable(0.45, (t) => towards(ink, bg, t), (c) => contrast(c, bg) >= READABLE && contrast(c, card) >= READABLE);
  const missBg = firstReadable(0.35, (t) => towards(bg, miss, t), (c) => contrast(ink, c) >= READABLE);
  return {
    bg,
    ink,
    accent,
    have,
    miss,
    card,
    bar: towards(bg, ink, 0.035),
    soft: soft ?? ink,
    line: towards(bg, ink, 0.16),
    haveInk: contrast(have, bg) >= contrast(have, ink) ? bg : ink,
    missBg: missBg ?? bg,
  };
}

/** Typing fields: darker than a dark background, a shade towards the text on a light one. */
export function fieldColor(palette: Palette): string {
  return luminance(parseHex(palette.bg)) < 0.2 ? towards(palette.bg, '#000000', 0.5) : towards(palette.bg, palette.ink, 0.08);
}

export const hardToRead = (ink: string, bg: string): boolean => contrast(ink, bg) < READABLE;

const best = (bg: string, inks: readonly string[]) => [...inks].sort((a, b) => contrast(b, bg) - contrast(a, bg))[0]!;

/** The text colour "Fix the text" puts in: the design's soft white or near-black, pure ones where those are too weak. */
export function fixedInk(bg: string): string {
  const soft = best(bg, ['#f2ece2', '#16110d']);
  return contrast(soft, bg) >= READABLE ? soft : best(bg, ['#ffffff', '#000000']);
}

/** From the five colours in this order: background, text, accent, Have mark, Missing mark. */
const derived = ([bg, ink, accent, have, miss]: [string, string, string, string, string]) => derivePalette({ bg, ink, accent, have, miss });

/** The templates that come with the app. The first three are hand-picked, the rest worked out from five colours. */
const PALETTES: Record<BuiltInTemplate, [name: string, palette: Palette]> = {
  crypt: ['Crypt', { bg: '#0f0d10', card: '#1c171a', bar: '#151114', ink: '#e4dac6', soft: '#b3a796', line: '#2f292c', have: '#d8cdb8', haveInk: '#141113', miss: '#f0b9a8', missBg: '#4a1a1e', accent: '#f0c987' }],
  candle: ['Candle', { bg: '#140e09', card: '#22180f', bar: '#1a120b', ink: '#f0e2c8', soft: '#c4ab86', line: '#3a2b1d', have: '#e3c48f', haveInk: '#1a120b', miss: '#f2b49a', missBg: '#4d2312', accent: '#f2b65e' }],
  moon: ['Moonlight', { bg: '#0b0f15', card: '#151b24', bar: '#10151c', ink: '#dde3ea', soft: '#9ba7b5', line: '#232d3a', have: '#c9d4e0', haveInk: '#0b0f15', miss: '#e7b3b0', missBg: '#3b1c25', accent: '#b9cde6' }],
  absinthe: ['Absinthe', derived(['#0c120e', '#dfe6d6', '#b7d68c', '#cfe0c0', '#e8b4a6'])],
  oxblood: ['Oxblood', derived(['#170b0c', '#ecdcd6', '#e0a87a', '#e2cfc8', '#f1b0a0'])],
  ash: ['Ash', derived(['#151515', '#e6e3de', '#d9c9a3', '#d6d2cb', '#eab0a6'])],
  velvet: ['Velvet', derived(['#120d17', '#e6def0', '#cdb4e8', '#d9cfe6', '#efb3b8'])],
  parchment: ['Parchment', derived(['#efe6d4', '#231b14', '#7a4a12', '#3a2c20', '#8e2a1e'])], // light, for bright shops
};

export const READY_TEMPLATES = Object.fromEntries(BUILT_IN_TEMPLATES.map((id) => [id, { name: PALETTES[id][0], palette: PALETTES[id][1] }])) as Record<BuiltInTemplate, { name: string; palette: Palette }>;
