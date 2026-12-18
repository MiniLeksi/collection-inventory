// The phone's Filter and "All of ..." (spec P10, decision 93): what there is to tap, what typing narrows it to,
// and where an item leads. Pure, no screen.
import { describe, expect, it } from 'vitest';
import { made, sampleCollection } from './phoneFixtures';
import { choicesFor, FILTERS, filterName, seeAllOf } from './phoneFilter';

const all = sampleCollection();
const byId = (id: string) => all.find((i) => i.id === id)!;
const names = (c: ReturnType<typeof choicesFor>[number]) => c.items.map((i) => i.name);

describe('what each page can be filtered by', () => {
  it('books by manga series, CDs by artist or album, figures by anime or manga', () => {
    expect(FILTERS.books.map(([, t]) => t)).toEqual(['Manga series']);
    expect(FILTERS.cds.map(([, t]) => t)).toEqual(['Artists', 'Albums']);
    expect(FILTERS.figs.map(([, t]) => t)).toEqual(['Anime or manga']);
  });
  it('lists every manga series with how much of it I have, and no single books', () => {
    const [series] = choicesFor(all, 'books', '');
    expect(names(series!)).toEqual(['Berserk', 'Jujutsu Kaisen']);
    expect(series!.items.map((i) => i.note)).toEqual(['13 of 14', '10 of 11']);
  });
  it('lists artists with counts and albums with artist and year', () => {
    const [artists, albums] = choicesFor(all, 'cds', '');
    expect(names(artists!)).toEqual(['HIM', 'Kate Bush']);
    expect(artists!.items.map((i) => i.note)).toEqual(['2 of 2', '0 of 1']);
    expect(names(albums!)).toEqual(['Hounds of Love', 'Join Me', 'Razorblade Romance']);
    expect(albums!.items[1]!.note).toBe('HIM · 2003');
  });
  it('lists the series of figures and Pops, joined through the other spelling', () => {
    const [series] = choicesFor(all, 'figs', '');
    expect(names(series!)).toEqual(['Chainsaw Man', 'Darling in the Franxx', 'Jujutsu Kaisen']);
    expect(series!.items.find((i) => i.name === 'Jujutsu Kaisen')!.note).toBe('2 of 2');
  });
});

describe('typing narrows the choices', () => {
  it('by the start of any word', () => {
    const [artists, albums] = choicesFor(all, 'cds', 'join');
    expect(artists!.items).toEqual([]);
    expect(names(albums!)).toEqual(['Join Me']);
    expect(names(choicesFor(all, 'books', 'juj')[0]!)).toEqual(['Jujutsu Kaisen']);
    expect(names(choicesFor(all, 'books', 'kaisen juj')[0]!)).toEqual(['Jujutsu Kaisen']);
  });
  it('ignores case and accents, and symbols alone narrow nothing', () => {
    expect(names(choicesFor(all, 'cds', 'KÁTE')[0]!)).toEqual(['Kate Bush']);
    expect(names(choicesFor(all, 'cds', '%%')[0]!)).toEqual(['HIM', 'Kate Bush']);
  });
  it('an empty page has nothing to tap', () => expect(choicesFor([], 'cds', '').every((c) => c.items.length === 0)).toBe(true));
});

describe('what the chip says', () => {
  it('an artist or series by name, an album by its title', () => {
    expect(filterName(all, { by: 'creator', value: 'HIM' })).toBe('HIM');
    expect(filterName(all, { by: 'series', value: 'Berserk' })).toBe('Berserk');
    expect(filterName(all, { by: 'item', value: 'join' })).toBe('Join Me');
  });
  it('an album that was deleted on the laptop still has words, so the filter can be removed', () => {
    expect(filterName(all, { by: 'item', value: 'gone' })).toBe('A deleted album');
  });
});

describe('“All of …” on an item', () => {
  it('a manga leads to its series', () => expect(seeAllOf(all, byId('jjk3'))).toEqual({ label: 'All of Jujutsu Kaisen', page: 'books', filter: { by: 'series', value: 'Jujutsu Kaisen' } }));
  it('a CD leads to its artist', () => expect(seeAllOf(all, byId('join'))).toEqual({ label: 'All by HIM', page: 'cds', filter: { by: 'creator', value: 'HIM' } }));
  it('a Pop leads to its series, under the manga’s spelling', () => expect(seeAllOf(all, byId('gojo'))).toEqual({ label: 'All from Jujutsu Kaisen', page: 'figs', filter: { by: 'series', value: 'Jujutsu Kaisen' } }));
  it('a single book, a CD without an artist and a loose figure have nowhere to lead', () => {
    expect(seeAllOf(all, byId('dracula'))).toBeUndefined();
    expect(seeAllOf(all, { ...byId('join'), creator: undefined })).toBeUndefined();
    expect(seeAllOf(all, made('loose', { type: 'Figure', name: 'Loose' }))).toBeUndefined();
  });
});

describe('an artist typed with a stray space', () => {
  const spaced = [...all, { ...byId('join'), id: 'join2', creator: 'HIM ' }];
  it('is still one artist to tap', () => expect(names(choicesFor(spaced, 'cds', '')[0]!)).toEqual(['HIM', 'Kate Bush']));
  it('leads to all of that artist', () => expect(seeAllOf(spaced, spaced.at(-1)!)).toEqual({ label: 'All by HIM', page: 'cds', filter: { by: 'creator', value: 'HIM' } }));
  it('an artist of spaces only is no artist', () => expect(seeAllOf(all, { ...byId('join'), creator: '   ' })).toBeUndefined());
});
