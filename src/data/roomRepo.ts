// Saving the rooms on this device (package P4a, ADR 0009). The room screens (P5 onwards) hold the rooms as one value;
// after each edit they pass the rooms before and after it. Only what changed is recorded, as room changes in the same
// change log as items, so it syncs and goes into backups. The table is then rebuilt from the change log, so what is
// stored is always what every other device will rebuild, even when a sync arrived in between.
// The store of the room on screen (package P6, `roomStore`) reads, works out and writes each change in one transaction,
// with this device's undo steps (decision 76), which are kept in `meta` and never synced. Deleting from the unpacking
// box (package P9) deletes the item in the same transaction.
import type { Transaction } from 'dexie';
import type { Item } from '../domain/item';
import type { ItemEdits, Plan, Saved } from '../room/editing';
import { roomEdits, type RoomEdit, type RoomPart } from '../room/parts';
import type { RoomStore } from '../room/session';
import { stepsFrom, touchedOf, type Mine, type Steps } from '../room/undoSteps';
import type { Change } from '../sync/change';
import { materialize, materializeRoomPart } from '../sync/merge';
import { markRoomParts, recordManyChanges, ROOM_MARK_KEY, type CollectionDb, type DeviceState } from './db';
import { removeItem, restoreItem, updateItem } from './itemsRepo';

/** Where this device keeps its undo steps of the rooms. A name of stored data: never change it (handoff). */
export const ROOM_UNDO_KEY = 'roomUndo';

/** The rooms as they stand on this device. */
export async function loadRoom(db: CollectionDb): Promise<RoomPart[]> {
  return db.roomParts.toArray();
}

/**
 * Records edits in the change log and rebuilds each touched part from it. Must run inside a transaction with roomParts,
 * changes and meta. The log of every touched part is asked for at once, not one after the other (decision 143). Returns each
 * touched part as rebuilt, or null where it is gone, and the table's new mark (decision 162).
 */
async function recordRoomEdits(db: CollectionDb, tx: Pick<Transaction, 'table'>, edits: readonly RoomEdit[]): Promise<{ rebuilt: Map<string, RoomPart | null>; mark?: string }> {
  const rebuilt = new Map<string, RoomPart | null>();
  if (!edits.length) return { rebuilt };
  await recordManyChanges(tx, edits.map(({ kind, id, details }) => ({ target: { id, entity: kind }, fields: details })));
  // Asked all at once: the database answers them together instead of one after the other.
  const logs = await Promise.all(edits.map(({ id }) => db.changes.where('itemId').equals(id).toArray()));
  edits.forEach(({ kind, id }, i) => rebuilt.set(id, materializeRoomPart(kind, id, logs[i]!)));
  const kept = [...rebuilt.values()].filter((p): p is RoomPart => !!p);
  await db.roomParts.bulkPut(kept);
  await db.roomParts.bulkDelete([...rebuilt].filter(([, p]) => !p).map(([id]) => id));
  return { rebuilt, mark: await markRoomParts(tx) };
}

