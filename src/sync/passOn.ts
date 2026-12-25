// Passing on what came from a backup file (B-050). An imported change keeps the name and number of the device that made
// it, so sending "this device's own changes" leaves it out, and the other devices never hear of it. This keeps the list
// of such changes still to be sent, in the `meta` table under `passOn`.
//
// No list at all means this device never looked: it may hold things imported by a version from before B-050. Then every
// change made elsewhere is looked at once; those Dropbox already has from their own device are left out.
import type { Transaction } from 'dexie';
import { getDevice, type CollectionDb, type MetaRow } from '../data/db';
import type { Change } from './change';

const KEY = 'passOn';
type Tx = Pick<Transaction, 'table'>;

/** A change file in the online folder: whose it is, and the numbers of the changes it holds. */
export interface ChangeFile {
  deviceId: string;
  first: number;
  last: number;
}

const listOf = async (tx: Tx) => ((await tx.table('meta').get(KEY)) as MetaRow | undefined)?.value as string[] | undefined;
const keep = (tx: Tx, ids: string[]) => tx.table('meta').put({ key: KEY, value: ids } satisfies MetaRow);

/** The changes of a backup that this device does not hold yet. Ask before storing them, in the same transaction. */
export async function newHere(tx: Tx, changes: readonly Change[]): Promise<string[]> {
  const ids = [...new Set(changes.map((c) => c.id))];
  const known = new Set(await tx.table('changes').where('id').anyOf(ids).primaryKeys());
  return ids.filter((id) => !known.has(id));
}

/** Remembers imported changes, to be sent in the next round. */
export async function passOnLater(tx: Tx, ids: readonly string[]): Promise<void> {
  const waiting = await listOf(tx);
  if (waiting && ids.length > 0) await keep(tx, [...new Set([...waiting, ...ids])]);
  // no list yet: the first round looks at everything stored, these too
}

/** The changes made elsewhere that may still have to be sent. */
async function waitingIds(db: CollectionDb): Promise<string[]> {
  return db.transaction('rw', db.changes, db.meta, async (tx) => {
    const waiting = await listOf(tx);
    if (waiting) return waiting;
    const { deviceId } = await getDevice(tx);
    const foreign = await db.changes.filter((c) => c.deviceId !== deviceId).primaryKeys();
    await keep(tx, foreign);
    return foreign;
  });
}

/** These are online now: they need not be sent again. Ones imported meanwhile stay on the list. */
export async function passedOn(db: CollectionDb, ids: readonly string[]): Promise<void> {
  if (ids.length === 0) return;
  const done = new Set(ids);
  await db.transaction('rw', db.meta, async (tx) => keep(tx, ((await listOf(tx)) ?? []).filter((id) => !done.has(id))));
}

/** The imported changes to send now. `online` is asked for only when there may be some. */
export async function toPassOn(db: CollectionDb, online: () => Promise<ChangeFile[]>): Promise<Change[]> {
  const ids = await waitingIds(db);
  if (ids.length === 0) return [];
  const files = new Map<string, ChangeFile[]>();
  for (const file of await online()) files.set(file.deviceId, [...(files.get(file.deviceId) ?? []), file]);
  const isOnline = (c: Change) => !!files.get(c.deviceId)?.some((f) => f.first <= c.seq && c.seq <= f.last);
  const stored = (await db.changes.bulkGet(ids)).filter((c) => c !== undefined);
  const send = stored.filter((c) => !isOnline(c));
  const sending = new Set(send.map((c) => c.id));
  await passedOn(db, ids.filter((id) => !sending.has(id)));
  return send;
}
