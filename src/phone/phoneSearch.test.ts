// The phone's Search page (spec P1 and P9, decisions 93 and 95): one big answer, the volumes of a series,
// and what it looks in. The answer must never be a false "not in your list" (the owner's one fear: buying twice).
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { made, sampleCollection } from './phoneFixtures';
import { CATEGORIES, DEFAULT_CATEGORIES, categoryOf, searchEverywhere, type Category } from './phoneSearch';

const all = sampleCollection();
const find = (q: string, cats: readonly Category[] = DEFAULT_CATEGORIES) => searchEverywhere(all, q, cats);
const titles = (r: ReturnType<typeof find>) => r.groups.map((g) => g.heading);

describe('what it looks in', () => {
  it('has five categories, and manga, figures and Funko Pops are on at first', () => {
    expect(CATEGORIES.map(([, name]) => name)).toEqual(['Manga', 'Books', 'CDs', 'Figures', 'Funko Pops']);
    expect(DEFAULT_CATEGORIES).toEqual(['manga', 'figures', 'pops']);
  });
  it('knows each thing’s category', () => {
    expect(all.map((i) => categoryOf(i))).toContain('books');
    expect(categoryOf(all.find((i) => i.id === 'gojo')!)).toBe('pops');
    expect(categoryOf(all.find((i) => i.id === 'join')!)).toBe('cds');
  });
});

describe('nothing typed', () => {
  it('asks nothing and shows nothing', () => {
    expect(find('')).toMatchObject({ asked: false, groups: [], offered: [] });
    expect(find('   ').asked).toBe(false);
  });
});

describe('a whole series (check P1)', () => {
  const r = find('jujutsu');
  it('says how many of the series I have', () => expect(r).toMatchObject({ asked: true, big: 'You have 10 of 11', verdict: 'maybe' }));
  it('names the missing volumes', () => expect(r.line).toBe('Missing: 7.'));
  it('shows every volume as a chip with whether I have it', () => {
    expect(r.volumes!.chips).toHaveLength(11);
    expect(r.volumes!.chips.find((c) => c.label === '7')).toBeUndefined();
    expect(r.volumes!.chips.find((c) => c.label === '12')).toMatchObject({ have: false });
    expect(r.volumes!.chips.find((c) => c.label === '1')).toMatchObject({ have: true, current: false });
  });
  it('lists the manga, then the figures and Pops of it, each page once', () => expect(titles(r)).toEqual(['Books and manga', 'Figures and Pops']));
  it('counts each page', () => expect(r.groups[1]).toMatchObject({ count: '2 of 2' }));
  it('says nothing is missing when it is not', () => {
    const full = [1, 2, 3].map((v) => made(`f${v}`, { type: 'Manga', name: 'Full Set', creator: 'A', volume: String(v) }));
    expect(searchEverywhere(full, 'full set', DEFAULT_CATEGORIES)).toMatchObject({ big: 'You have 3 of 3', line: 'Nothing is missing.', verdict: 'yes' });
  });
});

describe('one thing', () => {
  it('that I have: yes, and who made it', () => {
    expect(find('nue')).toMatchObject({ big: 'You have it', verdict: 'yes' });
    expect(find('satoru gojo').line).toBe('');
  });
  it('that I want: no, with the most I would pay', () => {
    expect(find('pochita')).toMatchObject({ big: 'You don’t have it', line: 'It is on your list. Buy it up to 12 €.', verdict: 'no' });
    const free = [made('w', { type: 'Figure', name: 'Free Wish', status: 'Wishlist' })];
    expect(searchEverywhere(free, 'free wish', DEFAULT_CATEGORIES).line).toBe('It is on your list.');
  });
  it('a single volume still shows its series, with the volume marked', () => {
    const r = find('berserk', ['manga']);
    expect(r.volumes!.chips).toHaveLength(14);
    const one = searchEverywhere([...all.filter((i) => !i.id.startsWith('ber')), all.find((i) => i.id === 'ber3')!], 'berserk', ['manga']);
    expect(one).toMatchObject({ big: 'You have it', verdict: 'yes' });
    expect(one.volumes!.chips.find((c) => c.current)!.label).toBe('3');
  });
});

