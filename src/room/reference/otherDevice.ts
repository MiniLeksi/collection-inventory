// Tests only (package P6): another laptop's change to the rooms, arriving here the way sync brings it (sync/sync.ts):
// its changes are merged into this device's change log, stamped later than anything here, by a device with its own id.
import { type CollectionDb } from '../../data/db';
import type { Change } from '../../sync/change';
import { formatStamp } from '../../sync/clock';
import { mergeChanges } from '../../sync/sync';
import { roomEdits, type RoomPart } from '../parts';

export const OTHER_DEVICE = 'other-laptop';
let seq = 0;
let wall = 0;

/** The changes another device makes to turn `before` into `after` (only what differs), merged here as sync does. */
export async function fromAnotherDevice(db: CollectionDb, { before, after }: { before: readonly RoomPart[]; after: readonly RoomPart[] }): Promise<void> {
  wall = Math.max(Date.now() + 1, wall + 1); // later than this device's last change and the other device's own last one
  const stamp = formatStamp({ wall, counter: 0 }, OTHER_DEVICE);
  const changes: Change[] = roomEdits(before, after).flatMap(({ kind, id, details }) =>
    Object.entries(details).map(([field, value]) => ({ id: crypto.randomUUID(), itemId: id, entity: kind, field, value: value ?? null, stamp, deviceId: OTHER_DEVICE, seq: ++seq })),
  );
  if (!changes.length) return;
  await db.transaction('rw', db.items, db.templates, db.roomParts, db.changes, db.meta, (tx) => mergeChanges(db, tx, changes));
}

/** The stored parts with one part changed, as another device would: `change` gives the new part, or null to take it away. */
export async function anotherDeviceChanges(db: CollectionDb, id: string, change: (part: RoomPart | undefined) => RoomPart | null): Promise<void> {
  const before = await db.roomParts.toArray();
  const now = change(before.find((p) => p.id === id));
  const after = [...before.filter((p) => p.id !== id), ...(now ? [now] : [])];
  await fromAnotherDevice(db, { before, after });
}
