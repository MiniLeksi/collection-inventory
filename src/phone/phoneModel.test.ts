// What a thing on the phone is called and says (spec P2 to P5, decisions 93 and 118): which page it is on, its
// details line, whether I have it, and what the item page says. Pure, no screen.
import { describe, expect, it } from 'vitest';
import { itemFacts, metaOf, pageOf, rowOf } from './phoneModel';
import { made, sampleCollection } from './phoneFixtures';

const byId = (id: string) => sampleCollection().find((i) => i.id === id)!;

describe('pageOf', () => {
  it.each([
    ['Manga', 'books'],
    ['Book', 'books'],
    ['CD', 'cds'],
    ['Figure', 'figs'],
    ['Funko Pop', 'figs'],
  ] as const)('puts a %s on the %s page', (type, page) => {
    expect(pageOf(made('x', { type, name: 'A', creator: 'B' }))).toBe(page);
  });
});

describe('metaOf: the details line', () => {
  it('a manga volume: author', () => expect(metaOf(byId('jjk1'))).toBe('Gege Akutami'));
  it('a book: author', () => expect(metaOf(byId('dracula'))).toBe('Bram Stoker'));
  it('a CD: artist and year', () => expect(metaOf(byId('join'))).toBe('HIM · 2003'));
  it('a Funko Pop: series and Pop number', () => expect(metaOf(byId('gojo'))).toBe('JJK · Pop 1110'));
  it('a figure: series and maker (figures have no year in the app), leaving out what is missing', () => {
    expect(metaOf(byId('nue'))).toBe('Jujutsu Kaisen · Good Smile');
    expect(metaOf(made('x', { type: 'Figure', name: 'Alone' }))).toBe('');
  });
  it('a Funko Pop without a number or series', () => {
    expect(metaOf(made('x', { type: 'Funko Pop', name: 'Plain' }))).toBe('');
    expect(metaOf(made('x', { type: 'Funko Pop', name: 'Plain', number: '5' }))).toBe('Pop 5');
  });
  it('a one-shot manga without volume or year', () => expect(metaOf(made('x', { type: 'Manga', name: 'Oneshot', creator: 'Tezuka' }))).toBe('Tezuka'));
});

describe('rowOf', () => {
  it('a manga volume: the title says the volume, the mark says Have', () => {
    expect(rowOf(byId('jjk3'))).toMatchObject({ id: 'jjk3', title: 'Jujutsu Kaisen, vol. 3', have: true, mark: 'Have', price: '' });
  });
  it('a wishlist item: Missing, with the most I would pay', () => {
    expect(rowOf(byId('jjk12'))).toMatchObject({ have: false, mark: 'Missing', price: 'up to 7 €' });
    expect(rowOf(byId('hounds'))).toMatchObject({ mark: 'Missing', price: 'up to 15 €' });
  });
  it('a wishlist item without a price says no price', () => {
    expect(rowOf(byId('neuro')).price).toBe('up to 8 €');
    expect(rowOf(made('x', { type: 'Book', name: 'A', creator: 'B', status: 'Wishlist' })).price).toBe('');
  });
  it('carries the cover photo, if any', () => {
    expect(rowOf({ ...byId('join'), photos: ['abc'] }).photo).toBe('abc');
    expect(rowOf(byId('join')).photo).toBeUndefined();
  });
  it('shows a very long name whole, for the screen to wrap', () => {
    const long = 'x'.repeat(300);
    expect(rowOf(made('x', { type: 'Book', name: long, creator: 'B' })).title).toBe(long);
  });
});

describe('itemFacts: the item page (nothing on it changes anything)', () => {
  it('a volume I have: every detail, and the answer', () => {
    const page = itemFacts(byId('jjk1'));
    expect(page).toMatchObject({ title: 'Jujutsu Kaisen, vol. 1', answer: 'You have it', have: true, cd: false });
    expect(Object.fromEntries(page.facts.map((f) => [f.label, f.value]))).toEqual({ Kind: 'Manga', Series: 'Jujutsu Kaisen', Volume: '1', Author: 'Gege Akutami' });
  });
  it('a CD: Artist and Year, and is drawn with its disc', () => {
    const page = itemFacts(byId('join'));
    expect(page.cd).toBe(true);
    expect(Object.fromEntries(page.facts.map((f) => [f.label, f.value]))).toEqual({ Kind: 'CD', Artist: 'HIM', Year: '2003' });
  });
  it('a Funko Pop I want: says what to pay', () => {
    const page = itemFacts(byId('pochita'));
    expect(page.answer).toBe('You don’t have it. Pay up to 12 €');
    expect(Object.fromEntries(page.facts.map((f) => [f.label, f.value]))).toMatchObject({ Kind: 'Funko Pop', Series: 'Chainsaw Man', 'Pop number': '1677' });
  });
  it('a wishlist item without a price just says it is missing', () => {
    expect(itemFacts(made('x', { type: 'Book', name: 'A', creator: 'B', status: 'Wishlist' })).answer).toBe('You don’t have it');
  });
  it('a price paid is shown for what I have', () => {
    expect(Object.fromEntries(itemFacts(made('x', { type: 'Book', name: 'A', creator: 'B' }, 9.5)).facts.map((f) => [f.label, f.value]))['Paid']).toBe('9,50 €');
  });
  it('a wishlist item never shows a price paid: the price is the most I would pay', () => {
    expect(itemFacts(byId('pochita')).facts.map((f) => f.label)).not.toContain('Paid');
  });
  it('leaves out every detail that is empty, and shows edition, publisher and genre when there are some', () => {
    const page = itemFacts(made('x', { type: 'Manga', name: 'A', creator: 'B', edition: 'Limited', publisher: 'Kodansha', genre: 'Horror', year: '1999' }));
    expect(page.facts.map((f) => f.label)).toEqual(['Kind', 'Author', 'Edition', 'Publisher', 'Genre', 'Year']);
  });
  it('knows its own photo, and a Funko Pop has no disc', () => {
    expect(itemFacts({ ...byId('nue'), photos: ['h1', 'h2'] }).photo).toBe('h1');
    expect(itemFacts(byId('nue')).cd).toBe(false);
  });
  it('has nothing that is a button: the page is only facts', () => {
    expect(Object.keys(itemFacts(byId('jjk1'))).sort()).toEqual(['answer', 'cd', 'facts', 'have', 'meta', 'photo', 'title'].sort());
  });
});
