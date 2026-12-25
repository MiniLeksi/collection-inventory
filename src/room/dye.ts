// The same colours on many books at once (spec K11 and K12, decision 195): on every volume of a series, saved as the
// series' own setting as its Roman numerals are, so a volume added later has them too; or on every book of one row,
// saved on each of those books. One change each, undone as one. A book coloured on its own afterwards keeps that.
import type { RoomState } from './actions';
import type { Act } from './editing';
import { actedHere } from './home';
import type { LibraryThing } from './library';
import { layoutFor } from './carpentry';
import { NOT_THERE } from './moving';
import { sameValue, seriesLookId, type RoomPart } from './parts';
import { colourIn } from './spines';
import { rootOf, type Layout } from './support';
import type { Look, Spots } from './things';

/** The two colours of a book: its own, and that of its lettering. */
export interface Colours {
  colour: string;
  ink: string;
}

/** A series as the changes here need it: its name, every name its volumes go by, and all its volumes. */
export interface DyedSeries {
  name: string;
  names: readonly string[];
  ids: readonly string[];
}

/** What a book, or a series, has of the two colours. */
type Own = Readonly<Record<string, unknown>>;
const undyed = ({ colour: _c, ink: _i, ...rest }: Own): Record<string, unknown> => rest;
const dyed = (own?: object) => !!own && ('colour' in own || 'ink' in own);

/** The looks with `change` made to those of these books; a look with nothing left in it is left out. */
export function withLooks(looks: RoomState['looks'], ids: readonly string[], change: (look: Look) => Look): Record<string, Look> {
  const all: Record<string, Look> = { ...looks };
  for (const id of ids) {
    const look = change(all[id] ?? {});
    if (Object.keys(look).length) all[id] = look;
    else delete all[id];
  }
  return all;
}

/** The parts with the series in these colours, or in none: kept under its own name, and gone from every other it goes by. */
function dyedParts(parts: readonly RoomPart[], { name, names }: DyedSeries, colours: Colours | null): RoomPart[] {
  const ids = new Set([name, ...names].map(seriesLookId));
  const bare = parts.map((p) => (p.kind === 'series' && ids.has(p.id) && dyed(p) ? (undyed(p) as RoomPart) : p));
  if (!colours) return bare;
  const id = seriesLookId(name);
  const was = bare.find((p) => p.id === id);
  return [...bare.filter((p) => p.id !== id), { ...was, id, kind: 'series', ...colours }];
}

/** The colours of the book itself as stored by now (a colour picked a moment ago may still be on its way), else as shown. */
const coloursOf = (look: Look | undefined, shown: Colours): Colours => ({ colour: colourIn(look?.colour) ?? shown.colour, ink: colourIn(look?.ink) ?? shown.ink });

function dyeAll(series: DyedSeries, { colours, say }: { colours: (state: RoomState) => Colours | null; say: string }): Act {
  return (home, _newName, stored) => {
    const { state } = home.here;
    const [now, looks] = [colours(state), withLooks(state.looks, series.ids, undyed)];
    const also = (parts: readonly RoomPart[]) => dyedParts(parts, series, now);
    if (sameValue(looks, state.looks ?? {}) && sameValue(also(stored), stored)) return { home, say: '', changed: false };
    return { home: actedHere(home, { ...state, looks, push: '' }), say, changed: true, also };
  };
}

/** Every volume of the series in the colours of the book `id`, which are `shown` on the screen. */
export const dyeSeries = ({ id, series, shown }: { id: string; series: DyedSeries; shown: Colours }): Act =>
  dyeAll(series, { colours: (s) => coloursOf(s.looks?.[id], shown), say: `All of ${series.name} has these colours now.` });

/** Every volume of the series in its first colours again. */
export const undyeSeries = (series: DyedSeries): Act => dyeAll(series, { colours: () => null, say: `All of ${series.name} has its first colours again.` });

/** The books on the board `id` stands on, with what lies on top of them. */
function rowOf(L: Layout, spots: Spots, id: string): string[] {
  const boardOf = (k: string) => rootOf(L, spots, spots[k]!.on)[0];
  const board = boardOf(id);
  return Object.keys(spots).filter((k) => L.thing(k).shape === 'book' && boardOf(k) === board);
}

function dyeRowOf(id: string, { change, say }: { change: (state: RoomState) => (look: Look) => Look; say: (n: number) => string }): Act {
  return (home) => {
    const { state } = home.here;
    if (!state.spots[id]) return { home, say: NOT_THERE, changed: false };
    const ids = rowOf(layoutFor(home.here), state.spots, id);
    const looks = withLooks(state.looks, ids, change(state));
    if (sameValue(looks, state.looks ?? {})) return { home, say: '', changed: false };
    return { home: actedHere(home, { ...state, looks, push: '' }), say: say(ids.length), changed: true };
  };
}

/** Every book on the row (or wall shelf) of the book `id` in its colours, which are `shown` on the screen. */
export const dyeRow = ({ id, shown }: { id: string; shown: Colours }): Act =>
  dyeRowOf(id, {
    change: (s) => {
      const colours = coloursOf(s.looks?.[id], shown);
      return (look) => ({ ...look, ...colours });
    },
    say: (n) => `All ${n} books there have these colours now.`,
  });

/** The books on that row without colours of their own: each as its series is, else in its first colours. */
export const undyeRow = ({ id }: { id: string }): Act => dyeRowOf(id, { change: () => undyed, say: () => 'Their own colours are off.' });

/** How many books a group has, and whether any of it was coloured (then the colours can be taken off again). */
export interface Dyeable {
  count: number;
  dyed: boolean;
}

/** The row and the series of a book, as the panel offers them. */
export function dyeables(thing: LibraryThing, { things, box }: { things: readonly LibraryThing[]; box: readonly LibraryThing[] }): { row: Dyeable; series: Dyeable } {
  const isBook = (t: LibraryThing) => ['Manga', 'Book', 'CD'].includes(t.item.type);
  const row = things.filter((t) => t.boardId === thing.boardId && isBook(t));
  const { series } = thing;
  const volumes = series ? [...things, ...box].filter((t) => t.series?.key === series.key) : [];
  return {
    row: { count: row.length, dyed: row.some((t) => dyed(t.look)) },
    series: { count: series?.ids.length ?? 0, dyed: dyed(series) || volumes.some((t) => dyed(t.look)) },
  };
}
