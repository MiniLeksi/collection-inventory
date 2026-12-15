import { describe, expect, it } from 'vitest';
import { createItem, emptyInput, type Item, type ItemInput } from './item';
import { buildSeries, missingText, missingVolumes, seriesKeyOf } from './series';

let n = 0;
const make = (patch: Partial<ItemInput>): Item => createItem({ ...emptyInput('Manga'), creator: 'Gege Akutami', ...patch }, new Date(), `i${(n += 1)}`);
const vol = (v: number, patch: Partial<ItemInput> = {}) => make({ names: ['Jujutsu Kaisen', 'JJK'], volume: String(v), ...patch });

describe('missingVolumes (F15, decision 42)', () => {
  it('counts volume 0 as owned but never lists it as missing (decision 66)', () => {
    expect(missingVolumes([vol(0), vol(1), vol(3)])).toEqual([{ volume: 2, onWishlist: false }]);
    expect(missingVolumes([vol(1), vol(2)])).toEqual([]);
    expect(missingVolumes([vol(0)])).toEqual([]);
  });

  it('puts volume 0 first on the series page (decision 66)', () => {
    const [v1, v0] = [vol(1), vol(0)];
    expect(buildSeries([v1, v0])[0]!.manga).toEqual([v0, v1]);
  });

  it('given I own vols 1–6 and 8, then vol. 7 is missing', () => {
    expect(missingVolumes([1, 2, 3, 4, 5, 6, 8].map((v) => vol(v)))).toEqual([{ volume: 7, onWishlist: false }]);
  });

  it('counts only owned volumes, and marks a missing one that is on the wishlist', () => {
    const items = [vol(1), vol(3), vol(2, { status: 'Wishlist' })];
    expect(missingVolumes(items)).toEqual([{ volume: 2, onWishlist: true }]);
  });

  it('nothing is missing when the run is complete, or when no volume is owned', () => {
    expect(missingVolumes([vol(1), vol(2)])).toEqual([]);
    expect(missingVolumes([vol(3, { status: 'Wishlist' })])).toEqual([]);
  });

  it('a second edition of a volume does not count twice', () => {
    expect(missingVolumes([vol(1), vol(1, { edition: 'Limited' }), vol(3)])).toEqual([{ volume: 2, onWishlist: false }]);
  });
});

describe('buildSeries (F7, ADR 0007)', () => {
  const jjk1 = vol(1);
  const jjk2 = vol(2);
  const gojo = make({ type: 'Figure', names: ['Satoru Gojo'], series: 'jujutsu kaisen', creator: '' });
  const yuji = make({ type: 'Funko Pop', names: ['Yuji Itadori'], series: 'JJK', creator: '' });
  const pochita = make({ type: 'Funko Pop', names: ['Pochita'], series: 'Chainsaw Man', creator: '' });
  const book = make({ type: 'Book', names: ['Norwegian Wood'], creator: 'Haruki Murakami' });
  const all = [jjk2, gojo, book, pochita, yuji, jjk1];

  it('groups manga by name and figures and Funko Pops by series, ignoring case, and through alternative names', () => {
    const series = buildSeries(all);
    expect(series.map((s) => s.name)).toEqual(['Chainsaw Man', 'Jujutsu Kaisen']);
    const jjk = series[1]!;
    expect(jjk.manga).toEqual([jjk1, jjk2]);
    expect(jjk.figures).toEqual([gojo]);
    expect(jjk.funko).toEqual([yuji]);
  });

  it('gives each item the key of its series, and none for books and CDs', () => {
    expect(seriesKeyOf(all, yuji)).toBe(seriesKeyOf(all, jjk1));
    expect(seriesKeyOf(all, book)).toBeUndefined();
  });

  it('sorts manga by volume, one-shots last', () => {
    const oneShot = make({ names: ['Jujutsu Kaisen'] });
    const vol10 = vol(10);
    expect(buildSeries([vol10, oneShot, jjk2])[0]!.manga).toEqual([jjk2, vol10, oneShot]);
  });

  it('uses the manga spelling for the series name when there is one', () => {
    expect(buildSeries([gojo, jjk1])[0]!.name).toBe('Jujutsu Kaisen');
    expect(buildSeries([gojo])[0]!.name).toBe('jujutsu kaisen');
  });
});

describe('missingText', () => {
  it('writes runs of 3 or more as a range, and marks wishlist volumes on their own', () => {
    const m = (volume: number, onWishlist = false) => ({ volume, onWishlist });
    expect(missingText([m(7)])).toBe('Missing: 7');
    expect(missingText([m(1), m(3), m(4)])).toBe('Missing: 1, 3, 4');
    expect(missingText([m(1), m(3), m(4), m(5), m(6), m(7), m(8), m(9)])).toBe('Missing: 1, 3–9');
    expect(missingText([m(3), m(4), m(5, true), m(6), m(7), m(8)])).toBe('Missing: 3, 4, 5 (on wishlist), 6–8');
    expect(missingText([])).toBe('');
  });
});
