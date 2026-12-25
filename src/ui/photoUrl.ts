// Turns a stored photo hash into an address an <img> can show. The address is released when no longer used,
// so browsing many covers doesn't keep every picture in memory.
import { liveQuery, type Subscription } from 'dexie';
import { useEffect, useState } from 'react';
import type { PhotoRow } from '../data/db';
import { loadPhoto } from '../data/photos';
import { useDb } from './DbContext';

export function usePhotoUrl(hash: string | undefined): string | undefined {
  const db = useDb();
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    setUrl(undefined);
    if (!hash) return;
    let cancelled = false;
    let made: string | undefined;
    let waiting: Subscription | undefined;
    const show = (row: PhotoRow | undefined) => {
      if (cancelled || made || !row) return;
      made = URL.createObjectURL(new Blob([row.data], { type: row.type }));
      setUrl(made);
    };
    void loadPhoto(db, hash).then((row) => {
      if (row || cancelled) return show(row);
      // Not here yet: a sync shows things before their photos (B-051). It appears by itself once it has come.
      waiting = liveQuery(() => db.photos.get(hash)).subscribe({ next: show, error: () => undefined });
    });
    return () => {
      cancelled = true;
      waiting?.unsubscribe();
      if (made) URL.revokeObjectURL(made);
    };
  }, [db, hash]);
  return url;
}
