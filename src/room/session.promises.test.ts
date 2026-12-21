// @vitest-environment node
// The promises of the room on screen (package P6, spec M2 to M7, decision 135): random lists of the owner's actions
// (those of P4c, in the Library), undo, redo, closing and opening again, and another laptop's moves made on its own,
// older copy of the rooms and arriving by sync, all through the real database. After every step:
//  - the screen holds exactly what is stored, and no item or item change is ever written (M2, M7);
//  - after an action, what is stored opens as exactly the room the rules made (R10 through the session);
//  - a refused action, undo or redo writes nothing (M2);
//  - undo and redo never change a detail another laptop set last (M6);
//  - without another laptop: every room promise of P4c holds, and undo all the way gives the start (M5).
// From package P7a also the carpentry as the app makes it (reference/appWood.ts), saying yes or no when the room asks
// first, and another laptop's carpentry under its own mark (spec W8 to W10): no new part ever takes a stored name.
// From package P8 also the book panel's changes (reference/appLooks.ts): sizes, colours, words, photos, poses, moving
// to another shelf and the series' Roman numerals (spec K2 to K9).
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CollectionDb } from '../data/db';
import { addItem } from '../data/itemsRepo';
import { roomStore, saveRooms } from '../data/roomRepo';
import type { Item } from '../domain/item';
import { savedArrangement } from './arranged';
import type { Arrange, Done } from './editing';
import { newId } from './home';
import { thingOfItem } from './itemThings';
import { libraryHome } from './library';
import { roomEdits, seriesLookId, type RoomPart } from './parts';
import { prototypeStart } from './reference/homes';
import { THING_MOVES, type Doer, type Move } from './reference/moves';
import { fromAnotherDevice } from './reference/otherDevice';
import { APP_LOOKS, APP_SERIES } from './reference/appLooks';
import { APP_WOOD } from './reference/appWood';
import { pictureOf } from './reference/picture';
import { brokenPromises } from './reference/promises';
import { WOOD_MOVES } from './reference/woodwork';
import { partsOf } from './saving';
import { RoomSession } from './session';
import type { Thing } from './things';

/** How many random lists per test, each up to LONGEST steps (about 20 s here). More by hand: ROOM_RUNS=100. */
const RUNS = Number(process.env.ROOM_RUNS) || 12;
const LONGEST = 30;
/** The session is the Library's: walking and carrying to the Crypt come with the Crypt (P10). */
const { walk: _walk, carry: _carry, ...THINGS } = THING_MOVES;
const ALL: Record<string, Doer> = { ...THINGS, ...WOOD_MOVES };

type Command = { t: 'act'; move: Move } | { t: 'app'; move: Move } | { t: 'undo' } | { t: 'redo' } | { t: 'reopen' } | { t: 'other'; move: Move } | { t: 'sync' };
/** The app's own actions: carpentry and the book panel. */
const APP_DOERS = { ...APP_WOOD, ...APP_LOOKS };
const APP = Object.keys(APP_DOERS);

const moveArb = (kinds: readonly string[]) => fc.record({ kind: fc.constantFrom(...kinds), n: fc.array(fc.nat(9999), { minLength: 8, maxLength: 8 }) });
function commandsArb({ kinds, others, app }: { kinds: readonly string[]; others: boolean; app: boolean }) {
  const command: fc.Arbitrary<Command> = fc.oneof(
    { weight: 12, arbitrary: moveArb(kinds).map((move): Command => ({ t: 'act', move })) },
    { weight: app ? 8 : 0, arbitrary: moveArb(APP).map((move): Command => ({ t: 'app', move })) },
    { weight: 4, arbitrary: fc.constant<Command>({ t: 'undo' }) },
    { weight: 2, arbitrary: fc.constant<Command>({ t: 'redo' }) },
    { weight: 1, arbitrary: fc.constant<Command>({ t: 'reopen' }) },
    { weight: others ? 3 : 0, arbitrary: moveArb(app ? [...Object.keys(THINGS), ...APP] : Object.keys(THINGS)).map((move): Command => ({ t: 'other', move })) },
    { weight: others ? 1 : 0, arbitrary: fc.constant<Command>({ t: 'sync' }) },
  );
  return fc.array(command, { maxLength: LONGEST, size: 'max' });
}

