// One sync round (ADR 0006): send this device's new changes, then read other devices' new changes and merge.
//
// Online layout:  changes/<deviceId>/<firstSeq>-<lastSeq>.json   (a JSON list of Change)
//  - each device writes only inside its own folder, and never the same file twice, so two devices can't clash;
//  - file names carry the change numbers, so a device knows which files it has already read without opening them.
// Safe to stop at any point: if sending fails, nothing is marked as sent and the next round sends it again;
// receiving the same change twice does no harm (changes have unique ids and merging ignores repeats).
// What came from a backup file is sent too, in this device's own folder (passOn.ts, B-050).
import Dexie, { type Transaction } from 'dexie';
import { getDevice, markRoomParts, type CollectionDb, type MetaRow, type SyncState } from '../data/db';
import { isRoomKind, type RoomKind } from '../room/parts';
import { isChange, isItemChange, TEMPLATE_ENTITY, type Change } from './change';
import { parseStamp, receive } from './clock';
import { materialize, materializeRoomPart, materializeTemplate } from './merge';
import { passedOn, toPassOn, type ChangeFile } from './passOn';
import type { RemoteStore } from './remote';

const ROOT = 'changes/';
const pad = (n: number) => String(n).padStart(10, '0');

export interface SyncResult {
  /** Changes sent: own ones, and those that came from a backup file. */
  pushed: number;
  /** Changes received from other devices. */
  pulled: number;
}

export async function syncOnce(db: CollectionDb, remote: RemoteStore): Promise<SyncResult> {
  const pushed = await push(db, remote);
  const pulled = await pull(db, remote);
  return { pushed, pulled };
}

async function readState(db: CollectionDb): Promise<SyncState> {
  const row = await db.meta.get('sync');
  return (row?.value as SyncState | undefined) ?? { pushedSeq: 0, pulled: {} };
}

interface Parcel extends ChangeFile {
  changes: Change[];
}

/**
 * The next change file of this device: its own unsent changes and the imported ones, together. The imported ones take
 * one number of this device's own at the end. They must not go in a file of their own: another device reads a file only
 * if its last number is higher than what it has read, so own changes sent after it with lower numbers would be missed.
 */
async function nextParcel(db: CollectionDb, imported: Change[]): Promise<Parcel | null> {
  return db.transaction('rw', db.changes, db.meta, async (tx) => {
    const device = await getDevice(tx);
    const { deviceId } = device;
    const first = (await readState(db)).pushedSeq + 1;
    const own = await db.changes.where('[deviceId+seq]').between([deviceId, first], [deviceId, Dexie.maxKey]).toArray();
    const changes = [...own, ...imported];
    if (changes.length === 0) return null;
    if (imported.length === 0) return { deviceId, first: own[0]!.seq, last: own[own.length - 1]!.seq, changes };
    const last = device.seq + 1;
    await db.meta.put({ key: 'device', value: { ...device, seq: last } } satisfies MetaRow);
    return { deviceId, first: own[0]?.seq ?? last, last, changes };
  });
}

async function push(db: CollectionDb, remote: RemoteStore): Promise<number> {
  const imported = await toPassOn(db, async () => (await changeFiles(remote)).map((f) => f.info));
  const parcel = await nextParcel(db, imported);
  if (!parcel) return 0;

  await remote.write(`${ROOT}${parcel.deviceId}/${pad(parcel.first)}-${pad(parcel.last)}.json`, JSON.stringify(parcel.changes));
  // Only after the upload succeeded: re-read, so a pull that ran meanwhile isn't overwritten.
  await db.transaction('rw', db.meta, async () => {
    const latest = await readState(db);
    await db.meta.put({ key: 'sync', value: { ...latest, pushedSeq: parcel.last } } satisfies MetaRow);
  });
  await passedOn(db, imported.map((c) => c.id));
  return parcel.changes.length;
}

/** Every change file online, with what its name says. */
async function changeFiles(remote: RemoteStore): Promise<{ path: string; info: ChangeFile }[]> {
  return (await remote.list(ROOT)).map((path) => ({ path, info: parsePath(path) })).filter((f): f is { path: string; info: ChangeFile } => f.info !== null);
}