describe('typos and half words still find it (decision 22)', () => {
  it.each(['jujutsu kaizen', 'poc', 'chainsw', 'JUJUTSU'])('"%s"', (q) => expect(find(q, ['manga', 'figures', 'pops']).asked && find(q, ['manga', 'figures', 'pops']).groups.length > 0).toBe(true));
});

describe('several different things', () => {
  it('counts them, and tells me to narrow it down', () => {
    expect(find('pop')).toMatchObject({ big: '2 matches', line: 'You have 1 of them. Type a little more to narrow it down.', verdict: 'maybe' });
  });
  it('all of them owned', () => {
    const two = [made('a', { type: 'Figure', name: 'Kuro Cat' }), made('b', { type: 'Figure', name: 'Kuro Dog' })];
    expect(searchEverywhere(two, 'kuro', ['figures'])).toMatchObject({ big: '2 matches', line: 'You have all of them.' });
    two[1] = { ...two[1]!, status: 'Wishlist' };
    expect(searchEverywhere(two, 'kuro', ['figures']).line).toBe('You have 1 of them. Type a little more to narrow it down.');
  });
});

describe('never a false “not in your list” (check P9)', () => {
  it('with CDs off, "him" says there is something like it in CDs', () => {
    const r = find('him');
    expect(r).toMatchObject({ big: 'Not in Manga, Figures and Funko Pops', line: 'But there is something like it in CDs.', offered: ['cds'], verdict: 'maybe', groups: [] });
  });
  it('switching CDs on finds it', () => expect(find('him', ['manga', 'figures', 'pops', 'cds']).groups[0]).toMatchObject({ heading: 'CDs', count: '2 of 2' }));
  it('a book needs Books on, and says so by name', () => {
    expect(find('bram stoker').offered).toEqual(['books']);
    expect(find('bram stoker', ['books'])).toMatchObject({ big: 'You have it', verdict: 'yes' });
  });
  it('nothing anywhere is a real no', () => {
    expect(find('zzzqq')).toMatchObject({ big: 'Not in your list', line: 'Nothing you own or want has that name. Check the spelling once.', verdict: 'no', offered: [] });
  });
  it('hits plus more in a category that is off mention it', () => {
    const r = find('jujutsu', ['manga']);
    expect(titles(r)).toEqual(['Books and manga']);
    expect(r.line).toBe('Missing: 7. More in Figures and Funko Pops, which you turned off.');
    expect(r.offered).toEqual(['figures', 'pops']);
  });
  it('with every category off, it still tells where it is', () => {
    expect(find('berserk', [])).toMatchObject({ big: 'Nothing to look in', line: 'Switch on Manga to look.', offered: ['manga'] });
  });
  it('the promise: if it is anywhere in the collection, the answer is never “Not in your list”', async () => {
    await fc.assert(
      fc.property(fc.constantFrom(...all.map((i) => i.names[0]!)), fc.subarray(CATEGORIES.map(([c]) => c)), (name, cats) => {
        const r = searchEverywhere(all, name, cats);
        expect(r.big).not.toBe('Not in your list');
        expect(r.groups.length > 0 || r.offered.length > 0).toBe(true);
      }),
    );
  });
});

describe('odd typing', () => {
  it('symbols, spaces and very long words do not break it', () => {
    for (const q of ['%%%', '   a   ', 'x'.repeat(5000), '日本語', '😀']) expect(() => find(q)).not.toThrow();
  });
  it('nothing a search can use counts as nothing typed, never as “everything”', () => {
    expect(find('%%%').asked).toBe(false);
    expect(find('😀').groups).toEqual([]);
  });
});
