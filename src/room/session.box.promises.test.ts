// @vitest-environment node
// The promises of the unpacking box (package P9, spec U1, U4 to U7, M2 and M5): random lists of the owner's moves in
// the box and on the shelves, carpentry, whole series, Delete, undo, redo, closing and opening again, books added and edited in the
// app, and another laptop's changes arriving by sync, all through the real database. After every step:
//  - every manga and book the owner has is on a shelf or in the box, exactly once: nothing is lost or doubled (U1);
//  - an item disappears only by Delete or its redo, comes back only by undo, and no room step ever changes one (U7);
//  - the screen shows what the stored rooms and the collection give, also before it has read the items again (U6);
//  - reordering the box and deleting from it move nothing on the shelves; a refused step writes nothing (M2);
//  - without another laptop or the app's own changes: undo all the way gives the start and every item back (M5).
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CollectionDb } from '../data/db';
import { addItem, updateItem } from '../data/itemsRepo';
import { roomStore, saveRooms } from '../data/roomRepo';
import type { Item } from '../domain/item';
import type { Act } from './editing';
import type { Home } from './home';
import { libraryHome, libraryOf, type Library } from './library';
import { stepAlong, intoBox } from './moving';
import { withOwn } from './ownItems';
import { BOX_ID, placeId, type RoomPart } from './parts';
import { APP_WOOD } from './reference/appWood';
import { THING_MOVES, pick } from './reference/moves';
import { fromAnotherDevice } from './reference/otherDevice';
import { thingOfItem } from './itemThings';
import { RoomSession, SAVE_FAILED } from './session';
import { dropStack, putStackOn } from './stacks';
import { deleteFromBox, dropFromBox, moveInBox, packAt, putOn, stepInBox } from './unpacking';
import { layoutFor } from './carpentry';

/** How many random lists per test, each up to LONGEST steps. More by hand: ROOM_RUNS=100. */
const RUNS = Number(process.env.ROOM_RUNS) || 12;
const LONGEST = 30;

interface Command {
  kind: string;
  n: number[];
}

type BoxMove = (box: readonly string[], n: readonly number[], home: Home) => { act: Act; items?: string[] } | null;

const boards = (home: Home) => layoutFor(home.here).boards.map((b) => b.id);
const some = (box: readonly string[], n: number) => pick([...box], n);

/** Some that wait, as one series: from two of them to all, not always in the order of the box. */
const series = (box: readonly string[], n: readonly number[]) => {
  const from = box.slice(0, 2 + (n[3]! % box.length));
  return n[4]! % 2 ? from.toReversed() : from;
};

/** The moves of the box, as the screen makes them. */
const BOX_MOVES: Record<string, BoxMove> = {
  reorder: (box, n) => (box.length ? { act: moveInBox({ id: some(box, n[0]!)!, before: n[1]! % 4 ? some(box, n[2]!)! : null }) } : null),
  stepBox: (box, n) => (box.length ? { act: stepInBox({ id: some(box, n[0]!)!, d: n[1]! % 2 ? 1 : -1, among: box }) } : null),
  putOne: (box, n, home) => (box.length ? { act: putOn({ ids: [some(box, n[0]!)!], board: pick(boards(home), n[1]!)! }) } : null),
  putAll: (box, n, home) => (box.length ? { act: putOn({ ids: box, board: pick(boards(home), n[1]!)! }) } : null),
  dragOut: (box, n) => (box.length ? { act: dropFromBox({ id: some(box, n[0]!)!, x: (n[1]! % 1400) - 100, y: (n[2]! % 900) - 100 }) } : null),
  putStack: (box, n, home) => (box.length ? { act: putStackOn({ ids: series(box, n), name: 'Berserk', board: pick(boards(home), n[1]!)! }) } : null),
  dragStack: (box, n) => (box.length ? { act: dropStack({ ids: series(box, n), name: 'Berserk', x: (n[1]! % 1400) - 100, y: (n[2]! % 900) - 100 }) } : null),
  dragIn: (box, n, home) => {
    const id = pick(Object.keys(home.here.state.spots), n[0]!);
    return id ? { act: packAt({ id, before: n[1]! % 3 ? (some(box, n[2]!) ?? null) : null }) } : null;
  },
  delete: (box, n) => {
    const id = some(box, n[0]!);
    return id ? { act: deleteFromBox({ id, name: id }), items: [id] } : null;
  },
};
/** Moves on the shelves and carpentry that send things to the box or take them out of it. */
const SHELF_KINDS = ['step', 'intoBox', 'thing', 'wood'];
const APP_KINDS = ['add', 'edit', 'sync', 'other'];

const commandArb = (kinds: readonly string[]) => fc.record({ kind: fc.constantFrom(...kinds), n: fc.array(fc.nat(9999), { minLength: 8, maxLength: 8 }) });
const commandsArb = (app: boolean) => {
  const owner = [...Object.keys(BOX_MOVES), 'delete', 'delete', ...SHELF_KINDS, 'undo', 'undo', 'undo', 'redo', 'redo', 'reopen'];
  return fc.array(commandArb(app ? [...owner, ...APP_KINDS] : owner), { maxLength: LONGEST, size: 'max' });
};

