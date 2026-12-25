// The local database on each device (ADR 0004): IndexedDB, used through the Dexie library.
// It holds four tables:
//  - items:   the collection as it stands now, ready to show on screen;
//  - changes: every add, edit and delete ever made here or received from another device (ADR 0006).
//             Items can always be rebuilt from these, and these are what sync sends to Dropbox;
//  - meta:    small bookkeeping records (this device's id and clock, how far sync got);
//  - photos:  picture bytes, stored once per content hash (decision 34). Items list the hashes they use.
//  - templates: the owner's own phone templates as they stand now (decision 117), rebuilt from their changes.
//  - roomParts: the Library and the Crypt as they stand now (ADR 0009): bookcases, places, looks…, rebuilt from their changes.
import Dexie, { type EntityTable, type Transaction } from 'dexie';
import type { Item } from '../domain/item';
import type { Template } from '../domain/template';
import { isRoomKind, type RoomPart } from '../room/parts';
import { TEMPLATE_ENTITY, type Change } from '../sync/change';
import { formatStamp, tick, type Clock } from '../sync/clock';
import { materializeRoomPart, materializeTemplate } from '../sync/merge';

export const DEFAULT_DB_NAME = 'collection-inventory';

/** Who this device is, for sync: a random id, how many changes it has made, and its hybrid clock. */
export interface DeviceState {
  deviceId: string;
  seq: number;
  clock: Clock;
}

/** How far sync got: the last own change sent, and the last change read from each other device. */
export interface SyncState {
  pushedSeq: number;
  pulled: Record<string, number>;
}

/** One stored picture. Raw bytes rather than a Blob, because older iPhones could not store Blobs reliably. */
export interface PhotoRow {
  hash: string;
  type: string;
  data: ArrayBuffer;
}

/** The weekly backup (decision 46): the folder the owner picked on this device, and when it last ran. */
export interface BackupState {
  /** A browser handle to the folder. It can be stored, but writing to it may need the owner's OK again. */
  folder?: import('./autoBackup').FolderHandle;
  lastBackupAt?: string;
}

/** The background picture of this device (F10, decision 54). */
export interface BackgroundState {
  type: string;
  data: ArrayBuffer;
}

export interface MetaRow {
  /**
   * `roomUndo`: this device's undo steps of the rooms (package P6, decision 76); checked when read, never synced.
   * `roomMark`: a new random text at every write of the `roomParts` table (decision 162); never synced.
   * `passOn`: the ids of imported changes that still have to be sent (sync/passOn.ts, B-050); never synced.
   */
  key: 'device' | 'sync' | 'backup' | 'background' | 'dropbox' | 'roomUndo' | 'roomMark' | 'passOn';
  value: DeviceState | SyncState | BackupState | BackgroundState | import('../sync/dropboxAuth').DropboxToken | import('../room/undoSteps').Steps | string | string[];
}

export class CollectionDb extends Dexie {
  items!: EntityTable<Item, 'id'>;
  changes!: EntityTable<Change, 'id'>;
  meta!: EntityTable<MetaRow, 'key'>;
  photos!: EntityTable<PhotoRow, 'hash'>;
  templates!: EntityTable<Template, 'id'>;
  roomParts!: EntityTable<RoomPart, 'id'>;

  /** Tests pass their own name, so each one gets a separate, empty database. */
  constructor(name: string = DEFAULT_DB_NAME) {
    super(name);
    // Version 1 (slices 1 and 2): items only. Kept so existing devices can be upgraded.
    this.version(1).stores({ items: 'id, type, status, createdAt' });
    // Version 2 (slice 3a): adds the change log. `[deviceId+seq]` finds this device's changes in order.
    this.version(2)
      .stores({ items: 'id, type, status, createdAt', changes: 'id, itemId, [deviceId+seq]', meta: 'key' })
      .upgrade(async (tx) => {
        // Items added before version 2 have no changes yet: record them now, so they can sync too.
        const items = (await tx.table('items').toArray()) as Item[];
        for (const item of items) await recordChanges(tx, item.id, fieldsOf(item));
      });
    // Version 3 (slice 4): photos. Photo bytes are not in the change log; sync copies them by hash (slice 3b).
    this.version(3).stores({ photos: 'hash' });
    // Version 4 (package P3a, decision 117): own templates. An older version may already have received template
    // changes from a newer device and kept them without understanding them: build those templates now.
    this.version(4)
      .stores({ templates: 'id' })
      .upgrade(async (tx) => {
        const changes = ((await tx.table('changes').toArray()) as Change[]).filter((c) => c.entity === TEMPLATE_ENTITY);
        for (const id of new Set(changes.map((c) => c.itemId))) {
          const template = materializeTemplate(id, changes);
          if (template) await tx.table('templates').put(template);
        }
      });
    // Version 5 (package P4a, ADR 0009): the rooms. Never revert it: an older app cannot open a database a newer one
    // upgraded. As in version 4, an older app may already have received room changes from a newer device and kept them.
    this.version(5)
      .stores({ roomParts: 'id, kind' })
      .upgrade(async (tx) => {
        const changes = ((await tx.table('changes').toArray()) as Change[]).filter((c) => isRoomKind(c.entity));
        for (const [id, kind] of new Map(changes.map((c) => [c.itemId, c.entity]))) {
          const part = isRoomKind(kind) ? materializeRoomPart(kind, id, changes) : null;
          if (part) await tx.table('roomParts').put(part);
        }
      });
    // Version 6 (decision 162): no new table. The rooms' table gets its first mark (markRoomParts), so that a copy kept
    // in memory can be trusted from the first read on; and an older app still open elsewhere is closed by the upgrade,
    // so nothing writes the rooms without changing the mark.
    this.version(6)
      .stores({})
      .upgrade((tx) => markRoomParts(tx).then(() => undefined));
    // A new database is made at the latest version, without the upgrades: it gets its first mark here.
    this.on('populate', (tx) => markRoomParts(tx).then(() => undefined));
  }
}

