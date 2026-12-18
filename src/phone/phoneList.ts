// The phone's list pages (spec P2 to P4, decision 93): which things show (Show), under which headings (Group),
// in which order (Sort), with the counts and the plain words when a page is empty. Pure: no screen, no database.
import type { Item } from '../domain/item';
import { normalize } from '../domain/search';
import { missingText, missingVolumes, type Series } from '../domain/series';
import { filterValue, type PageFilter } from './phoneFilter';
import { matching, seriesOf } from './phoneMatch';
import { pageOf, rowOf, type Page, type PhoneRow } from './phoneModel';

export type Show = 'all' | 'have' | 'miss';
export type GroupBy = 'series' | 'creator' | 'kind' | 'none';
export type SortBy = 'name' | 'creator' | 'series';

export const SHOWS: readonly (readonly [Show, string])[] = [['all', 'All'], ['have', 'Have'], ['miss', 'Missing']];
/** The headings each page can group by, with the words on the buttons. The first is what a page opens with. */
export const GROUPS: Record<Page, readonly (readonly [GroupBy, string])[]> = {
  books: [['series', 'Series'], ['creator', 'Author'], ['none', 'None']],
  cds: [['creator', 'Artist'], ['none', 'None']],
  figs: [['series', 'Series'], ['kind', 'Kind'], ['none', 'None']],
};
export const SORTS: Record<Page, readonly (readonly [SortBy, string])[]> = {
  books: [['name', 'Name'], ['creator', 'Author']],
  cds: [['name', 'Album'], ['creator', 'Artist']],
  figs: [['name', 'Name'], ['series', 'Series']],
};
export const PAGE_TITLES: Record<Page, string> = { books: 'Books and manga', cds: 'CDs', figs: 'Figures and Pops' };

export interface PageOptions {
  show: Show;
  group: GroupBy;
  sort: SortBy;
  /** Keys of groups folded away (see `PageGroup.key`). Ignored while searching or filtering. */
  folded?: ReadonlySet<string>;
  /** What is typed in this page's own search box. */
  query?: string;
  filter?: PageFilter;
}

export interface PageGroup {
  /** Stable across syncs, so a folded group stays folded. */
  key: string;
  /** Empty when the page is not grouped. */
  heading: string;
  /** "13 of 14": what I have of everything under this heading, however Show is set. Empty without a heading. */
  count: string;
  /** The gaps in a series ("Missing: 7") or "Nothing missing"; empty for any other heading. */
  summary: string;
  open: boolean;
  rows: PhoneRow[];
}

export interface PageList {
  groups: PageGroup[];
  /** "27 · you have 24 · 3 missing". */
  line: string;
  /** The words for an empty page; empty when there is something to show. */
  empty: string;
}

const LAST = { books: 'Other books', cds: 'Unknown', figs: 'Other figures' } as const;
const byWords = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' });

/** What the headings of one page are made from. */
interface Ctx {
  page: Page;
  group: GroupBy;
  /** Item id → the name of the series it belongs to, built once per call (the series rules are in ADR 0007). */
  series: Map<string, string>;
  /** The heading that always goes last: "Other books", "Unknown", or none. */
  last: string;
}

function headingOf(item: Item, c: Ctx): string {
  if (c.group === 'series') return c.series.get(item.id) ?? c.last;
  if (c.group === 'creator') return item.creator?.trim() || LAST.cds;
  if (c.group === 'kind') return item.type === 'Funko Pop' ? 'Funko Pops' : 'Figures';
  return '';
}

/** Two volumes of one series, which stay in volume order whatever else is chosen. */
function volumeOrder(a: Item, b: Item, series: Map<string, string>): number {
  const same = series.has(a.id) && series.get(a.id) === series.get(b.id);
  return same && a.volume !== undefined && b.volume !== undefined ? a.volume - b.volume : 0;
}

function keyOrder(sort: SortBy, series: Map<string, string>) {
  return (a: Item, b: Item): number => {
    if (sort === 'creator') return byWords(a.creator ?? '', b.creator ?? '');
    if (sort === 'series') return byWords(series.get(a.id) ?? '\uffff', series.get(b.id) ?? '\uffff');
    return 0;
  };
}

function comparator(sort: SortBy, series: Map<string, string>) {
  const byKey = keyOrder(sort, series);
  return (a: Item, b: Item) => (sort === 'creator' ? 0 : volumeOrder(a, b, series)) || byKey(a, b) || byWords(a.names[0] ?? '', b.names[0] ?? '');
}

const have = (i: Item) => i.status === 'Owned';
const countLine = (items: readonly Item[]) => {
  const mine = items.filter(have).length;
  return `${items.length} · you have ${mine}${items.length > mine ? ` · ${items.length - mine} missing` : ''}`;
};

