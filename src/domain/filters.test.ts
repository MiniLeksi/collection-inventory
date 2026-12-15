import { describe, expect, it } from 'vitest';
import { createItem, emptyInput, type Item, type ItemInput } from './item';
import { applyFilters, filterFields, filterOptions, NO_EDITION } from './filters';

let n = 0;
const make = (patch: Partial<ItemInput>): Item => createItem({ ...emptyInput('Manga'), creator: 'Someone', ...patch }, new Date(), `i${(n += 1)}`);

const jjk = make({ names: ['Jujutsu Kaisen'], creator: 'Gege Akutami', publisher: 'Viz', year: '2019' });
const jjkLimited = make({ names: ['Jujutsu Kaisen'], creator: 'Gege Akutami', publisher: 'viz ', edition: 'Limited', status: 'Wishlist' });
const csm = make({ names: ['Chainsaw Man'], creator: 'Tatsuki Fujimoto', publisher: 'Kodansha' });
const all = [jjk, jjkLimited, csm];

describe('filterFields (decision 41)', () => {
  it('All offers Status and Edition', () => {
    expect(filterFields('All').map((f) => f.label)).toEqual(['Status', 'Edition']);
  });

  it('Wishlist offers only Edition (everything there is already on the wishlist)', () => {
    expect(filterFields('Wishlist').map((f) => f.label)).toEqual(['Edition']);
  });

  it("a type tab adds that type's own fields, with that type's labels", () => {
    expect(filterFields('Manga').map((f) => f.label)).toEqual(['Author', 'Publisher', 'Genre', 'Year', 'Status', 'Edition']);
    expect(filterFields('CD').map((f) => f.label)).toEqual(['Artist', 'Genre', 'Year', 'Status', 'Edition']);
    expect(filterFields('Funko Pop').map((f) => f.label)).toEqual(['Series', 'Manufacturer', 'Status', 'Edition']);
  });
});

describe('filterOptions', () => {
  it('lists the values in the collection once each, ignoring case and spaces, with counts', () => {
    expect(filterOptions(all, 'publisher')).toEqual([
      { value: 'kodansha', label: 'Kodansha', count: 1 },
      { value: 'viz', label: 'Viz', count: 2 },
    ]);
  });

  it('offers "No edition" for items without one', () => {
    expect(filterOptions(all, 'edition')).toEqual([
      { value: 'limited', label: 'Limited', count: 1 },
      { value: NO_EDITION, label: 'No edition', count: 2 },
    ]);
  });
});

describe('applyFilters (F4)', () => {
  it('given the Manga list, filtering by publisher "Viz" shows only Viz manga', () => {
    expect(applyFilters(all, { publisher: 'viz' })).toEqual([jjk, jjkLimited]);
  });

  it('combines filters, and no filters shows everything', () => {
    expect(applyFilters(all, { publisher: 'viz', status: 'owned' })).toEqual([jjk]);
    expect(applyFilters(all, { edition: NO_EDITION })).toEqual([jjk, csm]);
    expect(applyFilters(all, {})).toEqual(all);
  });
});