/** Where the mark of the rooms' table is kept. A name of stored data: never change it (handoff). */
export const ROOM_MARK_KEY = 'roomMark';

/**
 * Gives the `roomParts` table a new mark, so that a copy of it kept in memory (data/roomRepo.ts) is known to be old
 * (decision 162). Every write of `roomParts` must call it in the same transaction, which must include `meta`.
 * Returns the new mark.
 */
export async function markRoomParts(tx: Pick<Transaction, 'table'>): Promise<string> {
  const mark = crypto.randomUUID();
  await tx.table('meta').put({ key: ROOM_MARK_KEY, value: mark } satisfies MetaRow);
  return mark;
}

/** An item's fields as a field → value list, without the id. */
export function fieldsOf(item: Item): Record<string, unknown> {
  const { id: _id, ...fields } = item;
  return fields;
}

/** This device's state, created the first time it is needed. Must run inside a transaction that includes `meta`. */
export async function getDevice(tx: Pick<Transaction, 'table'>): Promise<DeviceState> {
  const row = (await tx.table('meta').get('device')) as MetaRow | undefined;
  if (row) return row.value as DeviceState;
  return { deviceId: crypto.randomUUID(), seq: 0, clock: { wall: 0, counter: 0 } };
}

/**
 * Records one edit: one change per field, all sharing one new clock stamp, numbered in order for this device.
 * `undefined` is stored as null, which clears the field. Must run inside a transaction with `changes` and `meta`.
 */
export async function recordChanges(tx: Pick<Transaction, 'table'>, itemId: string, fields: Record<string, unknown>): Promise<void> {
  await recordEntityChanges(tx, { id: itemId }, fields);
}

/** What a change is about: an item (no entity, as before templates), an own template or a part of the rooms. */
export interface ChangeTarget {
  id: string;
  entity?: string;
}

/** recordChanges for an item, a template or a room part. Item changes get no `entity` field at all, exactly as before. */
export async function recordEntityChanges(tx: Pick<Transaction, 'table'>, target: ChangeTarget, fields: Record<string, unknown>): Promise<void> {
  await recordManyChanges(tx, [{ target, fields }]);
}

/** One edit to record: what it is about, and its fields. */
export interface EntityEdit {
  target: ChangeTarget;
  fields: Record<string, unknown>;
}

/**
 * Records several edits in order, exactly as one recordEntityChanges after another would (each edit its own later
 * stamp, the device's numbers in order), but reading and writing the device and the change log once: saving a whole
 * Library of 2,000 places this way takes a fraction of the time (decision 143). Returns the changes written.
 */
export async function recordManyChanges(tx: Pick<Transaction, 'table'>, edits: readonly EntityEdit[]): Promise<Change[]> {
  const device = await getDevice(tx);
  let { seq, clock } = device;
  const changes: Change[] = [];
  for (const { target, fields } of edits) {
    clock = tick(clock, Date.now());
    const stamp = formatStamp(clock, device.deviceId);
    const entity = target.entity ? { entity: target.entity } : {};
    for (const [field, value] of Object.entries(fields)) {
      seq += 1;
      changes.push({ id: crypto.randomUUID(), itemId: target.id, ...entity, field, value: value ?? null, stamp, deviceId: device.deviceId, seq });
    }
  }
  await tx.table('changes').bulkAdd(changes);
  await tx.table('meta').put({ key: 'device', value: { ...device, seq, clock } } satisfies MetaRow);
  return changes;
}