/** The stored parts after `rebuilt`, in the order the table gives them (by id), without reading the table again. */
function partsAfter(parts: readonly RoomPart[], rebuilt: ReadonlyMap<string, RoomPart | null>): RoomPart[] {
  const all = new Map(parts.map((p) => [p.id, p]));
  for (const [id, part] of rebuilt) {
    if (part) all.set(id, part);
    else all.delete(id);
  }
  return [...all.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/**
 * Records the edit that turns `before` into `after`, all of it or nothing. Throws, saving nothing, when a part has a
 * detail the change log could mistake for something else (room/parts.ts).
 */
export async function saveRooms(db: CollectionDb, before: readonly RoomPart[], after: readonly RoomPart[]): Promise<void> {
  const edits = roomEdits(before, after); // worked out first: a refused part throws before anything is written
  if (edits.length === 0) return;
  await db.transaction('rw', db.roomParts, db.changes, db.meta, (tx) => recordRoomEdits(db, tx, edits));
}

/** For the parts the next undo and redo would turn: true for a detail no other device changed last (this one did, or nobody). */
async function ownerOf(db: CollectionDb, steps: Steps): Promise<Mine> {
  const device = ((await db.meta.get('device'))?.value as DeviceState | undefined)?.deviceId;
  const latest = new Map<string, Change>();
  for (const { id, kind } of [...touchedOf(steps.past[steps.past.length - 1]), ...touchedOf(steps.future[0])]) {
    for (const change of await db.changes.where('itemId').equals(id).toArray()) {
      const key = `${id}\n${change.field}`;
      const now = latest.get(key);
      if (change.entity === kind && (!now || change.stamp > now.stamp)) latest.set(key, change);
    }
  }
  return (id, detail) => {
    const last = latest.get(`${id}\n${detail}`);
    return !last || (!!device && last.deviceId === device); // never changed at all: no other device changed it either
  };
}

/** The items `wanted` and those the next undo or redo would bring back or delete, as they are in the collection now. */
async function readItems(db: CollectionDb, steps: Steps, wanted: readonly string[]): Promise<Map<string, Item>> {
  const ids = [...wanted, ...[steps.past[steps.past.length - 1], steps.future[0]].flatMap((s) => [...(s?.items ?? []), ...(s?.status ?? [])].map((g) => g.id))];
  const found = ids.length ? await db.items.bulkGet(ids) : [];
  return new Map(found.flatMap((item) => (item ? [[item.id, item] as const] : [])));
}

async function readSaved(db: CollectionDb, parts: () => Promise<readonly RoomPart[]>, wanted: readonly string[] = []): Promise<Saved> {
  const steps = stepsFrom((await db.meta.get(ROOM_UNDO_KEY))?.value);
  return { parts: await parts(), steps, mine: await ownerOf(db, steps), items: await readItems(db, steps, wanted) };
}

/** The room parts as last read or written, and the table's mark at that moment (decision 162). */
interface Known {
  mark: string;
  parts: readonly RoomPart[];
}

/**
 * The stored parts, read inside the transaction: the copy kept in memory while the table's mark is still the one it
 * was kept with, else the whole table (2,000 books: about 40 ms, the largest part of a step). The same list comes back
 * as long as nothing was written, so what was worked out from it is known without comparing (room/library.ts).
 */
function partsReader(db: CollectionDb, known: { now: Known | null }): () => Promise<readonly RoomPart[]> {
  return async () => {
    const mark = (await db.meta.get(ROOM_MARK_KEY))?.value;
    if (known.now && mark === known.now.mark) return known.now.parts;
    const parts = await db.roomParts.toArray();
    known.now = typeof mark === 'string' ? { mark, parts } : null; // a table never marked is read every time
    return parts;
  };
}

/**
 * Deletes and brings back items as the plan says, each recorded so that it syncs. A thing brought back is as its change
 * log has it now (another device may have edited it meanwhile), or as the undo step kept it. Returns what each id is now.
 */
async function writeItems(db: CollectionDb, { remove = [], restore = [], status = [] }: ItemEdits): Promise<Map<string, Item | null>> {
  const written = new Map<string, Item | null>();
  for (const { id, status: to } of status) {
    await updateItem(db, id, { status: to });
    written.set(id, (await db.items.get(id))!);
  }
  for (const id of remove) {
    await removeItem(db, id);
    written.set(id, null);
  }
  for (const kept of restore) {
    await restoreItem(db, kept);
    const item = materialize(kept.id, await db.changes.where('itemId').equals(kept.id).toArray()) ?? kept;
    await db.items.put(item);
    written.set(kept.id, item);
  }
  return written;
}

/**
 * The rooms' store for the screen (room/session.ts). A change reads what is stored, works out what to write and writes
 * it in one transaction. An item is written only when the plan says so (**Delete** in the box, its undo and redo).
 */
export function roomStore(db: CollectionDb): RoomStore {
  const known: { now: Known | null } = { now: null };
  const parts = partsReader(db, known);
  return {
    read: () => db.transaction('r', db.roomParts, db.changes, db.meta, db.items, () => readSaved(db, parts)),
    change: async <T>(plan: (saved: Saved) => Plan<T>, wanted?: readonly string[]) => {
      const done = await db.transaction('rw', db.roomParts, db.changes, db.meta, db.items, async (tx) => {
        const saved = await readSaved(db, parts, wanted);
        const { write, steps, items, result } = plan(saved); // pure and synchronous, so the transaction stays open
        const edits = write ? roomEdits(write.before, write.after) : [];
        const { rebuilt, mark } = await recordRoomEdits(db, tx, edits);
        const written = items ? await writeItems(db, items) : undefined;
        if (steps) await db.meta.put({ key: ROOM_UNDO_KEY, value: steps });
        const after = edits.length ? partsAfter(saved.parts, rebuilt) : saved.parts;
        return { mark, saved: { ...saved, parts: after, steps: steps ?? saved.steps }, result, ...(written ? { written } : {}) };
      });
      // Kept only once the transaction is stored, with the mark it wrote. Should another window have written since,
      // the mark is no longer this one and the table is read again.
      const { mark, ...answer } = done;
      if (mark) known.now = { mark, parts: answer.saved.parts };
      return answer;
    },
  };
}
