// The Library's state layer (room/session.ts) for React (package P6): one session per database, opened again whenever
// the collection is read again, which is also what happens after a sync brought something (App's refresh).
import { useEffect, useState, useSyncExternalStore } from 'react';
import { roomStore } from '../../data/roomRepo';
import type { Item } from '../../domain/item';
import { useDb } from '../../ui/DbContext';
import { libraryHome } from '../library';
import { withOwn } from '../ownItems';
import { RoomSession } from '../session';

/** The session and what it shows now. */
export function useRoomSession(items: readonly Item[]) {
  const db = useDb();
  const [session] = useState(() => new RoomSession(roomStore(db), (parts, own) => libraryHome(withOwn(items, own), parts)));
  useEffect(() => {
    void session.open((parts, own) => libraryHome(withOwn(items, own), parts));
  }, [session, items]);
  const view = useSyncExternalStore(session.subscribe, () => session.current);
  return { session, view };
}
