// The Library's state layer (room/session.ts) for React (package P6): one session per database, opened again whenever
// the collection is read again, which is also what happens after a sync brought something (App's refresh).
import { useEffect, useState, useSyncExternalStore } from 'react';
import { roomStore } from '../../data/roomRepo';
import type { Item } from '../../domain/item';
import { useDb } from '../../ui/DbContext';
import { libraryHome } from '../library';
import type { RoomName } from '../wall';
import { withOwn } from '../ownItems';
import { RoomSession } from '../session';

/** The session and what it shows now. */
export function useRoomSession(items: readonly Item[], room: RoomName = 'lib') {
  const db = useDb();
  const [session] = useState(() => new RoomSession(roomStore(db), (parts, own) => libraryHome(withOwn(items, own), parts, room)));
  useEffect(() => {
    void session.open((parts, own) => libraryHome(withOwn(items, own), parts, room));
  }, [session, items, room]);
  const view = useSyncExternalStore(session.subscribe, () => session.current);
  return { session, view };
}
