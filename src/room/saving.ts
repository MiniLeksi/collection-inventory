// Both rooms as the saved parts of package P4a, and back (package P4c, check R10, decision 127). The screens save a
// home with `partsOf(home, partsNow)` and `saveRooms` (data/roomRepo.ts), and open it with `homeFrom`. Only what the
// rules know is written; any other detail or part (a wall colour, a decoration, a newer app's part) is kept as it is.
// What comes back from storage is checked: a part that is not sound is left out, and never rewritten or deleted.
import type { Bookcase, Divider, ShelfRow } from './bookcase';
import type { Furnished } from './carpentry';
import { isHangKind, type Hanging } from './hangings';
import type { Home } from './home';
import { BOX_ID, lookId, placeId, roomSettingsId, thingOf, type RoomKind, type RoomPart } from './parts';
import { looked, type Look, type Pose, type Spot, type Thing } from './things';
import type { RoomName, Wall, WallShelf } from './wall';

/** The things of a room as they look: each the owner's look applied to how it is at first. Worked out once per thing. */
export function withLooks(base: (id: string) => Thing, looks?: Readonly<Record<string, Look>>): (id: string) => Thing {
  const made = new Map<string, Thing>();
  return (id) => {
    let t = made.get(id);
    if (!t) made.set(id, (t = looked(base(id), looks?.[id])));
    return t;
  };
}

/** The details each kind of part holds for the rules. A look holds all of its details. */
const MANAGED: Partial<Record<RoomKind, readonly string[]>> = {
  room: ['bay', 'box'],
  bookcase: ['room', 'x', 'name', 'width', 'rows', 'dividers', 'shape'],
  wallShelf: ['room', 'x', 'y', 'width', 'thickness', 'name', 'plinth'],
  place: ['at'],
  box: ['order'],
  // name, top and web were the shape before P13a: a part written over drops them.
  hanging: ['room', 'shape', 'at', 'size', 'flipped', 'tilt', 'w', 'h', 'picture', 'holds', 'on', 'name', 'top', 'web'],
};
const isManaged = (kind: RoomKind) => kind === 'look' || kind in MANAGED;

/** Leaves out details that are not there, so a detail taken away is cleared in the saved part. */
const defined = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

function roomParts(room: Furnished): RoomPart[] {
  const { wall, state, hangings } = room;
  const r = wall.room;
  return [
    { id: roomSettingsId(r), kind: 'room', bay: wall.built.bay, box: wall.built.box },
    ...wall.bookcases.map((c): RoomPart => ({ kind: 'bookcase', ...defined({ id: c.id, room: r, x: c.x, name: c.name, width: c.width, rows: c.rows, dividers: c.dividers, shape: c.shape }) }) as RoomPart),
    ...wall.shelves.map((b): RoomPart => ({ kind: 'wallShelf', ...defined({ id: b.id, room: r, x: b.x, y: b.y, width: b.w, thickness: b.thickness, name: b.name, plinth: b.plinth }) }) as RoomPart),
    ...Object.entries(state.spots).map(([k, s]): RoomPart => ({ id: placeId(k), kind: 'place', at: { room: r, ...s } })),
    ...hangings.map(({ id, kind: shape, x, y, ...h }): RoomPart => ({ kind: 'hanging', ...defined({ id, room: r, shape, at: { x, y }, ...h }) }) as RoomPart),
  ];
}

/**
 * The parts that save this home, given the parts saved now (`previous`): what the rules hold is written over them,
 * their other details and parts are kept, and a part the home no longer has is gone, unless it could not be read.
 */
export function partsOf(home: Home, previous: readonly RoomPart[] = []): RoomPart[] {
  const looks = Object.entries(home.here.state.looks ?? {}).map(([k, l]): RoomPart => ({ ...l, id: lookId(k), kind: 'look' }));
  const made = [...roomParts(home.here), ...roomParts(home.there), ...looks, { id: BOX_ID, kind: 'box', order: [...home.here.state.box] } as RoomPart];
  const was = new Map(previous.map((p) => [p.id, p]));
  const ids = new Set(made.map((p) => p.id));
  const kept = previous.filter((p) => !ids.has(p.id) && (!isManaged(p.kind) || !readable(p)));
  return [...made.map((p) => over(was.get(p.id), p)), ...kept];
}

/** A part written over the one saved before: the rules' details replace theirs, the others stay. */
function over(was: RoomPart | undefined, now: RoomPart): RoomPart {
  if (!was || was.kind !== now.kind || now.kind === 'look') return now;
  const managed = MANAGED[now.kind] ?? [];
  const others = Object.fromEntries(Object.entries(was).filter(([k]) => !managed.includes(k)));
  return { ...others, ...now };
}

