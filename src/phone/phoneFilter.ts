// The phone's Filter and "All of ..." (spec P10, decision 93): books by manga series, CDs by artist or album,
// figures and Pops by anime or manga. Tap a choice, or type to narrow them. Pure: no screen.
import { displayTitle, type Item } from '../domain/item';
import { normalize } from '../domain/search';
import type { Series } from '../domain/series';
import { seriesOf } from './phoneMatch';
import { metaOf, pageOf, type Page } from './phoneModel';

export type FilterBy = 'series' | 'creator' | 'item';

export interface PageFilter {
  by: FilterBy;
  /** A series name, an artist, or one item's id. */
  value: string;
}

export const FILTERS: Record<Page, readonly (readonly [FilterBy, string])[]> = {
  books: [['series', 'Manga series']],
  cds: [['creator', 'Artists'], ['item', 'Albums']],
  figs: [['series', 'Anime or manga']],
};

/** The artist as the headings show it: a stray space typed on the laptop does not make a second artist. */
const artistOf = (item: Item) => item.creator?.trim() ?? '';

/** What an item counts as under one filter; empty when the filter does not apply to it. */
export function filterValue(item: Item, by: FilterBy, series: Map<string, Series>): string {
  if (by === 'item') return item.id;
  if (by === 'creator') return artistOf(item);
  // Single books are never in a series (ADR 0007), so on the books page only manga answer to this one.
  return series.get(item.id)?.name ?? '';
}

/** The words on the chip that removes the filter. */
export function filterName(items: readonly Item[], filter: PageFilter): string {
  if (filter.by !== 'item') return filter.value;
  const item = items.find((i) => i.id === filter.value);
  return item ? displayTitle(item) : 'A deleted album';
}

export interface Choice {
  value: string;
  name: string;
  /** "10 of 12", or for an album its artist and year. */
  note: string;
}

export interface ChoiceList {
  by: FilterBy;
  title: string;
  items: Choice[];
}

const byWords = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' });

/** Every typed word starts some word of the name. Symbols alone narrow nothing. */
function narrowedBy(typed: string, name: string): boolean {
  const words = normalize(name).split(' ');
  return normalize(typed).split(' ').filter(Boolean).every((t) => words.some((w) => w.startsWith(t)));
}

function choiceOf(value: string, members: readonly Item[], by: FilterBy): Choice {
  if (by === 'item') return { value, name: displayTitle(members[0]!), note: metaOf(members[0]!) };
  const have = members.filter((i) => i.status === 'Owned').length;
  return { value, name: value, note: `${have} of ${members.length}` };
}

/** What there is to tap on one page, narrowed by what was typed. */
export function choicesFor(items: readonly Item[], page: Page, typed: string): ChoiceList[] {
  const series = seriesOf(items);
  const onPage = items.filter((i) => pageOf(i) === page);
  return FILTERS[page].map(([by, title]) => {
    const groups = new Map<string, Item[]>();
    for (const i of onPage) {
      const value = filterValue(i, by, series);
      if (value) groups.set(value, [...(groups.get(value) ?? []), i]);
    }
    const found = [...groups].map(([value, members]) => choiceOf(value, members, by)).filter((c) => narrowedBy(typed, c.name));
    return { by, title, items: found.sort((a, b) => byWords(a.name, b.name)) };
  });
}

export interface SeeAll {
  label: string;
  page: Page;
  filter: PageFilter;
}

/** Where "All of ..." on an item leads, or nothing for an item that belongs to no larger set. */
export function seeAllOf(items: readonly Item[], item: Item): SeeAll | undefined {
  const page = pageOf(item);
  const artist = artistOf(item);
  if (item.type === 'CD') return artist ? { label: `All by ${artist}`, page, filter: { by: 'creator', value: artist } } : undefined;
  const name = seriesOf(items).get(item.id)?.name;
  if (!name) return undefined;
  const word = item.type === 'Manga' ? 'All of' : 'All from';
  return { label: `${word} ${name}`, page, filter: { by: 'series', value: name } };
}
