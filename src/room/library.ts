// What the Library shows, from the collection and the saved rooms (spec L2 to L5, package P5a). Pure: it reads, and
// changes nothing. A room nobody has arranged yet is shelved on the spot (room/shelving.ts); a saved one is shown as
// saved (room/saving.ts), except what can no longer stand there (room/drawable.ts).
import { faceWidth, pictured } from './things';
import type { Item, ItemType } from '../domain/item';
import { buildSeries, type Series } from '../domain/series';
import { arrangedHome, type Arranged } from './arranged';
import { boxThing } from './boxThings';
import type { Board } from './bookcase';
import { layoutFor } from './carpentry';
import { drawnHangings, type Drawn } from './drawnHangings';
import { roomWidth } from './hangings';
import { drawable } from './drawable';
import { fillCrypt, FIRST_CRYPT } from './firstCrypt';
import type { Home } from './home';
import { thingOfItem } from './itemThings';
import { ownPicturesFrom, type OwnPicture } from './ownPictures';
import { decorationsFrom, decorationThing, type SavedDecoration } from './decorations';
import { seriesLookId, thingOf, type RoomPart } from './parts';
import { sameData } from './sameData';
import { homeFrom, unreadCount } from './saving';
import { shelve } from './shelving';
import { dropOf } from './sitting';
import { colourIn, spineOf, type SeriesLook, type SpineLook } from './spines';
import { rectOf, rootOf, type Layout } from './support';
import { wheelOf } from './wheel';
import type { Box, Look, Spot, Spots, Thing } from './things';
import type { RoomName, Wall } from './wall';

export interface LibraryThing {
  id: string;
  item: Item;
  spot: Spot;
  /** Where it is on the wall, in the room's own units. */
  box: Box;
  /** The shelf it stands on, in the owner's words. */
  board: string;
  /** The board under it (or under its pile), and that board's bookcase when it is in one (package P7a). */
  boardId: string;
  bookcase?: string;
  /** Where its bookcase (or board) starts along the wall: the first measure of reading order. */
  column: number;
  owned: boolean;
  spine: SpineLook;
  /** Its own width and height standing, after the owner's sizes. */
  size: { w: number; h: number };
  /** A figure that sits on the edge: how far its picture hangs down below its box (spec FP8). */
  drop?: number;
  /** The owner's own choices for it, as saved, for the book panel (package P8). */
  look?: Look;
  /** The series a manga belongs to: its name, every name and id of its volumes, whether its numbers are Roman, its colours. */
  series?: InSeries;
}

export type InSeries = SeriesLook & { name: string; names: readonly string[]; ids: readonly string[] };

/** A decoration where it stands. */
export interface LibraryDecoration extends SavedDecoration {
  id: string;
  name: string;
  box: Box;
  flipped: boolean;
  board: string;
  boardId: string;
  /** The bookcase it stands in, when it is in one. */
  bookcase?: string;
}

export interface Library {
  wall: Wall;
  /** What hangs on its wall and lies on its things, where it is drawn (package P13b). */
  hangings: readonly Drawn[];
  /** Your pictures: everything of your own added, to hang again (package P13b part 4). */
  pictures: readonly OwnPicture[];
  /** The wall's width, out to what hangs past its end. */
  width: number;
  /** In reading order: bookcase by bookcase, shelf by shelf from the top, left to right, piles from the bottom. */
  things: readonly LibraryThing[];
  /** What waits in the unpacking box, in its order (package P9, spec U1). */
  box: readonly LibraryThing[];
  /** How many wait there. */
  boxed: number;
  /** The candles, jars and the rest that stand in this room, in reading order (package P13b). */
  decorations: readonly LibraryDecoration[];
  /** How many saved parts this version cannot read (spec U2). */
  unread: number;
}

/** What each room is for (spec CR2): the owner's manga and books in the Library, figures and Pops in the Crypt. */
const KINDS: Record<RoomName, readonly ItemType[]> = { lib: ['Manga', 'Book'], crypt: ['Figure', 'Funko Pop'] };
const inRoom = (room: RoomName, i: Item) => KINDS[room].includes(i.type) && i.status === 'Owned';
const inLibrary = (i: Item) => inRoom('lib', i);

// The same order on every device, whatever its language.
const words = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
const volumeOf = (i: Item) => i.volume ?? Number.MAX_SAFE_INTEGER;