// ---- reading back: every detail is checked, as it comes from storage, another device, or an older or newer app

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const str = (v: unknown): v is string => typeof v === 'string';
const yes = (v: unknown): v is true => v === true;
const obj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isRoom = (v: unknown): v is RoomName => v === 'lib' || v === 'crypt';
/** A detail that may be missing; when it is there it must be sound, or the whole part is not read. */
const maybe = (v: unknown, ok: (v: unknown) => boolean) => v === undefined || ok(v);
const POSES: readonly unknown[] = ['stand', 'face', 'flat'];
const SHAPES: readonly unknown[] = ['wood', 'glass', 'stone', 'coffin'];
const isShape = (v: unknown) => SHAPES.includes(v);
const isLeft = (v: unknown) => v === 'left';

function rowFrom(v: unknown): ShelfRow | null {
  if (!obj(v) || !str(v.id) || !num(v.height) || !num(v.thickness) || !maybe(v.left, num) || !maybe(v.right, num) || !maybe(v.side, isLeft)) return null;
  return defined({ id: v.id, height: v.height, thickness: v.thickness, left: v.left, right: v.right, side: v.side }) as unknown as ShelfRow;
}

function dividerFrom(v: unknown): Divider | null {
  if (!obj(v) || !str(v.id) || !num(v.x) || !num(v.thickness) || !str(v.from) || !str(v.to) || !maybe(v.height, num)) return null;
  return defined({ id: v.id, x: v.x, thickness: v.thickness, from: v.from, to: v.to, height: v.height }) as unknown as Divider;
}

/** Every item of a list read, or null when the list or any item in it is not sound. */
function listOf<T>(v: unknown, read: (v: unknown) => T | null): T[] | null {
  if (!Array.isArray(v)) return null;
  const l = v.map(read);
  return l.every((x): x is T => x !== null) ? l : null;
}

/** Where it is and what it is called: what every wall part needs. */
const placedOnWall = (p: RoomPart) => isRoom(p.room) && num(p.x) && str(p.name);

function bookcaseFrom(p: RoomPart): Bookcase | null {
  if (!placedOnWall(p) || !maybe(p.width, num) || !maybe(p.shape, isShape)) return null;
  const rows = p.rows === undefined ? undefined : listOf(p.rows, rowFrom);
  const dividers = p.dividers === undefined ? undefined : listOf(p.dividers, dividerFrom);
  if (rows === null || rows?.length === 0 || dividers === null) return null;
  return defined({ id: p.id, x: p.x, name: p.name, width: p.width, rows, dividers, shape: p.shape }) as unknown as Bookcase;
}

function shelfFrom(p: RoomPart): WallShelf | null {
  if (!placedOnWall(p) || !num(p.y) || !num(p.width) || !maybe(p.thickness, num) || !maybe(p.plinth, yes)) return null;
  return defined({ id: p.id, x: p.x, y: p.y, w: p.width, name: p.name, thickness: p.thickness, plinth: p.plinth }) as unknown as WallShelf;
}

const isView = (v: unknown) => num(v) && Number.isInteger(v) && v > 0;

/**
 * Each saved place read once (decision 162): the rooms are read again after every change, and the parts not changed
 * are the same objects as before (data/roomRepo.ts); within one reading each place was also read six times. A part is
 * never changed in place, so its answer stays true. Callers never change the answer either: they copy it.
 */
const spotsRead = new WeakMap<object, (Spot & { room: RoomName }) | null>();

function spotFrom(at: unknown): (Spot & { room: RoomName }) | null {
  if (!obj(at)) return null;
  if (spotsRead.has(at)) return spotsRead.get(at) ?? null;
  const spot = readSpot(at);
  spotsRead.set(at, spot);
  return spot;
}

function readSpot(at: Record<string, unknown>): (Spot & { room: RoomName }) | null {
  if (!isRoom(at.room) || !str(at.on) || !num(at.x) || !POSES.includes(at.pose)) return null;
  if (!maybe(at.angle, num) || !maybe(at.flipped, yes) || !maybe(at.view, isView)) return null;
  return defined({ room: at.room, on: at.on, x: at.x, pose: at.pose as Pose, angle: at.angle || undefined, flipped: at.flipped, view: at.view }) as unknown as Spot & { room: RoomName };
}

const isPoint = (b: unknown): b is { x: number; y: number } => obj(b) && num(b.x) && num(b.y);
const positive = (v: unknown) => num(v) && v > 0;
const isHolds = (v: unknown) => obj(v) && str(v.edge) && num(v.along);
const isStuck = (v: unknown) => obj(v) && str(v.id) && str(v.side) && num(v.u) && num(v.v) && maybe(v.wall, yes);

