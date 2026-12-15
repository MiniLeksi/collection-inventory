// The app's top-level screen. Slice 1 (spec section 6): add, list and delete a manga, stored on this device.
import { useCallback, useEffect, useState } from 'react';
import { CollectionDb } from './data/db';
import { addItem, listItems, removeItem } from './data/itemsRepo';
import { createManga, displayTitle, type Item, type MangaInput } from './domain/item';
import { AddMangaForm } from './ui/AddMangaForm';
import { ItemList } from './ui/ItemList';

/** The three states every list must show (design.md section 3). */
type Load = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; items: Item[] };

interface Props {
  /** The database to use. Tests pass a fresh one; the real app uses the device's default database. */
  db?: CollectionDb;
  /** Asks "are you sure?". Tests pass a stand-in; the real app uses the browser's own dialog. */
  confirm?: (message: string) => boolean;
}

let defaultDb: CollectionDb | undefined;
const getDefaultDb = () => (defaultDb ??= new CollectionDb());

export default function App({ db = getDefaultDb(), confirm = (m) => window.confirm(m) }: Props) {
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [saveError, setSaveError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setLoad({ kind: 'ready', items: await listItems(db) });
    } catch {
      setLoad({ kind: 'error' });
    }
  }, [db]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function handleAdd(input: MangaInput): Promise<boolean> {
    try {
      await addItem(db, createManga(input, new Date(), crypto.randomUUID()));
      setSaveError(null);
      await refresh();
      return true;
    } catch {
      setSaveError('That could not be saved. Please try again.');
      return false;
    }
  }

  async function handleDelete(item: Item) {
    if (!confirm(`Delete "${displayTitle(item)}"?`)) return;
    await removeItem(db, item.id);
    await refresh();
  }

  return (
    <div className="app">
      <header>
        <h1 className="brand">
          Shelf<span className="brand__dot">.</span>
        </h1>
        <p className="tagline">Everything you own, so you never buy it twice.</p>
      </header>

      <div className="layout">
        <div className="layout__form">
          <AddMangaForm onAdd={handleAdd} />
          {saveError && (
            <p className="field__error" role="alert">
              {saveError}
            </p>
          )}
        </div>

        <section className="layout__list" aria-labelledby="list-title">
          <h2 className="section-title" id="list-title">
            Your collection
          </h2>
          {load.kind === 'loading' && (
            <div aria-busy="true" aria-label="Loading your collection">
              <div className="skeleton" />
            </div>
          )}
          {load.kind === 'error' && (
            <div className="state state--error" role="alert">
              <p className="state__title">Your collection could not be loaded.</p>
              <p>Nothing was lost. Try again in a moment.</p>
              <button className="button button--primary" type="button" onClick={() => void refresh()}>
                Retry
              </button>
            </div>
          )}
          {load.kind === 'ready' && load.items.length === 0 && (
            <div className="state">
              <p className="state__title">Your shelf is empty.</p>
              <p>Add your first manga with the form.</p>
            </div>
          )}
          {load.kind === 'ready' && load.items.length > 0 && <ItemList items={load.items} onDelete={(item) => void handleDelete(item)} />}
        </section>
      </div>
    </div>
  );
}
