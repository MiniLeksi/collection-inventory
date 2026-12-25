// The words on the phone's first page before anything is typed (spec P1, B-050): how much is on this phone, or why
// nothing is. Pure: no screen, no database.
import type { SyncStatus } from '../sync/controller';

const EMPTY: Record<Exclude<SyncStatus['kind'], 'error'>, string> = {
  off: 'Open Settings and connect Dropbox. Your things then come from the laptop.',
  syncing: 'Your things are on their way from Dropbox…',
  offline: 'There is no internet now. Your things come as soon as there is.',
  idle: 'Dropbox works, but it holds nothing for this phone. On the laptop, open Nevermore, look in Settings that Dropbox is connected with the same account, and wait until it says Synced.',
};

export function startWords(things: number, sync: SyncStatus): [string, string] {
  if (things === 0) return ['Nothing is on this phone yet.', sync.kind === 'error' ? `Dropbox has a problem: ${sync.message}` : EMPTY[sync.kind]];
  const here = things === 1 ? '1 thing is on this phone. To look through it' : `${things} things are on this phone. To look through them`;
  return ['Type a title, author, artist, character or anime. Typos are fine.', `${here}, press Books, CDs or Figures at the bottom.`];
}