interface Run {
  db: CollectionDb;
  session: RoomSession;
  /** The items as the screen last read them. */
  seen: Item[];
  added: number;
  /** False while a sync or an app change is not yet read by the screen. */
  told: boolean;
}

const book = (id: string, createdAt: string): Item => ({ id, type: 'Book', names: [id], status: 'Owned', createdAt, updatedAt: createdAt });
const items = (r: Run) => r.db.items.toArray();
const parts = (r: Run) => r.db.roomParts.toArray();
const arranging = (r: Run) => (stored: readonly RoomPart[], own?: Parameters<typeof withOwn>[1]) => libraryHome(withOwn(r.seen, own), stored);

async function read(r: Run): Promise<void> {
  r.seen = await items(r);
  await r.session.open(arranging(r));
  r.told = true;
}

/** What the screen shows now. */
function shown(r: Run): Library {
  const view = r.session.current;
  if (view.kind !== 'open') throw new Error('not open');
  return libraryOf(withOwn(r.seen, view.own), view.parts);
}

const shelves = (l: Library) => l.things.map((t) => `${t.id} ${t.spot.on} ${t.spot.x}`);

/** The room's own moves of things, except going to the Crypt, which comes later. */
const THINGS = Object.entries(THING_MOVES).flatMap(([name, doer]) => (name === 'walk' || name === 'carry' ? [] : [doer]));

/** How often each kind of step changed something, so that a run that only meets refusals cannot pass unnoticed. */
const did = new Map<string, number>();
const count = (kind: string, said: { say: string; changed: boolean }) => {
  expect(said.say).not.toBe(SAVE_FAILED); // a failed rule would hide behind "nothing changed"
  if (said.changed) did.set(kind, (did.get(kind) ?? 0) + 1);
};

/** One of the owner's moves in the box or on the shelves. */
function move(r: Run, { kind, n }: Command): { act: Act; items?: string[] } | null {
  const view = r.session.current;
  if (view.kind !== 'open') return null;
  const home = libraryHome(withOwn(r.seen, view.own), view.parts).shown;
  const library = shown(r);
  const box = library.box.map((t) => t.id);
  if (BOX_MOVES[kind]) return BOX_MOVES[kind](box, n, home);
  const on = pick(Object.keys(home.here.state.spots), n[0]!);
  if (kind === 'step') return on ? { act: stepAlong({ id: on, d: n[1]! % 2 ? 1 : -1, held: false }) } : null;
  if (kind === 'intoBox') return on ? { act: intoBox(on) } : null;
  const base = (id: string) => thingOfItem(withOwn(r.seen, view.own).find((i) => i.id === id)!);
  if (kind === 'thing') return { act: (h) => pick(THINGS, n[6]!)!(h, n, { base }) ?? { home: h, say: '', changed: false } };
  const make = pick(Object.values(APP_WOOD), n[0]!)!(home, n.slice(1).concat(n[0]!));
  return make ? { act: make('') } : null;
}

async function owners(r: Run, c: Command): Promise<void> {
  const made = move(r, c);
  if (!made) return;
  const [before, had, was] = [await parts(r), await items(r), shelves(shown(r))];
  const said = await r.session.act(made.act, made.items ? { items: made.items } : {});
  count(c.kind, said);
  const after = await items(r);
  if (!said.changed) expect(await parts(r)).toEqual(before);
  const gone = had.filter((i) => !after.some((a) => a.id === i.id)).map((i) => i.id);
  expect(gone).toEqual(said.changed && c.kind === 'delete' ? made.items : []);
  expect(after).toEqual(had.filter((i) => !gone.includes(i.id)));
  // Told of every sync, the screen acts on what it shows: then the box's own moves leave the shelves alone.
  if (r.told && ['reorder', 'stepBox', 'delete'].includes(c.kind)) expect(shelves(shown(r))).toEqual(was);
}

/** Undo only ever brings items back, redo only takes them away, and neither changes one that stays. */
async function turn(r: Run, way: 'undo' | 'redo'): Promise<void> {
  const [before, had] = [await parts(r), await items(r)];
  const said = await (way === 'undo' ? r.session.undo() : r.session.redo());
  const after = await items(r);
  count(way, said);
  if (said.changed && after.length !== had.length) count(`${way} of a delete`, said);
  if (!said.changed) expect([await parts(r), after]).toEqual([before, had]);
  const [fewer, more] = way === 'undo' ? [had, after] : [after, had];
  expect(more).toEqual(expect.arrayContaining(fewer));
  expect(more.length - fewer.length).toBeLessThanOrEqual(1);
}

/** Another laptop reorders the box or takes a book off its shelf, and it arrives by sync. */
async function other(r: Run, n: readonly number[]): Promise<void> {
  const before = await parts(r);
  const box = before.find((p) => p.id === BOX_ID);
  const places = before.filter((p) => p.kind === 'place');
  const order = Array.isArray(box?.order) ? (box.order as string[]) : [];
  let after: RoomPart[] | null = null;
  if (n[0]! % 2 && order.length) after = before.map((p) => (p.id === BOX_ID ? { ...p, order: order.toReversed() } : p));
  else if (places.length) after = before.filter((p) => p.id !== pick(places, n[1]!)!.id);
  if (!after) return;
  await fromAnotherDevice(r.db, { before, after });
  r.told = false;
}

