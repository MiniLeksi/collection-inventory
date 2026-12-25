// The Search page as a whole: the head with the field and categories, and the answer under it.
import { useDeferredValue, useEffect, useMemo, useRef } from 'react';
import type { Item } from '../domain/item';
import type { SyncController } from '../sync/controller';
import { useSyncStatus } from '../ui/SyncStatus';
import { LoadWords, PhoneHead } from './PhoneFrame';
import type { PagePrefs } from './phonePrefs';
import { searchEverywhere, type Category } from './phoneSearch';
import { SearchBody, SearchHead } from './PhoneSearchPage';
import { startWords } from './phoneStart';

interface Props {
  items: readonly Item[];
  load: 'loading' | 'error' | 'ready';
  query: string;
  onQuery: (text: string) => void;
  prefs: PagePrefs;
  onPrefs: (update: (p: PagePrefs) => PagePrefs) => void;
  pictures: boolean;
  sync: SyncController;
  onOpen: (id: string) => void;
  onSettings: () => void;
  onRetry: () => void;
}

export function PhoneFindPage({ items, load, query, onQuery, prefs, onPrefs, pictures, sync, onOpen, onSettings, onRetry }: Props) {
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => field.current?.focus(), []); // ready to type as soon as the page opens (check P1)
  const typed = useDeferredValue(query); // typing stays instant if a big collection makes the answer slow
  const result = useMemo(() => searchEverywhere(items, typed, prefs.cats), [items, typed, prefs.cats]);
  const start = startWords(items.length, useSyncStatus(sync));
  const toggle = (cat: Category) =>
    onPrefs((p) => ({ ...p, cats: p.cats.includes(cat) ? (p.cats.length > 1 ? p.cats.filter((c) => c !== cat) : p.cats) : [...p.cats, cat] }));
  return (
    <>
      <PhoneHead title="Do I have this?" sync={sync} onSettings={onSettings}>
        <SearchHead ref={field} query={query} onQuery={onQuery} cats={prefs.cats} onToggle={toggle} />
      </PhoneHead>
      <main className="ph-scroll">
        {load !== 'ready' && <LoadWords load={load} onRetry={onRetry} />}
        {load === 'ready' && <SearchBody result={result} start={start} pictures={pictures} onOpen={onOpen} onSwitchOn={(cats) => onPrefs((p) => ({ ...p, cats: [...p.cats, ...cats] }))} />}
      </main>
    </>
  );
}
