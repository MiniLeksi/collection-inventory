// The Library's state layer (room/session.ts) for React (package P6): one session per database, opened again whenever
// the collection is read again, which is also what happens after a sync brought something (App's refresh).
import { useEffect, useState, useSyncExternalStore } from 'react';
import { roomStore } from '../../data/roomRepo';
import type { Item } from '../../domain/item';
import { useDb } from '../../ui/DbContext';
import { libraryHome } from '../library';
import { RoomSession } from '../session';

/** The session and what it shows now. */
export function useRoomSession(items: readonly Item[]) {
  const db = useDb();
  const [session] = useState(() => new RoomSession(roomStore(db), (parts) => libraryHome(items, parts)));
  useEffect(() => {
    void session.open((parts) => libraryHome(items, parts));
  }, [session, items]);
  const view = useSyncExternalStore(session.subscribe, () => session.current);
  return { session, view };
}