/** The details a hanging may have, and what each must be when it has it. */
const HANG_DETAILS: ReadonlyArray<[string, (v: unknown) => boolean]> = [
  ['flipped', yes], ['tilt', num], ['w', positive], ['h', positive], ['picture', str], ['holds', isHolds], ['on', isStuck],
];

/** A hanging from its part (P13a), or null when it is not sound. */
function hangingFrom(p: RoomPart): Hanging | null {
  const { at, shape } = p;
  if (!isRoom(p.room) || !isHangKind(shape) || !isPoint(at) || !positive(p.size) || !HANG_DETAILS.every(([k, ok]) => maybe(p[k], ok))) return null;
  return defined({ id: p.id, kind: shape, x: at.x, y: at.y, size: p.size, flipped: p.flipped, tilt: p.tilt, w: p.w, h: p.h, picture: p.picture, holds: p.holds, on: p.on }) as unknown as Hanging;
}

function lookFrom(p: RoomPart): Look {
  const { id: _i, kind: _k, ...rest } = p;
  for (const k of ['w', 'h', 'k', 'ratio'] as const) if (k in rest && !(num(rest[k]) && rest[k] > 0)) delete rest[k]; // a size that is not a size is the first size
  if ('sit' in rest && !(num(rest.sit) && rest.sit > 0 && rest.sit < 1)) delete rest.sit; // hangs by no share: it stands
  return rest;
}

/** True when the part can be read: then it is the home's to keep or take away. */
function readable(p: RoomPart): boolean {
  if (p.kind === 'bookcase') return !!bookcaseFrom(p);
  if (p.kind === 'wallShelf') return !!shelfFrom(p);
  if (p.kind === 'place') return p.id.startsWith('place:') && !!spotFrom(p.at);
  if (p.kind === 'hanging') return !!hangingFrom(p);
  if (p.kind === 'room') return isRoom(p.id.slice('room:'.length));
  if (p.kind === 'look') return p.id.startsWith('look:');
  return p.kind === 'box' && p.id === BOX_ID;
}

/** How many saved parts of the rooms this version knows the kind of but cannot read: left out, and kept (spec U2). */
export const unreadCount = (parts: readonly RoomPart[]): number => parts.filter((p) => isManaged(p.kind) && !readable(p)).length;

const along = <T extends { id: string; x: number }>(l: T[]) => l.sort((a, b) => a.x - b.x || (a.id < b.id ? -1 : 1));
const ofKind = (parts: readonly RoomPart[], kind: RoomKind) => parts.filter((p) => p.kind === kind && readable(p)).sort((a, b) => (a.id < b.id ? -1 : 1));

/** One room from the parts: its wall and what stands in it, with the box and looks both rooms share. */
function roomFrom(parts: readonly RoomPart[], { room, shared }: { room: RoomName; shared: Pick<Furnished['state'], 'box' | 'looks'> & { thing: Furnished['thing'] } }): Furnished {
  const settings = parts.find((p) => p.kind === 'room' && p.id === roomSettingsId(room));
  const wall: Wall = {
    room,
    bookcases: along(ofKind(parts, 'bookcase').filter((p) => p.room === room).map((p) => bookcaseFrom(p)!)),
    shelves: along(ofKind(parts, 'wallShelf').filter((p) => p.room === room).map((p) => shelfFrom(p)!)),
    built: { bay: num(settings?.bay) ? settings.bay : 0, box: num(settings?.box) ? settings.box : 0 },
  };
  const spots: Record<string, Spot> = {};
  for (const p of ofKind(parts, 'place')) {
    const { room: r, ...spot } = spotFrom(p.at)!;
    if (r === room) spots[thingOf(p.id)] = spot;
  }
  const hangings = ofKind(parts, 'hanging').filter((p) => p.room === room).map(hangingFrom).filter((h): h is Hanging => !!h);
  const { thing, ...state } = shared;
  return { wall, state: { spots, ...state }, hangings, thing };
}

/**
 * Both rooms from their saved parts, the owner in `here`. `base` gives each thing as it is at first; the owner's
 * looks are applied to it. Parts that are not sound are left out.
 */
export function homeFrom(parts: readonly RoomPart[], { here, base }: { here: RoomName; base: (id: string) => Thing }): Home {
  const order = parts.find((p) => p.kind === 'box' && p.id === BOX_ID)?.order;
  const box = Array.isArray(order) ? [...new Set(order.filter(str))] : [];
  const looks = Object.fromEntries(ofKind(parts, 'look').map((p) => [thingOf(p.id), lookFrom(p)]));
  const shared = { box, ...(Object.keys(looks).length ? { looks } : {}), thing: withLooks(base, looks) };
  return { here: roomFrom(parts, { room: here, shared }), there: roomFrom(parts, { room: here === 'lib' ? 'crypt' : 'lib', shared }) };
}
