import { describe, expect, it } from 'vitest';
import { createItem, emptyInput, type Item, type ItemInput } from './item';
import { findDuplicates, matchesQuery, similarity } from './search';

const now = new Date('2026-12-15T10:00:00.000Z');
let n = 0;
const make = (patch: Partial<ItemInput>): Item => createItem({ ...emptyInput('Manga'), creator: 'Someone', ...patch }, now, `i${(n += 1)}`);

const jjk7 = make({ names: ['Jujutsu Kaisen', 'JJK'], creator: 'Gege Akutami', volume: '7' });
const gojo = make({ type: 'Figure', names: ['Satoru Gojo'], series: 'Jujutsu Kaisen', creator: '' });
const pochita = make({ type: 'Funko Pop', names: ['Pochita'], series: 'Chainsaw Man', creator: '', status: 'Wishlist', price: '15' });
const kyogen = make({ type: 'CD', names: ['Kyōgen'], creator: 'Ado' });
const all = [jjk7, gojo, pochita, kyogen];
const search = (q: string) => all.filter((i) => matchesQuery(i, q)).map((i) => i.names[0]);

describe('similarity', () => {
  it('is 1 for equal words and drops with each typo', () => {
    expect(similarity('kaisen', 'kaisen')).toBe(1);
    expect(similarity('kaizen', 'kaisen')).toBeCloseTo(5 / 6);
  });
});

describe('matchesQuery: forgiving search (F5)', () => {
  it('finds everything for an empty search', () => {
    expect(search('  ')).toHaveLength(4);
  });

  it.each(['jujutsu kaisn', 'Jujutsu Kaizen', 'JUJUTSU', 'jjk', 'gege'])('finds Jujutsu Kaisen for "%s"', (q) => {
    expect(search(q)).toContain('Jujutsu Kaisen');
  });

  it('searches series names, so the Gojo figure shows for "jujutsu"', () => {
    expect(search('jujutsu')).toEqual(['Jujutsu Kaisen', 'Satoru Gojo']);
  });

  it('short text matches the start of words only (no fuzzy guessing under 5 letters)', () => {
    expect(search('poc')).toEqual(['Pochita']);
    expect(search('och')).toEqual([]);
  });

  it('5+ letters tolerate a typo: "pochta" finds Pochita, "chainsw man" finds it through its series', () => {
    expect(search('pochta')).toEqual(['Pochita']);
    expect(search('chainsw man')).toEqual(['Pochita']);
  });

  it('ignores accents: "kyogen" finds Kyōgen', () => {
    expect(search('kyogen')).toEqual(['Kyōgen']);
  });

  it('needs every word to match, and finds nothing for nonsense', () => {
    expect(search('jujutsu pochita')).toEqual([]);
    expect(search('xyzzy')).toEqual([]);
  });
});

describe('findDuplicates (F14)', () => {
  const candidate = (patch: Partial<ItemInput>): ItemInput => ({ ...emptyInput('Manga'), ...patch });

  it('warns about "Jujutsu Kaizen" vol. 7 when I own "Jujutsu Kaisen" vol. 7', () => {
    expect(findDuplicates(all, candidate({ names: ['Jujutsu Kaizen'], volume: '7' }))).toEqual([jjk7]);
  });

  it('does not warn for another volume', () => {
    expect(findDuplicates(all, candidate({ names: ['Jujutsu Kaisen'], volume: '8' }))).toEqual([]);
  });

  it('does not warn for another edition (decision 12)', () => {
    expect(findDuplicates(all, candidate({ names: ['Jujutsu Kaisen'], volume: '7', edition: 'Limited' }))).toEqual([]);
  });

  it('does not warn across types (a JJK figure is not a JJK manga)', () => {
    expect(findDuplicates(all, { ...emptyInput('Figure'), names: ['Jujutsu Kaisen'] })).toEqual([]);
  });

  it('also warns about wishlist items, matching alternative names', () => {
    expect(findDuplicates(all, { ...emptyInput('Funko Pop'), names: ['', 'pochita'] })).toEqual([pochita]);
  });

  it('stays quiet until at least 3 letters are typed', () => {
    expect(findDuplicates(all, candidate({ names: ['Ju'], volume: '7' }))).toEqual([]);
  });

  it('skips the item being edited', () => {
    expect(findDuplicates(all, candidate({ names: ['Jujutsu Kaisen'], volume: '7' }), jjk7.id)).toEqual([]);
  });
});
