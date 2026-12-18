// Saving the rooms on this device (package P4a, ADR 0009). The room screens (P5 onwards) hold the rooms as one value;
// after each edit they pass the rooms before and after it. Only what changed is recorded, as room changes in the same
// change log as items, so it syncs and goes into backups. The table is then rebuilt from the change log, so what is
// stored is always what every other device will rebuild, even when a sync arrived in between.
import { roomEdits, type RoomPart } from '../room/parts';
import { materializeRoomPart } from '../sync/merge';
import { recordEntityChanges, type CollectionDb } from './db';

/** The rooms as they stand on this device. */
export async function loadRoom(db: CollectionDb): Promise<RoomPart[]> {
  return db.roomParts.toArray();
}

/**
 * Records the edit that turns `before` into `after`, all of it or nothing. Throws, saving nothing, when a part has a
 * detail the change log could mistake for something else (room/parts.ts).
 */
export async function saveRooms(db: CollectionDb, before: readonly RoomPart[], after: readonly RoomPart[]): Promise<void> {
  const edits = roomEdits(before, after); // worked out first: a refused part throws before anything is written
  if (edits.length === 0) return;
  await db.transaction('rw', db.roomParts, db.changes, db.meta, async (tx) => {
    for (const { kind, id, details } of edits) await recordEntityChanges(tx, { id, entity: kind }, details);
    for (const { kind, id } of edits) {
      const part = materializeRoomPart(kind, id, await db.changes.where('itemId').equals(id).toArray());
      if (part) await db.roomParts.put(part);
      else await db.roomParts.delete(id);
    }
  });
}