async function step(r: Run, c: Command): Promise<void> {
  if (c.kind === 'undo' || c.kind === 'redo') await turn(r, c.kind);
  else if (c.kind === 'reopen') {
    r.session = new RoomSession(roomStore(r.db), arranging(r));
    await read(r);
  } else if (c.kind === 'add') {
    await addItem(r.db, book(`new-${r.added++}`, `2026-02-${String(r.added).padStart(2, '0')}`));
    await read(r);
  } else if (c.kind === 'edit') {
    const one = pick(await items(r), c.n[0]!);
    if (one) await updateItem(r.db, one.id, { edition: `edition ${c.n[1]!}` });
    await read(r);
  } else if (c.kind === 'sync') await read(r);
  else if (c.kind === 'other') await other(r, c.n);
  else await owners(r, c);
}

async function checkAfterEach(r: Run): Promise<void> {
  const [all, stored] = [await items(r), await parts(r)];
  const truth = libraryOf(all, stored);
  const everywhere = [...truth.things, ...truth.box].map((t) => t.id).sort();
  expect(everywhere).toEqual(all.map((i) => i.id).sort());
  if (!r.told) return;
  const screen = shown(r);
  expect(screen.box.map((t) => t.id)).toEqual(truth.box.map((t) => t.id));
  expect(shelves(screen)).toEqual(shelves(truth));
}

interface Start {
  items: Item[];
  parts: RoomPart[];
}

const oak: RoomPart = { id: 'c1', kind: 'bookcase', room: 'lib', x: 0, name: 'Oak' };
// Clear of the built-in chest and the unpacking box, which stand between 860 and 2185.
const elm: RoomPart = { id: 'c2', kind: 'bookcase', room: 'lib', x: 2400, name: 'Elm' };
const many = Array.from({ length: 9 }, (_, i) => book(`b${i}`, `2026-01-0${i + 1}`));
const on = (id: string, shelf: string, x: number): RoomPart => ({ id: placeId(id), kind: 'place', at: { room: 'lib', on: shelf, x, pose: 'stand' } });
/** Arranged, with three books on shelves and six new ones waiting; no box saved yet. */
const ARRANGED: Start = { items: many, parts: [oak, elm, on('b0', 'c1:s1', 0), on('b1', 'c1:s2', 40), on('b2', 'c2:s1', 0)] };
/** Never arranged: everything is shelved on the spot, and the box holds what was packed. */
const NEVER: Start = { items: many, parts: [{ id: BOX_ID, kind: 'box', order: ['b7', 'b3'] }] };

async function run(start: Start, commands: Command[], app: boolean): Promise<void> {
  const db = new CollectionDb(`box-promises-${crypto.randomUUID()}`);
  try {
    await saveRooms(db, [], start.parts);
    for (const item of start.items) await addItem(db, item);
    const r = { db, seen: [] as Item[], added: 0, told: true } as Run;
    r.session = new RoomSession(roomStore(db), arranging(r));
    await read(r);
    const [first, had] = [shown(r), await items(r)];
    for (const c of commands) {
      await step(r, c);
      await checkAfterEach(r);
    }
    if (app) return;
    while ((await r.session.undo()).changed);
    expect(await items(r)).toEqual(had);
    await read(r);
    expect(shelves(shown(r))).toEqual(shelves(first));
    expect(shown(r).box.map((t) => t.id)).toEqual(first.box.map((t) => t.id));
  } finally {
    await db.delete();
  }
}

const check = (start: Start, app: boolean) =>
  fc.assert(
    fc.asyncProperty(commandsArb(app), (commands) => run(start, commands, app)),
    { numRuns: RUNS, seed: Number(process.env.ROOM_SEED) || undefined },
  );

describe('U1–U7 the unpacking box, after every step', { timeout: 600_000 }, () => {
  it('the owner alone, arranged: nothing lost, only Delete removes an item, undo all the way gives everything back', async () => {
    await check(ARRANGED, false);
  });
  it('the owner alone, never arranged: the same', async () => {
    await check(NEVER, false);
  });
  it('with books added and edited in the app and another laptop’s changes: nothing lost, nothing overridden', async () => {
    await check(ARRANGED, true);
  });
  it('the same from a Library never arranged', async () => {
    await check(NEVER, true);
  });
  it('and the runs did change things: every kind of move, delete, and undo and redo of a delete', async () => {
    // Run once by hand: random lists do not always bring a redo straight after an undone delete (bug B-031).
    await run(ARRANGED, ['delete', 'undo', 'redo'].map((kind) => ({ kind, n: Array<number>(8).fill(0) })), false);
    const kinds = [...Object.keys(BOX_MOVES), ...SHELF_KINDS, 'undo', 'redo', 'undo of a delete', 'redo of a delete'];
    expect(kinds.filter((k) => !did.get(k))).toEqual([]);
  });
});