/** Each detail that changed between two lists of parts, as `id|detail` (`_deleted` when a part came or went). */
const changedDetails = (before: readonly RoomPart[], after: readonly RoomPart[]) =>
  roomEdits(before, after).flatMap(({ id, details }) => Object.keys(details).map((d) => `${id}|${d}`));
const valueOf = (parts: readonly RoomPart[], key: string) => {
  const [id, detail] = key.split('|') as [string, string];
  const part = parts.find((p) => p.id === id);
  return detail === '_deleted' ? !part : part?.[detail];
};

/** Where a run starts: the rooms as stored, how they are shown, and the collection's items. */
interface Start {
  name: string;
  parts: RoomPart[];
  arrange: Arrange;
  base: (id: string) => Thing;
  owned: ReadonlySet<string>;
  items: Item[];
}

interface Run {
  db: CollectionDb;
  arrange: Arrange;
  base: (id: string) => Thing;
  session: RoomSession;
  /** The other laptop's own copy of the rooms: older than what is stored here until a sync. */
  other: RoomPart[];
  /** Details another laptop set last, with the value it set. */
  theirs: Map<string, unknown>;
  items: { rows: Item[]; changes: number };
  /** A sync arrived and the screen has not been told yet (the app tells it by reading the collection again). */
  untold: boolean;
}

const stored = (r: Run) => r.db.roomParts.toArray();
const shownOf = (r: Run, parts: readonly RoomPart[]) => r.arrange(parts).shown;
const nothing = (home: Done['home']): Done => ({ home, say: '', changed: false });

async function act(r: Run, move: Move): Promise<void> {
  const before = await stored(r);
  let done: Done | null = null;
  const said = await r.session.act((home) => (done = ALL[move.kind]!(home, move.n, { base: r.base }) ?? nothing(home)));
  const after = await stored(r);
  if (!said.changed) expect(after).toEqual(before);
  else expect(pictureOf(shownOf(r, after))).toEqual(pictureOf(done!.home)); // what is stored opens as the room the rules made
  for (const key of changedDetails(before, after)) r.theirs.delete(key); // the owner changed it now
}

/** The owner's carpentry and book changes as the app makes them; when the room asks first, yes or no as the move says (spec W8). */
async function appAct(r: Run, move: Move): Promise<void> {
  const before = await stored(r);
  const view = r.session.current;
  // Nothing to do it to: a press that does nothing, which still meets the room as stored, as a refused one does.
  const make = (view.kind === 'open' ? APP_DOERS[move.kind]!(r.arrange(view.parts).shown, move.n, { base: r.base }) : null) ?? (() => nothing);
  let done: Done | null = null;
  const watched = (made: ReturnType<typeof make>): ReturnType<typeof make> => (home, name, parts) => (done = made(home, name, parts));
  let said = await r.session.act(watched(make()));
  if (said.ask) {
    expect(await stored(r)).toEqual(before); // asking writes nothing
    if (move.n[7]! % 3) said = await r.session.act(watched(make(said.ask.question)));
  }
  const after = await stored(r);
  if (!said.changed) expect(after).toEqual(before);
  else expect(pictureOf(shownOf(r, after))).toEqual(pictureOf(done!.home)); // what is stored opens as the room the rules made
  if (said.changed && move.kind === 'roman') expect(romanSaved(after, move.n)).toBe(move.n[1]! % 2 === 0); // the tick is kept (spec K6)
  const ids = new Set(before.map((p) => p.id));
  if (said.made) expect(ids.has(said.made)).toBe(false); // W10: a new part never takes a stored name
  for (const key of changedDetails(before, after)) r.theirs.delete(key);
}

/** Whether the stored parts say the series a `roman` move names has Roman numerals. */
const romanSaved = (parts: readonly RoomPart[], n: readonly number[]) => parts.some((p) => p.kind === 'series' && p.id === seriesLookId(APP_SERIES[n[0]! % 2]!) && p.roman === true);

async function turn(r: Run, way: 'undo' | 'redo'): Promise<void> {
  const before = await stored(r);
  const said = await (way === 'undo' ? r.session.undo() : r.session.redo());
  const after = await stored(r);
  if (!said.changed) expect(after).toEqual(before);
  for (const [key, value] of r.theirs) expect([way, key, valueOf(after, key)]).toEqual([way, key, value]);
}

