// Saving the rooms on this device (package P4a, ADR 0009). The room screens (P5 onwards) hold the rooms as one value;
// after each edit they pass the rooms before and after it. Only what changed is recorded, as room changes in the same
// change log as items, so it syncs and goes into backups. The table is then rebuilt from the change log, so what is
// stored is always what every other device will rebuild, even when a sync arrived in between.
// The store of the room on screen (package P6, `roomStore`) reads, works out and writes each change in one transaction,
// with this device's undo steps (decision 76), which are kept in `meta` and never synced.
import type { Transaction } from 'dexie';
import type { Plan, Saved } from '../room/editing';
import { roomEdits, type RoomEdit, type RoomPart } from '../room/parts';
import type { RoomStore } from '../room/session';
import { stepsFrom, touchedOf, type Mine, type Steps } from '../room/undoSteps';
import type { Change } from '../sync/change';
import { materializeRoomPart } from '../sync/merge';
import { recordManyChanges, type CollectionDb, type DeviceState } from './db';

/** Where this device keeps its undo steps of the rooms. A name of stored data: never change it (handoff). */
export const ROOM_UNDO_KEY = 'roomUndo';

/** The rooms as they stand on this device. */
export async function loadRoom(db: CollectionDb): Promise<RoomPart[]> {
  return db.roomParts.toArray();
}

/**
 * Records edits in the change log and rebuilds each touched part from it. Must run inside a transaction with roomParts,
 * changes and meta. The log of every touched part is asked for at once, not one after the other (decision 143). Returns each
 * touched part as rebuilt, or null where it is gone.
 */
async function recordRoomEdits(db: CollectionDb, tx: Pick<Transaction, 'table'>, edits: readonly RoomEdit[]): Promise<Map<string, RoomPart | null>> {
  const rebuilt = new Map<string, RoomPart | null>();
  if (!edits.length) return rebuilt;
  await recordManyChanges(tx, edits.map(({ kind, id, details }) => ({ target: { id, entity: kind }, fields: details })));
  // Asked all at once: the database answers them together instead of one after the other.
  const logs = await Promise.all(edits.map(({ id }) => db.changes.where('itemId').equals(id).toArray()));
  edits.forEach(({ kind, id }, i) => rebuilt.set(id, materializeRoomPart(kind, id, logs[i]!)));
  const kept = [...rebuilt.values()].filter((p): p is RoomPart => !!p);
  await db.roomParts.bulkPut(kept);
  await db.roomParts.bulkDelete([...rebuilt].filter(([, p]) => !p).map(([id]) => id));
  return rebuilt;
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

async function readSaved(db: CollectionDb): Promise<Saved> {
  const steps = stepsFrom((await db.meta.get(ROOM_UNDO_KEY))?.value);
  return { parts: await db.roomParts.toArray(), steps, mine: await ownerOf(db, steps) };
}

/**
 * The rooms' store for the screen (room/session.ts). A change reads what is stored, works out what to write and writes
 * it in one transaction, which does not include the items: a room change can never write an item.
 */
export function roomStore(db: CollectionDb): RoomStore {
  return {
    read: () => db.transaction('r', db.roomParts, db.changes, db.meta, () => readSaved(db)),
    change: <T>(plan: (saved: Saved) => Plan<T>) =>
      db.transaction('rw', db.roomParts, db.changes, db.meta, async (tx) => {
        const saved = await readSaved(db);
        const { write, steps, result } = plan(saved); // pure and synchronous, so the transaction stays open
        const edits = write ? roomEdits(write.before, write.after) : [];
        const rebuilt = await recordRoomEdits(db, tx, edits);
        if (steps) await db.meta.put({ key: ROOM_UNDO_KEY, value: steps });
        const parts = edits.length ? partsAfter(saved.parts, rebuilt) : saved.parts;
        return { saved: { parts, steps: steps ?? saved.steps, mine: saved.mine }, result };
      }),
  };
}
