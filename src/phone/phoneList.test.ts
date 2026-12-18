// The phone's list pages (spec P2 to P4, decision 93): Show, Group, Sort, the counts and the empty words.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Item } from '../domain/item';
import { made, sampleCollection } from './phoneFixtures';
import { buildPage, GROUPS, SORTS, type GroupBy, type PageOptions, type Show, type SortBy } from './phoneList';
import { pageOf, type Page } from './phoneModel';

const all = sampleCollection();
const opts = (o: Partial<PageOptions> = {}): PageOptions => ({ show: 'all', group: 'series', sort: 'name', ...o });
const ids = (list: ReturnType<typeof buildPage>) => list.groups.flatMap((g) => g.rows.map((r) => r.id));
const heads = (list: ReturnType<typeof buildPage>) => list.groups.map((g) => g.heading);

describe('Books page, grouped by series', () => {
  const list = buildPage(all, 'books', opts());
  it('puts a series under its name, single books last under "Other books"', () => expect(heads(list)).toEqual(['Berserk', 'Jujutsu Kaisen', 'Other books']));
  it('keeps the volumes in order', () => {
    const volumes = list.groups[0]!.rows.map((r) => r.title);
    expect(volumes[0]).toBe('Berserk, vol. 1');
    expect(volumes[6]).toBe('Berserk, vol. 7');
    expect(volumes).toHaveLength(14);
  });
  it('counts what I have of each series, from every volume', () => {
    expect(list.groups[0]).toMatchObject({ count: '13 of 14', summary: 'Missing: 7 (on wishlist)' });
    expect(list.groups[1]).toMatchObject({ count: '10 of 11', summary: 'Missing: 7' });
  });
  it('has no gap summary for single books', () => expect(list.groups[2]).toMatchObject({ heading: 'Other books', count: '1 of 2', summary: '' }));
  it('says how many there are and how many I have', () => expect(list.line).toBe('27 · you have 24 · 3 missing'));
  it('a series with nothing missing says so', () => {
    const full = [made('a1', { type: 'Manga', name: 'Full', creator: 'X', volume: '1' }), made('a2', { type: 'Manga', name: 'Full', creator: 'X', volume: '2' })];
    expect(buildPage(full, 'books', opts()).groups[0]).toMatchObject({ count: '2 of 2', summary: 'Nothing missing' });
    expect(buildPage(full, 'books', opts()).line).toBe('2 · you have 2');
  });
});

describe('Show', () => {
  it('Missing lists only what I lack, but each series still counts all its volumes', () => {
    const list = buildPage(all, 'books', opts({ show: 'miss' }));
    expect(ids(list).sort()).toEqual(['ber7', 'jjk12', 'neuro']);
    expect(list.groups.find((g) => g.heading === 'Berserk')!.count).toBe('13 of 14');
    expect(list.groups.find((g) => g.heading === 'Berserk')!.rows[0]!.price).toBe('up to 7 €');
  });
  it('Have lists only what I own', () => expect(buildPage(all, 'books', opts({ show: 'have' })).groups.flatMap((g) => g.rows).every((r) => r.have)).toBe(true));
  it('says so when nothing is missing, when I have none, and when the page is empty', () => {
    const owned = [made('a', { type: 'CD', name: 'A', creator: 'X' })];
    const wanted = [made('b', { type: 'CD', name: 'B', creator: 'X', status: 'Wishlist' })];
    expect(buildPage(owned, 'cds', opts({ show: 'miss' }))).toMatchObject({ empty: 'Nothing missing here.', groups: [] });
    expect(buildPage(wanted, 'cds', opts({ show: 'have' })).empty).toBe('You have none of these yet.');
    expect(buildPage([], 'cds', opts())).toMatchObject({ empty: 'Nothing here yet. Add things on the laptop.', line: '0 · you have 0', groups: [] });
    expect(buildPage(owned, 'cds', opts()).empty).toBe('');
  });
});