interface Shelf {
  /** Each manga's series, by item id. */
  series: ReadonlyMap<string, Series>;
  items: readonly Item[];
}

const seriesKnown = new WeakMap<readonly Item[], ReadonlyMap<string, Series>>();

/** Each manga's series, worked out once per list of items: a change of the rooms leaves the items as they were (decision 162). */
function seriesByItem(items: readonly Item[]): ReadonlyMap<string, Series> {
  const known = seriesKnown.get(items);
  if (known) return known;
  const series = new Map(buildSeries(items).flatMap((s) => s.manga.map((m) => [m.id, s] as const)));
  seriesKnown.set(items, series);
  return series;
}

/** Alphabetical by series or title, the volumes of a series in order. */
function inOrder({ series, items }: Shelf): Item[] {
  const name = (i: Item) => series.get(i.id)?.name ?? i.names[0] ?? '';
  return items.toSorted((a, b) => words.compare(name(a), name(b)) || volumeOf(a) - volumeOf(b) || words.compare(a.id, b.id));
}

/** The books for a first Library: the first volume of each series that has a picture stands cover out. */
function toShelve(shelf: Shelf, home: Home) {
  const elsewhere = new Set([...Object.keys(home.there.state.spots), ...home.here.state.box]);
  const books = inOrder({ ...shelf, items: shelf.items.filter((i) => inLibrary(i) && !elsewhere.has(i.id)) });
  const faced = new Set<string>();
  return books.map((item) => {
    const key = shelf.series.get(item.id)?.key;
    const faceOut = !!key && !faced.has(key) && !!item.photos?.length;
    if (faceOut) faced.add(key);
    return { thing: home.here.thing(item.id), faceOut };
  });
}

interface Room {
  wall: Wall;
  layout: Layout;
  spots: Spots;
  hidden: readonly string[];
}

const kindFirst = (i: Item) => (i.type === 'Figure' ? 0 : 1);
const seriesOf = (i: Item) => i.series ?? '';

/** The things for a first Crypt: figures, then Pops, a series together, in alphabetical order (spec CR3). */
function toFill(shelf: Shelf, home: Home): Thing[] {
  const elsewhere = new Set([...Object.keys(home.there.state.spots), ...home.here.state.box]);
  const found = shelf.items.filter((i) => inRoom('crypt', i) && !elsewhere.has(i.id));
  const ordered = found.toSorted((a, b) => kindFirst(a) - kindFirst(b) || words.compare(seriesOf(a), seriesOf(b)) || words.compare(a.names[0] ?? '', b.names[0] ?? '') || words.compare(a.id, b.id));
  return ordered.map((i) => home.here.thing(i.id));
}

/** The room as saved, or for the first time when no bookcase of it was ever saved: the Library shelved, the Crypt furnished. */
function roomOf(shelf: Shelf, home: Home): Room {
  const { here } = home;
  if (here.wall.bookcases.length) {
    const layout = layoutFor(here);
    return { wall: here.wall, layout, ...drawable(layout, here.state.spots) };
  }
  if (here.wall.room === 'crypt') {
    const wall = { ...here.wall, bookcases: [...FIRST_CRYPT.bookcases], shelves: [...FIRST_CRYPT.shelves], built: FIRST_CRYPT.built };
    const layout = layoutFor({ ...here, wall });
    return { wall, layout, spots: fillCrypt(layout, toFill(shelf, home)), hidden: [] };
  }
  const { bookcases, spots } = shelve(toShelve(shelf, home));
  const wall = { ...here.wall, bookcases };
  return { wall, layout: layoutFor({ ...here, wall }), spots, hidden: [] };
}

function seriesLooks(shelf: Shelf, parts: readonly RoomPart[]): (id: string) => InSeries | undefined {
  const saved = new Map(parts.filter((p) => p.kind === 'series').map((p) => [p.id, p]));
  // Worked out once per series, not once per volume: with 2,000 books in series of 30 that was most of libraryOf (decision 162).
  const found = new Map<Series, InSeries>();
  return (id) => {
    const s = shelf.series.get(id);
    if (!s) return undefined;
    const known = found.get(s);
    if (known) return known;
    const names = [s.name, ...s.manga.flatMap((m) => m.names)];
    const own = names.flatMap((n) => saved.get(seriesLookId(n)) ?? []);
    const [colour, ink] = (['colour', 'ink'] as const).map((k) => own.map((p) => colourIn(p[k])).find(Boolean));
    const look = { key: s.key, name: s.name, names, ids: s.manga.map((m) => m.id), roman: own.some((p) => p.roman === true), ...(colour ? { colour } : {}), ...(ink ? { ink } : {}) };
    found.set(s, look);
    return look;
  };
}