/** Parses "changes/<device>/<first>-<last>.json"; null for anything else in the folder. */
function parsePath(path: string): ChangeFile | null {
  const match = /^changes\/([^/]+)\/(\d{10})-(\d{10})\.json$/.exec(path);
  if (!match) return null;
  return { deviceId: match[1]!, first: Number(match[2]), last: Number(match[3]) };
}

async function pull(db: CollectionDb, remote: RemoteStore): Promise<number> {
  const device = await db.transaction('r', db.meta, (tx) => getDevice(tx));
  const state = await readState(db);

  const todo = (await changeFiles(remote))
    .filter((f) => f.info.deviceId !== device.deviceId && f.info.last > (state.pulled[f.info.deviceId] ?? 0))
    .sort((a, b) => a.info.first - b.info.first);

  let count = 0;
  // One file at a time, each applied in its own transaction: an interrupted pull keeps what it finished.
  for (const { path, info } of todo) {
    const received = changesIn(await remote.read(path));
    await applyReceived(db, received, info.deviceId, info.last);
    count += received.length;
  }
  return count;
}

/** The changes in a change file. A damaged file gives only its sound changes, or none, and never stops the sync (B-041). */
function changesIn(text: string): Change[] {
  try {
    const read: unknown = JSON.parse(text);
    return Array.isArray(read) ? read.filter(isChange) : [];
  } catch {
    return [];
  }
}

async function applyReceived(db: CollectionDb, received: Change[], fromDevice: string, lastSeq: number): Promise<void> {
  await db.transaction('rw', db.items, db.templates, db.roomParts, db.changes, db.meta, async (tx) => {
    await mergeChanges(db, tx, received);
    const state = await readState(db);
    const pulled = { ...state.pulled, [fromDevice]: Math.max(state.pulled[fromDevice] ?? 0, lastSeq) };
    await db.meta.put({ key: 'sync', value: { ...state, pulled } } satisfies MetaRow);
  });
}

/** Rebuilds every touched item, own template and room part from all of its changes, local and received. */
async function rebuildTouched(db: CollectionDb, received: Change[]): Promise<void> {
  for (const itemId of new Set(received.filter(isItemChange).map((c) => c.itemId))) {
    const item = materialize(itemId, await db.changes.where('itemId').equals(itemId).toArray());
    if (item) await db.items.put(item);
    else await db.items.delete(itemId);
  }
  for (const templateId of new Set(received.filter((c) => c.entity === TEMPLATE_ENTITY).map((c) => c.itemId))) {
    const template = materializeTemplate(templateId, await db.changes.where('itemId').equals(templateId).toArray());
    if (template) await db.templates.put(template);
    else await db.templates.delete(templateId);
  }
  for (const [partId, kind] of new Map(received.filter((c) => isRoomKind(c.entity)).map((c) => [c.itemId, c.entity as RoomKind]))) {
    const part = materializeRoomPart(kind, partId, await db.changes.where('itemId').equals(partId).toArray());
    if (part) await db.roomParts.put(part);
    else await db.roomParts.delete(partId);
  }
  // A change of a kind this version does not know (made by a newer version) is only stored, to be passed on.
}

/**
 * Stores changes from elsewhere (another device, or a backup file) and rebuilds every item, own template and room
 * part they touch from all of its changes. Shared by sync and by import (decision 45). Must run inside a
 * transaction with items, templates, roomParts, changes and meta.
 */
export async function mergeChanges(db: CollectionDb, tx: Pick<Transaction, 'table'>, received: Change[]): Promise<void> {
  await db.changes.bulkPut(received);
  await rebuildTouched(db, received);
  if (received.some((c) => isRoomKind(c.entity))) await markRoomParts(tx); // the rooms in memory are old now (decision 162)

  // Move this device's clock past everything received, so its next edit counts as later.
  const device = await getDevice(tx);
  let clock = device.clock;
  for (const change of received) clock = receive(clock, parseStamp(change.stamp).clock, Date.now());
  await db.meta.put({ key: 'device', value: { ...device, clock } } satisfies MetaRow);
}
