// @vitest-environment node
// What a book's spine says and in which colours (spec L4 and L5, package P5a).
import { describe, expect, it } from 'vitest';
import type { Item } from '../domain/item';
import { contrast } from '../looks/contrast';
import { BOOK_COLOURS, INK, lettering, roman, SERIES_COLOURS, spineOf } from './spines';

const manga = (patch: Partial<Item> = {}): Item => ({ id: 'm1', type: 'Manga', names: ['Frieren', 'Sousou no Frieren'], volume: 3, status: 'Owned', createdAt: '', updatedAt: '', ...patch });
const plain = { key: 'frieren', roman: false };
const romans = { key: 'frieren', roman: true };

describe('spine words and colours (L4)', () => {
  it('L4: says the main name and the volume number, plain unless the series uses Roman numerals', () => {
    expect(spineOf(manga(), { series: plain })).toMatchObject({ title: 'Frieren', number: '3' });
    expect(spineOf(manga(), { series: romans }).number).toBe('III');
    expect(spineOf(manga({ volume: 14 }), { series: romans }).number).toBe('XIV');
  });

  it('L4: volume 0 shows 0, a one-shot shows no number, and a number too big for Roman stays plain', () => {
    expect(spineOf(manga({ volume: 0 }), { series: romans }).number).toBe('0');
    expect(spineOf(manga({ volume: undefined }), { series: romans }).number).toBe('');
    expect(spineOf(manga({ volume: 4000 }), { series: romans }).number).toBe('4000');
    expect(spineOf(manga({ volume: 12345 }), { series: romans }).number).toBe('12345');
  });

  it('L4: writes Roman numerals the usual way', () => {
    expect([1, 4, 9, 40, 90, 400, 944, 2026, 3999].map(roman)).toEqual(['I', 'IV', 'IX', 'XL', 'XC', 'CD', 'CMXLIV', 'MMXXVI', 'MMMCMXCIX']);
  });

  it("L4: uses the owner's own words, number and colours where saved", () => {
    const look = { title: 'Frieren DX', number: '7b', colour: '#112233', ink: '#ffeedd', photo: 'abc' };
    expect(spineOf(manga(), { look, series: romans })).toMatchObject({ title: 'Frieren DX', number: '7b', colour: '#112233', ink: '#ffeedd', ownPhoto: 'abc' });
  });

  it('L4: a saved colour, words or number that are not sound are ignored', () => {
    const look = { title: 7, number: {}, colour: 'url(x)', ink: 'red', photo: 5 };
    const spine = spineOf(manga(), { look, series: plain });
    expect(spine).toMatchObject({ title: 'Frieren', number: '3', ink: INK });
    expect(spine.colour).toMatch(/^#[0-9a-f]{6}$/);
    expect(spine.ownPhoto).toBeUndefined();
  });

  it('L4: the volumes of one series share a colour (two shades of it), and the same book always gets the same', () => {
    const colourOf = (volume: number) => spineOf(manga({ id: `m${volume}`, volume }), { series: plain }).colour;
    expect(colourOf(1)).toBe(colourOf(3));
    expect(colourOf(2)).toBe(colourOf(4));
    const pair = SERIES_COLOURS.find((p) => p.includes(colourOf(1)));
    expect(pair).toContain(colourOf(2));
  });

  it('L4: different series do not all get one colour', () => {
    const used = new Set(['berserk', 'monster', 'vagabond', 'frieren', 'dorohedoro', 'blame', 'akira', 'pluto'].map((key) => spineOf(manga(), { series: { key, roman: false } }).colour));
    expect(used.size).toBeGreaterThan(3);
  });

  it('L4: each series has its own emblem at the foot of the spine, the same on every volume', () => {
    const of = (volume: number) => spineOf(manga({ id: `m${volume}`, volume }), { series: plain }).emblem;
    expect(of(1)).toMatch(/^M[0-9]/);
    expect(of(1)).toBe(of(2));
  });

  it('L4: the lettering keeps 4.5:1 contrast on every colour the app picks', () => {
    const all = [...SERIES_COLOURS.flat(), ...BOOK_COLOURS];
    expect(all.length).toBeGreaterThan(12);
    expect(all.filter((c) => contrast(INK, c) < 4.5)).toEqual([]);
  });

  it('L4: a very long name is cut on the spine, by letters, not through an emoji', () => {
    const long = spineOf(manga({ names: ['A'.repeat(200)] }), {}).title;
    expect([...long]).toHaveLength(34);
    expect(long.endsWith('…')).toBe(true);
    const emoji = spineOf(manga({ names: ['🦇'.repeat(50)] }), {}).title;
    expect(emoji).toBe(`${'🦇'.repeat(33)}…`);
  });

  it('L4: an item with no name still draws', () => {
    expect(spineOf(manga({ names: [] }), {}).title).toBe('');
  });

  it('L4: the lettering fits the spine it is on, for thin, wide, short and long', () => {
    const sizes = [14, 20, 28, 64].flatMap((w) => [90, 146, 150].map((h) => ({ w, h })));
    const words = ['X', 'Frieren', 'The Promised Neverland Deluxe…'].flatMap((title) => ['', '1', 'MMMDCCCLXXXVIII'].map((number) => ({ title, number })));
    for (const size of sizes)
      for (const word of words) {
        const t = lettering(size, word);
        const where = `${size.w}x${size.h} ${word.title} ${word.number}`;
        expect(t.titleSize, where).toBeGreaterThan(0);
        expect(t.titleSize * t.columns * 0.95, where).toBeLessThanOrEqual(size.w);
        expect(t.numberSize, where).toBeGreaterThan(0);
        expect(t.numberSize, where).toBeLessThanOrEqual(19);
      }
  });

  it('L4: a number too long for the width is written down the spine', () => {
    expect(lettering({ w: 28, h: 146 }, { title: 'Frieren', number: '3' }).numberDown).toBe(false);
    expect(lettering({ w: 20, h: 146 }, { title: 'Frieren', number: 'XXXVIII' }).numberDown).toBe(true);
  });

  it('L4: a long name on a wide spine is written in two columns', () => {
    expect(lettering({ w: 28, h: 146 }, { title: 'Fullmetal Alchemist', number: '1' }).columns).toBe(2);
    expect(lettering({ w: 28, h: 146 }, { title: 'Frieren', number: '1' }).columns).toBe(1);
  });
});