/** A sort key for reading order: the bookcase (or other board) from the left, its shelf, the pile, then upwards. */
function readingKey({ wall, layout, spots }: Room, id: string, box: Box): { board: Board; key: number[] } {
  const [boardId] = rootOf(layout, spots, spots[id]!.on);
  const board = layout.board(boardId)!;
  let bottom = id;
  while (spots[spots[bottom]!.on]) bottom = spots[bottom]!.on;
  // A stepped bookcase's rows start at different places, so the whole bookcase sorts by where it stands.
  const column = wall.bookcases.find((c) => c.id === board.bookcase)?.x ?? board.x;
  return { board, key: [column, board.y, rectOf(layout, spots, bottom).x, -box.y] };
}

const byKey = (a: readonly number[], b: readonly number[]) => a.reduce((found, v, i) => found || v - b[i]!, 0);

const oldestFirst = (a: Item, b: Item) => words.compare(a.createdAt, b.createdAt) || words.compare(a.id, b.id);

/**
 * The owner's things with no place, which wait in the box, oldest first (spec U1, CR6): this room's own, and those of
 * the other room once that one was arranged (until then it shelves them on the spot). In an arranged Library the
 * books added or bought since; in a Crypt the figures and Pops that found no place.
 */
function newThings(shelf: Shelf, home: Home, room: Room): string[] {
  const placed = new Set([...Object.keys(room.spots), ...Object.keys(home.there.state.spots)]);
  const theirs = home.there.wall.bookcases.length > 0;
  const wanted = (i: Item) => inRoom(home.here.wall.room, i) || (theirs && inRoom(home.there.wall.room, i));
  return shelf.items.filter((i) => wanted(i) && !placed.has(i.id)).sort(oldestFirst).map((i) => i.id);
}

/** The collection and the saved rooms, opened: the home as saved and the Library as it is shown. */
function openedNow(items: readonly Item[], parts: readonly RoomPart[], name: RoomName) {
  const shelf: Shelf = { items, series: seriesByItem(items) };
  const byId = new Map(items.map((i) => [i.id, i]));
  // A place of a thing that is not an item (deleted, or a decoration not drawn yet) is left out.
  const decorations = decorationsFrom(parts);
  const known = parts.filter((p) => p.kind !== 'place' || byId.has(thingOf(p.id)) || decorations.has(thingOf(p.id)));
  const home = homeFrom(known, { here: name, base: (id) => (byId.has(id) ? thingOfItem(byId.get(id)!) : decorationThing(id, decorations.get(id)!.kind)) });
  const room = roomOf(shelf, home);
  const arranged = arrangedHome(home, { ...room, waiting: newThings(shelf, home, room) });
  // The Choir's wheel, from the rooms as shown: a CD that stands in a room or waits in the box is not on it (spec CH1).
  const wheel = wheelOf(items, { parts, home: arranged.shown });
  return { shelf, byId, decorations, home, room, arranged: { ...arranged, basis: { ...arranged.basis, wheel }, shown: { ...arranged.shown, wheel } } };
}

type Opened = ReturnType<typeof openedNow>;
let lastOpened: { items: readonly Item[]; parts: readonly RoomPart[]; name: RoomName; value: Opened } | null = null;

/**
 * As openedNow, but the last answer is kept: the screen opens the rooms after each change, and the next change reads
 * the same rooms again from the database (a new list with the same data). With 2,000 books that saves about a quarter
 * of each step (decision 143). Nothing opened is ever changed in place, so sharing it is safe.
 */
function opened(items: readonly Item[], parts: readonly RoomPart[], name: RoomName): Opened {
  if (lastOpened?.items === items && lastOpened.name === name && (lastOpened.parts === parts || sameData(lastOpened.parts, parts))) return lastOpened.value;
  lastOpened = { items, parts, name, value: openedNow(items, parts, name) };
  return lastOpened.value;
}

