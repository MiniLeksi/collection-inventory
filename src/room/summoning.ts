// The Summoning's rules (package P12, spec SU1 to SU5): what a called name brings up and in what order, what the line
// above says, which names to offer, and where each thing really is. Pure: it reads the collection and the saved rooms
// and changes nothing.
import type { Item } from '../domain/item';
import { matchesQuery, normalize } from '../domain/search';
import { buildSeries, type Series } from '../domain/series';
import { libraryHome, libraryOf, likenesses, type LibraryThing } from './library';
import type { RoomPart } from './parts';

/** The most things drawn at once (decision 179). */
export const SHOWN_MOST = 200;

export interface Summoned {
  /** Books and manga, then CDs: each a row of its own. */
  books: LibraryThing[][];
  /** Figures, then Funko Pops, on one row. */
  figures: LibraryThing[][];
  total: number;
  /** How many of the total are not drawn. */
  more: number;
  answer: string;
}

const words = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
const isNumber = (w: string) => /^\d+$/.test(w);
const counted = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const listed = (all: readonly string[]) => (all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`);

/** The series of every item that has one. */
function seriesByItem(series: readonly Series[]): Map<string, Series> {
  return new Map(series.flatMap((s) => [...s.manga, ...s.figures, ...s.funko].map((i) => [i.id, s] as const)));
}

/** Found by name as in the list (decision 177), by any spelling of its series, and a number picking a volume of it. */
function finder(series: Map<string, Series>, query: string): (item: Item) => boolean {
  const typed = normalize(query).split(' ').filter(Boolean);
  const numbers = typed.filter(isNumber);
  const rest = typed.filter((w) => !isNumber(w)).join(' ');
  const spellings = new Map<Series, string[]>();
  const spelt = (s: Series) => spellings.get(s) ?? spellings.set(s, [...new Set([s.name, ...s.manga.flatMap((m) => m.names)])]).get(s)!;
  return (item) => {
    if (!typed.length) return false;
    const of = series.get(item.id);
    const all = of ? { ...item, names: [...item.names, ...spelt(of)] } : item;
    if (!numbers.length || !rest) return matchesQuery(all, query);
    return matchesQuery(all, rest) && numbers.every((n) => (of && item.volume === Number(n)) || matchesQuery(all, n));
  };
}

const nameOf = (i: Item) => i.names[0] ?? '';

/** Books of a series by volume, the series in name order, then the other books by name. */
function bookOrder(series: Map<string, Series>) {
  const key = (i: Item) => series.get(i.id)?.name ?? nameOf(i);
  return (a: Item, b: Item) => Number(!series.has(a.id)) - Number(!series.has(b.id)) || words.compare(key(a), key(b)) || (a.volume ?? Infinity) - (b.volume ?? Infinity) || words.compare(nameOf(a), nameOf(b));
}
const cdOrder = (a: Item, b: Item) => words.compare(a.creator ?? '', b.creator ?? '') || (a.year ?? 0) - (b.year ?? 0) || words.compare(nameOf(a), nameOf(b));
function figureOrder(series: Map<string, Series>) {
  const key = (i: Item) => series.get(i.id)?.name ?? '';
  return (a: Item, b: Item) => words.compare(key(a), key(b)) || words.compare(a.number ?? '', b.number ?? '') || words.compare(nameOf(a), nameOf(b));
}

/** Runs of volume numbers, as "2 to 4, 6". */
function runs(volumes: readonly number[]): string {
  const found: Array<[number, number]> = [];
  for (const v of [...volumes].sort((a, b) => a - b)) {
    const last = found.at(-1);
    if (last && v - last[1] <= 1) last[1] = v;
    else found.push([v, v]);
  }
  return found.map(([a, b]) => (a === b ? `${a}` : `${a} to ${b}`)).join(', ');
}

const owned = (i: Item) => i.status === 'Owned';
const isBook = (i: Item) => i.type === 'Manga' || i.type === 'Book';

/** True when the books found are volumes of one series, so they are counted and missed by number. */
function oneSeriesOf(books: readonly Item[], series: Map<string, Series>): boolean {
  const of = books[0] && series.get(books[0].id);
  return !!of && books.every((i) => series.get(i.id) === of && i.volume !== undefined);
}

/** What is yours: the books (of how many, when volumes are missing), then CDs, figures and Pops. */
function haves(found: readonly Item[], numbered: boolean): string {
  const books = found.filter(isBook);
  const mine = books.filter(owned).length;
  const parts: string[] = [];
  if (numbered && mine < books.length) parts.push(`${mine} of ${counted(books.length, 'volume')}`);
  else if (mine) parts.push(counted(mine, numbered ? 'volume' : 'book'));
  for (const [type, one] of [['CD', 'CD'], ['Figure', 'figure'], ['Funko Pop', 'Pop']] as const) {
    const n = found.filter((i) => i.type === type && owned(i)).length;
    if (n) parts.push(counted(n, one));
  }
  return found.some(owned) ? `You have ${listed(parts)}.` : 'You do not have any of it.';
}

const KIND: Partial<Record<Item['type'], string>> = { Figure: ' (figure)', 'Funko Pop': ' (Pop)' };

/** What is missing: volumes as runs, everything else by name; more than four are only counted. */
function missed(found: readonly Item[], numbered: boolean): string {
  const gone = found.filter((i) => !owned(i));
  if (!gone.length) return 'Nothing is missing.';
  const volumes = numbered ? gone.filter(isBook) : [];
  const names = gone.filter((i) => !volumes.includes(i)).map((i) => `${nameOf(i)}${KIND[i.type] ?? ''}`);
  if (volumes.length) names.unshift(`volume${volumes.length > 1 ? 's' : ''} ${runs(volumes.map((i) => i.volume!))}`);
  return `Missing: ${names.length > 4 ? `${gone.length} things` : names.join('; ')}.`;
}

/** The line above the shelves (spec SU3). */
function answerOf(found: readonly Item[], series: Map<string, Series>): string {
  if (!found.length) return 'Nothing like that in any room.';
  const numbered = oneSeriesOf(found.filter(isBook), series);
  return `${haves(found, numbered)} ${missed(found, numbered)}`;
}

/** Everything of a name (spec SU2). Nothing typed brings nothing. */
export function summon(items: readonly Item[], parts: readonly RoomPart[], query: string): Summoned {
  if (!normalize(query)) return { books: [], figures: [], total: 0, more: 0, answer: 'Empty. Call a name and it appears.' };
  const series = seriesByItem(buildSeries(items));
  const found = items.filter(finder(series, query));
  const of = (types: Array<Item['type']>) => found.filter((i) => types.includes(i.type));
  const groups = [
    of(['Manga', 'Book']).sort(bookOrder(series)),
    of(['CD']).sort(cdOrder),
    of(['Figure']).sort(figureOrder(series)),
    of(['Funko Pop']).sort(figureOrder(series)),
  ];
  let room = SHOWN_MOST;
  const draw = found.length ? likenesses(items, parts) : null;
  const [books, cds, figures, pops] = groups.map((group) => {
    const shown = group.slice(0, room);
    room -= shown.length;
    return shown.map((i) => draw!(i.id));
  });
  const some = (list: Array<LibraryThing[] | undefined>) => list.filter((g): g is LibraryThing[] => !!g?.length);
  return { books: some([books, cds]), figures: some([[...figures!, ...pops!]]), total: found.length, more: Math.max(0, found.length - SHOWN_MOST), answer: answerOf(found, series) };
}

/** Which things of a list a name brings up: for the glow in the other rooms (spec SU6). */
export function calledIds(items: readonly Item[], query: string): Set<string> {
  return new Set(items.filter(finder(seriesByItem(buildSeries(items)), query)).map((i) => i.id));
}

/** Up to six names worth calling: the series with the most figures and Pops, else the longest ones (spec SU1). */
export function callNames(items: readonly Item[]): string[] {
  const series = buildSeries(items);
  const figures = (s: Series) => s.figures.length + s.funko.length;
  const withFigures = series.filter(figures);
  const by = withFigures.length ? figures : (s: Series) => s.manga.length;
  return (withFigures.length ? withFigures : series).toSorted((a, b) => by(b) - by(a) || words.compare(a.name, b.name)).slice(0, 6).map((s) => s.name);
}

export interface Where {
  /** The room to go to; none for the box or the wish list. */
  room?: 'lib' | 'crypt' | 'choir';
  text: string;
}

/** On a shelf of the Library or the Crypt, or in the unpacking box they share. */
function shelved(items: readonly Item[], parts: readonly RoomPart[], id: string): Where | null {
  for (const room of ['lib', 'crypt'] as const) {
    const library = libraryOf(items, parts, room);
    const thing = library.things.find((t) => t.id === id);
    if (thing) return { room, text: `${thing.owned ? '' : 'A place is kept for it. '}In the ${room === 'lib' ? 'Library' : 'Crypt'}, on ${thing.board}.` };
    if (library.box.some((t) => t.id === id)) return { text: 'In the unpacking box.' };
  }
  return null;
}

/** Where a thing really is (spec SU5). */
export function whereIs(items: readonly Item[], parts: readonly RoomPart[], id: string): Where {
  const found = shelved(items, parts, id);
  if (found) return found;
  const { wheel } = libraryHome(items, parts).shown;
  if (wheel?.order.includes(id)) return { room: 'choir', text: wheel.missing.has(id) ? 'A place is kept for it on the wheel in the Choir.' : 'On the wheel in the Choir.' };
  return { text: items.find((i) => i.id === id)?.status === 'Wishlist' ? 'On your wish list; it has no place.' : 'It has no place yet.' };
}