/** The other laptop's own mark, so its new parts are named apart from this one's (decision 146). */
const THEIR_MARK = 'theirs00';

/** The other laptop's move: a thing moved, or its own carpentry, named with its own mark (yes to any question). */
function theirMove(r: Run, shown: Done['home'], move: Move): Done | null {
  if (move.kind in THINGS) return THINGS[move.kind]!(shown, move.n, { base: r.base });
  const make = APP_DOERS[move.kind]!(shown, move.n, { base: r.base });
  const name = (start: string, also: readonly string[] = []) => newId(shown, `${start}${THEIR_MARK}-`, [...r.other.map((p) => p.id), ...also]);
  const first = make?.()(shown, name, r.other);
  return first?.ask ? make!(first.ask.question)(shown, name, r.other) : (first ?? null);
}

/** The other laptop makes one move on its own copy, which then arrives here by sync. */
async function other(r: Run, move: Move): Promise<void> {
  const { basis, shown } = r.arrange(r.other);
  const done = theirMove(r, shown, move);
  if (!done?.changed) return;
  const [was, now] = [partsOf(basis, r.other), partsOf(done.home, r.other)];
  const before = await stored(r);
  await fromAnotherDevice(r.db, { before: was, after: now });
  const after = await stored(r);
  for (const key of changedDetails(before, after)) r.theirs.set(key, valueOf(after, key));
  r.other = now;
  // Half the time the app reads again, as after a sync; otherwise the owner's next press meets the room as stored.
  if (move.n[7]! % 2) await r.session.open();
  else r.untold = true;
}

async function step(r: Run, c: Command): Promise<void> {
  if (c.t !== 'other' && c.t !== 'sync') r.untold = false; // every change, undo and redo shows what is stored after it
  if (c.t === 'act') await act(r, c.move);
  else if (c.t === 'app') await appAct(r, c.move);
  else if (c.t === 'undo' || c.t === 'redo') await turn(r, c.t);
  else if (c.t === 'other') await other(r, c.move);
  else if (c.t === 'sync') r.other = await stored(r);
  else await reopen(r);
}

/** The app closed and opened again: a new session (with a new mark), the same undo and redo. */
async function reopen(r: Run): Promise<void> {
  const was = r.session.current;
  r.session = new RoomSession(roomStore(r.db), r.arrange);
  await r.session.open();
  expect(r.session.current).toMatchObject({ canUndo: was.kind === 'open' && was.canUndo, canRedo: was.kind === 'open' && was.canRedo });
}

async function checkAfterEach(r: Run, { owned, others }: { owned: ReadonlySet<string>; others: boolean }): Promise<void> {
  const parts = await stored(r);
  if (!r.untold) expect(r.session.current).toMatchObject({ kind: 'open', parts });
  expect(await r.db.items.toArray()).toEqual(r.items.rows);
  expect(await r.db.changes.filter((c) => c.entity === undefined).count()).toBe(r.items.changes);
  if (!others) expect(brokenPromises(shownOf(r, parts), owned)).toEqual([]);
}

/** The approved Library of the prototype, arranged, with the Crypt beside it. */
async function prototypeLibrary(): Promise<Start> {
  const start = await prototypeStart('lib');
  const items = ['item-1', 'item-2'].map((id): Item => ({ id, type: 'Book', names: [id], status: 'Owned', createdAt: '', updatedAt: '' }));
  return { name: 'the approved Library', parts: partsOf(start.home), arrange: (p) => savedArrangement(p, start.base), base: start.base, owned: start.owned, items };
}

/** A collection never arranged: the first arrangement is shown, and saved with the first change (M1). */
function firstArrangement(): Start {
  const manga = Array.from({ length: 14 }, (_, i): Item => ({ id: `m${i}`, type: 'Manga', names: [i < 9 ? 'Berserk' : 'Claymore'], volume: (i % 9) + 1, status: 'Owned', createdAt: '', updatedAt: '' }));
  const items = [...manga, { id: 'w1', type: 'Book', names: ['Dracula'], status: 'Wishlist', createdAt: '', updatedAt: '' } as Item];
  const byId = new Map(items.map((i) => [i.id, i]));
  const owned = new Set(manga.map((m) => m.id));
  return { name: 'a first arrangement', parts: [], arrange: (p) => libraryHome(items, p), base: (id) => thingOfItem(byId.get(id)!), owned, items };
}