/** The home the owner acts on in the Library (package P6) or the Crypt (P10a): as saved, and as shown (room/arranged.ts). */
export function libraryHome(items: readonly Item[], parts: readonly RoomPart[], room: RoomName = 'lib'): Arranged {
  return opened(items, parts, room).arranged;
}

/** What the box shows: of its saved order the things the owner has (never a wish, a deleted item or a decoration). */
function boxThings({ byId, arranged }: Opened, series: (id: string) => InSeries | undefined): LibraryThing[] {
  const { here } = arranged.shown;
  return here.state.box.flatMap((id) => {
    const item = byId.get(id);
    if (item?.status !== 'Owned') return [];
    return [boxThing(item, { size: here.thing(id), look: here.state.looks?.[id], series: series(id) })];
  });
}

/** The decorations standing in the room, in reading order. */
function standing({ decorations, room }: Opened): LibraryDecoration[] {
  const found = Object.entries(room.spots).flatMap(([id, spot]) => {
    const saved = decorations.get(id);
    if (!saved) return [];
    const box = rectOf(room.layout, room.spots, id);
    const { board, key } = readingKey(room, id, box);
    return [{ drawn: { ...saved, id, name: room.layout.thing(id).name, box, flipped: !!spot.flipped, board: board.name, boardId: board.id, ...(board.bookcase ? { bookcase: board.bookcase } : {}) }, key }];
  });
  return found.sort((a, b) => byKey(a.key, b.key)).map((f) => f.drawn);
}

/** The Library (or the Crypt): its wall, everything that stands in it, and what waits in the box. */
export function libraryOf(items: readonly Item[], parts: readonly RoomPart[], name: RoomName = 'lib'): Library {
  const found = opened(items, parts, name);
  const { shelf, byId, home, room } = found;
  const series = seriesLooks(shelf, parts);
  const read = Object.entries(room.spots).filter(([id]) => byId.has(id)).map(([id, spot]) => {
    const item = byId.get(id)!;
    const box = rectOf(room.layout, room.spots, id);
    const { board, key } = readingKey(room, id, box);
    const [look, inSeries] = [home.here.state.looks?.[id], series(id)];
    const spine = spineOf(item, { look, series: inSeries });
    const chosen = { ...(look ? { look } : {}), ...(inSeries ? { series: inSeries } : {}) };
    const size = pictured(room.layout.thing(id), spot);
    const drop = room.layout.thing(id).sit ? dropOf({ box, size }) : undefined;
    const thing: LibraryThing = { id, item, spot, box, board: board.name, boardId: board.id, ...(board.bookcase ? { bookcase: board.bookcase } : {}), column: key[0]!, owned: item.status === 'Owned', spine, size, ...(drop ? { drop } : {}), ...chosen };
    return { thing, key };
  });
  read.sort((a, b) => byKey(a.key, b.key));
  const box = boxThings(found, series);
  const { here } = found.arranged.shown;
  return { wall: room.wall, hangings: drawnHangings(here), pictures: ownPicturesFrom(parts), width: roomWidth(here), things: read.map((r) => r.thing), decorations: standing(found), box, boxed: box.length, unread: unreadCount(parts) };
}

/**
 * Any item drawn as it looks, wherever it is (package P12: the Summoning shows likenesses). A CD shows its cover, the
 * owner's own photo of the case when there is one.
 */
export function likenesses(items: readonly Item[], parts: readonly RoomPart[]): (id: string) => LibraryThing {
  const { shelf, byId, arranged } = opened(items, parts, 'lib');
  const series = seriesLooks(shelf, parts);
  const { here } = arranged.shown;
  return (id) => {
    const item = byId.get(id)!;
    const look = here.state.looks?.[id];
    const cover = typeof look?.cover === 'string' ? look.cover : undefined;
    const size = here.thing(id);
    const thing = boxThing(cover ? { ...item, photos: [cover] } : item, { size, look, series: series(id) });
    const owned = item.status === 'Owned';
    if (item.type !== 'CD') return { ...thing, owned };
    const w = faceWidth({ ...size, id, shape: 'book', name: '', cd: true });
    return { ...thing, owned, spot: { ...thing.spot, pose: 'face' }, box: { ...thing.box, w } };
  };
}
