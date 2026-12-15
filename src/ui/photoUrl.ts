// Turns a stored photo hash into an address an <img> can show. The address is released when no longer used,
// so browsing many covers doesn't keep every picture in memory.
import { useEffect, useState } from 'react';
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
    void loadPhoto(db, hash).then((row) => {
      if (cancelled || !row) return;
      made = URL.createObjectURL(new Blob([row.data], { type: row.type }));
      setUrl(made);
    });
    return () => {
      cancelled = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [db, hash]);
  return url;
}