async function checkRuns(start: Start, { doers, others, app = false }: { doers: readonly string[]; others: boolean; app?: boolean }): Promise<void> {
  await fc.assert(
    fc.asyncProperty(commandsArb({ kinds: doers, others, app }), async (commands) => {
      const db = new CollectionDb(`session-promises-${crypto.randomUUID()}`);
      try {
        await saveRooms(db, [], start.parts);
        for (const item of start.items) await addItem(db, item);
        const items = { rows: await db.items.toArray(), changes: await db.changes.filter((c) => c.entity === undefined).count() };
        const r: Run = { db, arrange: start.arrange, base: start.base, session: new RoomSession(roomStore(db), start.arrange), other: start.parts, theirs: new Map(), items, untold: false };
        await r.session.open();
        for (const c of commands) {
          await step(r, c);
          await checkAfterEach(r, { owned: start.owned, others });
        }
        if (others) return;
        while ((await r.session.undo()).changed);
        expect(pictureOf(shownOf(r, await stored(r)))).toEqual(pictureOf(shownOf(r, start.parts)));
        expect((await stored(r)).filter((p) => p.kind === 'series' && p.roman === true)).toEqual([]); // the tick is undone too
      } finally {
        await db.delete();
      }
    }),
    { numRuns: RUNS, seed: Number(process.env.ROOM_SEED) || undefined },
  );
}

describe('M2–M7 the room on screen, after every step', { timeout: 600_000 }, () => {
  // B-035, found by a random run (seed 1892199239): the bookcase added after an undone one took the undone one's name,
  // and with it the change the other laptop had made to that one meanwhile.
  it('B-035: a bookcase added after an undone one never takes its name, so nothing done to the old one comes with it', async () => {
    const start = await prototypeLibrary();
    const db = new CollectionDb(`session-promises-${crypto.randomUUID()}`);
    try {
      await saveRooms(db, [], start.parts);
      for (const item of start.items) await addItem(db, item);
      const items = { rows: await db.items.toArray(), changes: 0 };
      const r: Run = { db, arrange: start.arrange, base: start.base, session: new RoomSession(roomStore(db), start.arrange), other: start.parts, theirs: new Map(), items, untold: false };
      await r.session.open();
      const n = [0, 0, 0, 0, 0, 0, 0, 0];
      const theirBoard = { kind: 'board', n: [699, 0, 0, 0, 0, 0, 0, 0] };
      const steps = [{ t: 'app', move: { kind: 'addCase', n } }, { t: 'sync' }, { t: 'undo' }, { t: 'other', move: theirBoard }, { t: 'app', move: { kind: 'addCase', n } }] as Command[];
      for (const c of steps) await step(r, c);
    } finally {
      await db.delete();
    }
  });
  it('the owner alone in the approved Library: things and carpentry, undo, redo, reopening; every promise, and undo all the way gives the start', async () => {
    await checkRuns(await prototypeLibrary(), { doers: Object.keys(ALL), others: false });
  });
  it('the owner alone in a Library never arranged: the first change saves it, undo all the way shows the same first arrangement', async () => {
    await checkRuns(firstArrangement(), { doers: Object.keys(THINGS), others: false });
  });
  it('with another laptop moving things on its own copy: nothing of theirs is undone, the screen is what is stored', async () => {
    await checkRuns(await prototypeLibrary(), { doers: Object.keys(THINGS), others: true });
  });
  it('with another laptop, both starting from a Library never arranged', async () => {
    await checkRuns(firstArrangement(), { doers: Object.keys(THINGS), others: true });
  });
  it('W8–W10 the owner alone, with the carpentry as the app makes it: every promise, and undo all the way gives the start', async () => {
    await checkRuns(await prototypeLibrary(), { doers: Object.keys(THINGS), others: false, app: true });
  });
  it('W8–W10 the owner alone in a Library never arranged, with the app’s carpentry', async () => {
    await checkRuns(firstArrangement(), { doers: Object.keys(THINGS), others: false, app: true });
  });
  it('W8–W10 with another laptop doing carpentry too, under its own mark: nothing of theirs is undone, no name clashes', async () => {
    await checkRuns(await prototypeLibrary(), { doers: Object.keys(THINGS), others: true, app: true });
  });
});