describe('Group and Sort', () => {
  it('Books by author: one author per group, unknown ones together, last', () => {
    const list = buildPage([...all, { ...made('anon', { type: 'Book', name: 'Anon', creator: 'x' }), creator: undefined }], 'books', opts({ group: 'creator' }));
    expect(heads(list)).toEqual(['Bram Stoker', 'Gege Akutami', 'Kentaro Miura', 'William Gibson', 'Unknown']);
    expect(list.groups.every((g) => g.summary === '')).toBe(true);
  });
  it('None: one list with no heading, sorted by author on request', () => {
    const list = buildPage(all, 'books', opts({ group: 'none', sort: 'creator' }));
    expect(list.groups).toHaveLength(1);
    expect(list.groups[0]).toMatchObject({ heading: '', count: '' });
    const authors = list.groups[0]!.rows.map((r) => r.meta);
    expect(authors).toEqual([...authors].sort((a, b) => a.localeCompare(b)));
  });
  it('sorts numbers inside names the way people count (vol 2 before vol 10)', () => {
    const l = [10, 2, 1].map((n) => made(`s${n}`, { type: 'Book', name: `Part ${n}`, creator: 'A' }));
    expect(buildPage(l, 'books', opts({ group: 'none' })).groups[0]!.rows.map((r) => r.title)).toEqual(['Part 1', 'Part 2', 'Part 10']);
  });
  it('CDs by artist, with how many of each I have', () => {
    const list = buildPage(all, 'cds', opts({ group: 'creator' }));
    expect(heads(list)).toEqual(['HIM', 'Kate Bush']);
    expect(list.groups.map((g) => g.count)).toEqual(['2 of 2', '0 of 1']);
    expect(list.groups[1]!.rows[0]).toMatchObject({ mark: 'Missing', price: 'up to 15 €', meta: 'Kate Bush · 1985' });
  });
  it('an artist with one CD still gets a heading', () => expect(buildPage([all.find((i) => i.id === 'hounds')!], 'cds', opts({ group: 'creator' })).groups).toHaveLength(1));
  it('Figures by series join a Funko Pop to its manga through the other spelling', () => {
    const list = buildPage(all, 'figs', opts());
    expect(heads(list)).toEqual(['Chainsaw Man', 'Darling in the Franxx', 'Jujutsu Kaisen']);
    expect(list.groups[2]!.rows.map((r) => r.id).sort()).toEqual(['gojo', 'nue']);
  });
  it('Figures by kind', () => expect(heads(buildPage(all, 'figs', opts({ group: 'kind' })))).toEqual(['Figures', 'Funko Pops']));
  it('a figure with no series goes last, under its own heading', () => {
    const list = buildPage([...all, made('loose', { type: 'Figure', name: 'Loose' })], 'figs', opts());
    expect(heads(list).at(-1)).toBe('Other figures');
  });
  it('Figures sorted by series when not grouped', () => {
    const rows = buildPage(all, 'figs', opts({ group: 'none', sort: 'series' })).groups[0]!.rows;
    expect(rows.map((r) => r.id)).toEqual(['pochita', 'zero', 'nue', 'gojo']);
  });
});

describe('folding a group away', () => {
  it('hides its rows but keeps the heading and the counts', () => {
    const list = buildPage(all, 'books', opts({ folded: new Set(['books:series:Berserk']) }));
    expect(list.groups[0]).toMatchObject({ heading: 'Berserk', open: false, rows: [], count: '13 of 14' });
    expect(list.groups[1]!.open).toBe(true);
  });
  it('the key is stable, so folding survives a sync', () => expect(buildPage(all, 'books', opts()).groups[0]!.key).toBe('books:series:Berserk'));
});

describe('the promise: each thing appears once, exactly where Show says', () => {
  it('for every page, Show, Group and Sort', async () => {
    const pages: Page[] = ['books', 'cds', 'figs'];
    const setup = fc.record({
      page: fc.constantFrom(...pages),
      show: fc.constantFrom<Show>('all', 'have', 'miss'),
      group: fc.constantFrom<GroupBy>('series', 'creator', 'kind', 'none'),
      sort: fc.constantFrom<SortBy>('name', 'creator', 'series'),
      subset: fc.subarray(all),
    });
    await fc.assert(
      fc.property(setup, ({ page, show, group, sort, subset }) => {
        const shownIds = ids(buildPage(subset, page, opts({ show, group, sort })));
        const want = subset.filter((i) => pageOf(i) === page && (show === 'all' || (show === 'have') === (i.status === 'Owned'))).map((i) => i.id);
        expect(new Set(shownIds).size).toBe(shownIds.length);
        expect(shownIds.slice().sort()).toEqual(want.slice().sort());
      }),
    );
  });
  it('and every choice the screen offers exists', () => {
    for (const page of ['books', 'cds', 'figs'] as const) {
      for (const [group] of GROUPS[page]) for (const [sort] of SORTS[page]) expect(() => buildPage(all, page, opts({ group, sort }))).not.toThrow();
    }
  });
});

describe('speed (spec F6): 1,000 things in under 150 ms', () => {
  it('a big Books page', () => {
    const big: Item[] = Array.from({ length: 1000 }, (_, n) => made(`m${n}`, { type: 'Manga', name: `Series ${n % 40}`, creator: `Author ${n % 25}`, volume: String(Math.floor(n / 40) + 1), status: n % 5 ? 'Owned' : 'Wishlist' }));
    buildPage(big, 'books', opts()); // warm up
    const start = performance.now();
    const list = buildPage(big, 'books', opts());
    expect(performance.now() - start).toBeLessThan(150);
    expect(ids(list)).toHaveLength(1000);
  });
});

