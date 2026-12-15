// The background picture behind the whole app (F10), under the theme's veil so text stays readable.
import { useEffect, useState } from 'react';
import { loadBackground } from '../looks/background';
import { useDb } from './DbContext';

/** `version` changes whenever a new picture is chosen, so the layer reloads it. */
export function Backdrop({ version }: { version: number }) {
  const db = useDb();
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let made: string | null = null;
    let cancelled = false;
    void loadBackground(db).then((picture) => {
      if (cancelled || !picture) return;
      made = URL.createObjectURL(new Blob([picture.data], { type: picture.type }));
      setUrl(made);
    });
    return () => {
      cancelled = true;
      if (made) URL.revokeObjectURL(made);
      setUrl(null);
    };
  }, [db, version]);

  if (!url) return null;
  return <div className="backdrop" data-testid="backdrop" style={{ backgroundImage: `linear-gradient(var(--c-veil), var(--c-veil)), url("${url}")` }} />;
}