/** What this page is about once Filter and the page's search are applied; `found` only while searching. */
interface Narrowed {
  fit: Item[];
  found: Item[] | undefined;
}

function narrow(onPage: readonly Item[], o: PageOptions, all: { items: readonly Item[]; series: Map<string, Series> }): Narrowed {
  const { filter } = o;
  const { items, series } = all;
  const fit = filter ? onPage.filter((i) => filterValue(i, filter.by, series) === filter.value) : [...onPage];
  if (!normalize(o.query ?? '')) return { fit, found: undefined };
  const hit = new Set(matching(items, o.query!, series)); // from everything: a manga can lead to its figures
  return { fit, found: fit.filter((i) => hit.has(i)) };
}

function lineFor({ fit, found }: Narrowed): string {
  if (!found) return countLine(fit);
  return found.length ? `${found.length} found · you have ${found.filter(have).length}` : 'Nothing found on this page';
}

/** The words for a page with no rows, saying why it has none. */
function emptyWords(o: PageOptions, n: Narrowed, nothingOnPage: boolean): string {
  const show = SHOWS.find(([k]) => k === o.show)![1];
  if (n.found) return n.found.length ? `None of them under “${show}”.` : 'Check the spelling once, or look in Search: it covers every page.';
  if (nothingOnPage) return 'Nothing here yet. Add things on the laptop.';
  if (o.filter && !n.fit.length) return 'Nothing left under this filter.';
  return o.show === 'miss' ? 'Nothing missing here.' : 'You have none of these yet.';
}

/** The gaps of a series heading made only of manga: "Missing: 7", or "Nothing missing". */
function summaryOf(members: readonly Item[], c: Ctx): string {
  if (c.group !== 'series' || !members.every((m) => m.type === 'Manga')) return ''; // single books and loose figures have no volumes to miss
  return missingText(missingVolumes(members)) || 'Nothing missing';
}

/** Items under their headings, in the order of the headings. */
function under(items: readonly Item[], c: Ctx): Map<string, Item[]> {
  const by = new Map<string, Item[]>();
  for (const i of items) {
    const h = headingOf(i, c);
    by.set(h, [...(by.get(h) ?? []), i]);
  }
  return by;
}

interface Members {
  everyone: Map<string, Item[]>;
  rowsBy: Map<string, Item[]>;
  folded: ReadonlySet<string> | undefined;
}

function groupOf(heading: string, m: Members, c: Ctx): PageGroup {
  const key = `${c.page}:${c.group}:${heading}`;
  const open = !m.folded?.has(key);
  const members = m.everyone.get(heading) ?? [];
  const count = heading ? `${members.filter(have).length} of ${members.length}` : '';
  return { key, heading, count, summary: summaryOf(members, c), open, rows: open ? (m.rowsBy.get(heading) ?? []).map(rowOf) : [] };
}

/** The heading that always goes last: "Other books", "Unknown", or none. */
function lastHeading(page: Page, group: GroupBy): string {
  if (group === 'creator') return LAST.cds;
  return group === 'series' ? LAST[page === 'figs' ? 'figs' : 'books'] : '';
}

function showing(items: readonly Item[], show: Show): Item[] {
  return items.filter((i) => show === 'all' || (show === 'have') === have(i));
}

/** One list page of the phone: Books, CDs or Figures. */
export function buildPage(items: readonly Item[], page: Page, o: PageOptions): PageList {
  const onPage = items.filter((i) => pageOf(i) === page);
  const series = seriesOf(items); // from everything, so a figure's series can join a manga's
  const names = new Map([...series].map(([id, s]) => [id, s.name]));
  const c: Ctx = { page, group: o.group, series: names, last: lastHeading(page, o.group) };
  const narrowed = narrow(onPage, o, { items, series });
  // Sorted by name when grouped by series: the volumes then fall in order by themselves.
  const shown = showing(narrowed.found ?? narrowed.fit, o.show).sort(comparator(o.group === 'series' ? 'name' : o.sort, names));
  const everyone = under(onPage, c);
  const rowsBy = under(shown, c);
  const headings = [...rowsBy.keys()].sort((a, b) => Number(a === c.last) - Number(b === c.last) || byWords(a, b));
  const folded = narrowed.found || o.filter ? undefined : o.folded; // what was asked for is never folded away
  const groups = headings.map((heading) => groupOf(heading, { everyone, rowsBy, folded }, c));
  return { groups, line: lineFor(narrowed), empty: shown.length ? '' : emptyWords(o, narrowed, onPage.length === 0) };
}
