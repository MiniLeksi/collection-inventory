// What a book's spine or cover says, and in which colours (spec L4 and L5, package P5a; carried over from the
// prototype's `face`). The owner's own words, number and colours come from the book's saved look (P8 writes them);
// without them the app picks a colour that is the same for a whole series.
import type { Item } from '../domain/item';
import type { Look } from './things';

export interface SpineLook {
  title: string;
  /** The same words in full, however short the spine has to cut them. */
  name: string;
  number: string;
  /** The colour of the book, and of the lettering on it. */
  colour: string;
  ink: string;
  /** A small drawing at the foot of the spine, as an SVG path in a 24 by 24 box. */
  emblem: string;
  /** The owner's own photo of the real spine, by its hash. */
  ownPhoto?: string;
}

/** The series a manga belongs to: its key (for the first colour), whether its numbers are Roman, and its own colours. */
export interface SeriesLook {
  key: string;
  roman: boolean;
  /** The colours the owner gave the whole series (spec K11); a volume's own come first. */
  colour?: string;
  ink?: string;
}

export const INK = '#e4dac6';
/** Two shades for each series, so its volumes alternate as in the approved room. */
export const SERIES_COLOURS: ReadonlyArray<readonly [string, string]> = [
  ['#641d21', '#431619'],
  ['#394955', '#2c3d3a'],
  ['#75412a', '#532c1f'],
  ['#1d1b1e', '#2b2225'],
  ['#4a3040', '#33313f'],
  ['#5c4a30', '#3c4638'],
  ['#4d2420', '#382c2a'],
  ['#232b40', '#35243c'],
  ['#4f4a3a', '#37443f'],
  ['#6a1b1b', '#471315'],
  ['#6b5128', '#4a3a26'],
  ['#4a3b33', '#2f3d34'],
];
export const BOOK_COLOURS: readonly string[] = ['#6f4d2e', '#33462f', '#3b3f58', '#5b1f22', '#4a3550', '#2c4046', '#6a5a34', '#402a24'];
const EMBLEMS: readonly string[] = [
  'M12 2a10 10 0 1 0 .01 0ZM12 6a6 6 0 1 1 -.01 0Z',
  'M12 1L23 12L12 23L1 12ZM12 7L7 12L12 17L17 12Z',
  'M2 22V10Q4 3 12 2Q20 3 22 10V22H17V11Q16 7 12 6Q8 7 7 11V22Z',
  'M12 1Q14 10 23 12Q14 14 12 23Q10 14 1 12Q10 10 12 1Z',
  'M1 12Q12 1 23 12Q12 23 1 12ZM12 7a5 5 0 1 0 .01 0Z',
  'M9 2h3v20H9ZM12 4Q22 3 22 10T12 14Z',
];

/** The most letters written on a spine; a longer name ends in "…". Its whole name is in its label. */
const TITLE_LETTERS = 34;
const NUMBER_LETTERS = 5;
/** The largest number written in Roman numerals. */
const ROMAN_LIMIT = 3999;

/** A number from a text, the same on every device: it picks a colour or a size. */
export const textNumber = (text: string): number => [...text].reduce((sum, c) => (sum * 31 + c.codePointAt(0)!) >>> 0, 7);
const pick = <T>(list: readonly T[], text: string): T => list[textNumber(text) % list.length]!;

const ROMAN: ReadonlyArray<readonly [number, string]> = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
];

/** 14 as "XIV"; empty for 0. */
export function roman(n: number): string {
  let out = '';
  let left = n;
  for (const [value, letters] of ROMAN) while (left >= value) [out, left] = [out + letters, left - value];
  return out;
}

/** At most `letters` characters, never cutting an emoji in half. */
function cut(text: string, letters: number): string {
  const all = [...text];
  return all.length > letters ? `${all.slice(0, letters - 1).join('')}…` : text;
}

/** A colour as saved, when it is one. */
export const colourIn = (v: unknown): string | undefined => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : undefined);
const textIn = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);

function numberOf(item: Item, own: string | undefined, isRoman: boolean): string {
  const text = own ? [...own].slice(0, NUMBER_LETTERS).join('') : String(item.volume ?? '');
  const n = /^\d{1,4}$/.test(text) ? Number(text) : 0;
  return isRoman && n > 0 && n <= ROMAN_LIMIT ? roman(n) : text;
}

function colourOf(item: Item, series: SeriesLook | undefined): string {
  return series ? pick(SERIES_COLOURS, series.key)[(item.volume ?? 0) % 2]! : pick(BOOK_COLOURS, item.id);
}

/** The two colours: the book's own first, then its series', then the first ones. */
const coloursOf = (item: Item, look: Look, series?: SeriesLook) => ({
  colour: colourIn(look.colour) ?? series?.colour ?? colourOf(item, series),
  ink: colourIn(look.ink) ?? series?.ink ?? INK,
});

/** What one book's spine and cover show. Anything saved that is not sound is left out. */
export function spineOf(item: Item, { look = {}, series }: { look?: Look; series?: SeriesLook }): SpineLook {
  const ownPhoto = textIn(look.photo);
  const name = textIn(look.title) ?? item.names[0] ?? '';
  return {
    title: cut(name, TITLE_LETTERS),
    name,
    number: numberOf(item, textIn(look.number), !!series?.roman),
    ...coloursOf(item, look, series),
    emblem: pick(EMBLEMS, series?.key ?? item.id),
    ...(ownPhoto ? { ownPhoto } : {}),
  };
}

// ---- how big the letters are, in the room's own units (the prototype's numbers)

const widthOf = (c: string) => (c === 'I' ? 0.34 : c === 'M' ? 0.9 : c === '1' ? 0.42 : c >= '0' && c <= '9' ? 0.52 : 0.66);
const SMALLEST = 5;

export interface Lettering {
  numberSize: number;
  /** A number too long for the width runs down the spine. */
  numberDown: boolean;
  titleSize: number;
  columns: 1 | 2;
}

function numberSize(w: number, number: string) {
  const long = [...number].reduce((sum, c) => sum + widthOf(c), 0);
  const across = Math.min(19, (w - 3) / (long || 1));
  const down = across < 9.5;
  const size = down ? Math.min(15, w * 0.62) : across;
  return { size, down, height: down ? long * size + 4 : size + 9 };
}

/** The sizes of the number and the name on a spine of this size, so both fit inside it. */
export function lettering({ w, h }: { w: number; h: number }, { title, number }: { title: string; number: string }): Lettering {
  const n = numberSize(w, number);
  const length = [...title].length || 1;
  // What is left for the name, under the number and above the emblem.
  const room = h - (number ? n.height : 10) - 24;
  const columns = length > 16 ? 2 : 1;
  const wanted =
    columns === 2
      ? Math.min(Math.max(15, w * 0.42), room / (length / 2 + 3) / 0.45, (w - 4) / 1.9)
      : Math.min(Math.max(number ? 16 : 21, w * 0.5), room / length / 0.53, w * 0.7);
  return { numberSize: n.size, numberDown: n.down, titleSize: Math.max(SMALLEST, wanted), columns };
}