describe('odd data', () => {
  it('a very long name stays whole', () => expect(buildPage([made('l', { type: 'CD', name: 'x'.repeat(500), creator: 'a' })], 'cds', opts()).groups[0]!.rows[0]!.title).toHaveLength(500));
  it('one item', () => expect(buildPage([all[0]!], 'books', opts()).line).toBe('1 · you have 1'));
});

describe('a page’s own search (check P8)', () => {
  it('looks only through that page', () => {
    const list = buildPage(all, 'cds', opts({ group: 'creator', query: 'him' }));
    expect(ids(list).sort()).toEqual(['join', 'razor']);
    expect(list.line).toBe('2 found · you have 2');
  });
  it('finds a series on the figures page through its manga, whatever the spelling', () => {
    expect(ids(buildPage(all, 'figs', opts({ query: 'jujutsu' }))).sort()).toEqual(['gojo', 'nue']);
    expect(ids(buildPage(all, 'books', opts({ query: 'jujutsu' })))).toHaveLength(11);
  });
  it('forgives typos (decision 22)', () => expect(ids(buildPage(all, 'books', opts({ query: 'jujutsu kaizen' })))).toHaveLength(11));
  it('keeps the count of the whole series on its heading', () => expect(buildPage(all, 'books', opts({ query: 'berserk', show: 'miss' })).groups[0]).toMatchObject({ count: '13 of 14' }));
  it('a found group does not stay folded away', () => {
    const list = buildPage(all, 'books', opts({ query: 'berserk', folded: new Set(['books:series:Berserk']) }));
    expect(list.groups[0]).toMatchObject({ open: true });
    expect(ids(list)).toHaveLength(14);
  });
  it('nothing found sends me to Search', () => {
    expect(buildPage(all, 'figs', opts({ query: 'qqqqzz' }))).toMatchObject({ groups: [], line: 'Nothing found on this page', empty: 'Check the spelling once, or look in Search: it covers every page.' });
  });
  it('found, but not under Show, says which Show', () => {
    const list = buildPage(all, 'cds', opts({ group: 'creator', query: 'him', show: 'miss' }));
    expect(list).toMatchObject({ line: '2 found · you have 2', empty: 'None of them under “Missing”.' });
  });
  it('symbols alone are not a search', () => expect(buildPage(all, 'cds', opts({ group: 'creator', query: '%%' })).line).toBe('3 · you have 2 · 1 missing'));
});

describe('Filter (check P10)', () => {
  const him = { by: 'creator', value: 'HIM' } as const;
  it('shows only that artist, and counts only them', () => {
    const list = buildPage(all, 'cds', opts({ group: 'creator', filter: him }));
    expect(ids(list).sort()).toEqual(['join', 'razor']);
    expect(list.line).toBe('2 · you have 2');
  });
  it('shows a whole series, volumes in order, missing ones too', () => {
    const list = buildPage(all, 'books', opts({ filter: { by: 'series', value: 'Jujutsu Kaisen' } }));
    expect(heads(list)).toEqual(['Jujutsu Kaisen']);
    expect(ids(list)).toHaveLength(11);
    expect(list.line).toBe('11 · you have 10 · 1 missing');
  });
  it('shows one album', () => expect(ids(buildPage(all, 'cds', opts({ group: 'creator', filter: { by: 'item', value: 'join' } })))).toEqual(['join']));
  it('works together with Show and the page search', () => {
    expect(ids(buildPage(all, 'books', opts({ filter: { by: 'series', value: 'Berserk' }, show: 'miss' })))).toEqual(['ber7']);
    expect(ids(buildPage(all, 'cds', opts({ group: 'creator', filter: him, query: 'join' })))).toEqual(['join']);
    expect(buildPage(all, 'cds', opts({ group: 'creator', filter: him, query: 'hounds' })).line).toBe('Nothing found on this page');
  });
  it('a filtered group does not stay folded away', () => {
    expect(buildPage(all, 'books', opts({ filter: { by: 'series', value: 'Berserk' }, folded: new Set(['books:series:Berserk']) })).groups[0]!.open).toBe(true);
  });
  it('a filter whose things are all gone says so, rather than looking empty', () => {
    expect(buildPage(all, 'cds', opts({ group: 'creator', filter: { by: 'creator', value: 'Nobody' } }))).toMatchObject({ groups: [], empty: 'Nothing left under this filter.', line: '0 · you have 0' });
  });
});
