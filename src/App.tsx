// The app's main screen (design.md section 1, Collection): type tabs, search, the grid of covers, and a panel
// for an item's details or the add / edit form. On the laptop the panel sits beside the grid; on the phone it
// fills the screen (decision 39).
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { CollectionDb } from './data/db';
import { addItem, listItems, removeItem, restoreItem, updateItem, type ItemPatch } from './data/itemsRepo';
import {
  createItem,
  displayTitle,
  emptyInput,
  inputFromItem,
  ITEM_TYPES,
  itemPatch,
  TYPE_PLURAL,
  type Item,
  type ItemInput,
  type ItemType,
} from './domain/item';
import { matchesQuery } from './domain/search';
import { DbContext } from './ui/DbContext';
import { ItemDetail } from './ui/ItemDetail';
import { ItemForm } from './ui/ItemForm';
import { ItemGrid } from './ui/ItemGrid';
import { UndoToast } from './ui/UndoToast';

/** The three states every list must show (design.md section 3). */
type Load = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; items: Item[] };
type Tab = 'All' | ItemType | 'Wishlist';
type Panel = { kind: 'none' } | { kind: 'detail'; id: string } | { kind: 'add'; initial: ItemInput } | { kind: 'edit'; id: string };

const TABS: { key: Tab; label: string }[] = [
  { key: 'All', label: 'All' },
  ...ITEM_TYPES.map((t) => ({ key: t as Tab, label: TYPE_PLURAL[t] })),
  { key: 'Wishlist', label: 'Wishlist' },
];
const inTab = (item: Item, tab: Tab) => tab === 'All' || (tab === 'Wishlist' ? item.status === 'Wishlist' : item.type === tab);

interface Props {
  /** The database to use. Tests pass a fresh one; the real app uses the device's default database. */
  db?: CollectionDb;
  /** Asks "are you sure?". Tests pass a stand-in; the real app uses the browser's own dialog. */
  confirm?: (message: string) => boolean;
  /** How long Undo stays after a delete (decision 23: 10 seconds). Tests shorten it. */
  undoMs?: number;
}

let defaultDb: CollectionDb | undefined;
const getDefaultDb = () => (defaultDb ??= new CollectionDb());

export default function App({ db = getDefaultDb(), confirm = (m) => window.confirm(m), undoMs = 10_000 }: Props) {
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [tab, setTab] = useState<Tab>('All');
  const [query, setQuery] = useState('');
  // Typing stays instant; the list catches up a moment later if filtering ever gets slow (F6).
  const deferredQuery = useDeferredValue(query);
  const [panel, setPanel] = useState<Panel>({ kind: 'none' });
  const [justBought, setJustBought] = useState<string | null>(null);
  const [undo, setUndo] = useState<Item | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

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

  // On the phone, checking in a shop is the main job: the search is ready to type into (design.md section 1).
  useEffect(() => {
    if (window.matchMedia?.('(max-width: 760px)').matches) searchRef.current?.focus();
  }, []);

  // Undo disappears after 10 seconds.
  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), undoMs);
    return () => clearTimeout(timer);
  }, [undo, undoMs]);

  const items = load.kind === 'ready' ? load.items : [];
  const visible = useMemo(() => items.filter((i) => inTab(i, tab) && matchesQuery(i, deferredQuery)), [items, tab, deferredQuery]);
  const find = (id: string) => items.find((i) => i.id === id);

  /** Runs a write; on failure shows a plain message instead of losing anything silently. */
  async function run(action: () => Promise<void>): Promise<boolean> {
    try {
      await action();
      setActionError(null);
      await refresh();
      return true;
    } catch {
      setActionError('That could not be saved. Please try again.');
      return false;
    }
  }

  function openAdd(name = '') {
    const type: ItemType = tab !== 'All' && tab !== 'Wishlist' ? tab : 'Manga';
    setPanel({ kind: 'add', initial: { ...emptyInput(type), names: [name], status: tab === 'Wishlist' ? 'Wishlist' : 'Owned' } });
  }

  async function handleAdd(input: ItemInput) {
    return run(() => addItem(db, createItem(input, new Date(), crypto.randomUUID())));
  }

  async function handleEdit(item: Item, input: ItemInput) {
    const patch = itemPatch(item, input) as ItemPatch;
    const ok = Object.keys(patch).length === 0 || (await run(() => updateItem(db, item.id, patch)));
    if (ok) setPanel({ kind: 'detail', id: item.id });
    return ok;
  }

  async function handleDelete(item: Item) {
    if (!confirm(`Delete "${displayTitle(item)}"?`)) return;
    if (await run(() => removeItem(db, item.id))) {
      setPanel({ kind: 'none' });
      setUndo(item);
    }
  }

  async function handleUndo() {
    const item = undo;
    setUndo(null);
    if (item && (await run(() => restoreItem(db, item)))) setPanel({ kind: 'detail', id: item.id });
  }

  async function handleMarkBought(item: Item) {
    if (await run(() => updateItem(db, item.id, { status: 'Owned' }))) setJustBought(item.id);
  }

  async function handleSavePrice(item: Item, price: number | undefined) {
    if (price === item.price || (await run(() => updateItem(db, item.id, { price })))) setJustBought(null);
  }

  const tabLabel = TABS.find((t) => t.key === tab)?.label ?? 'All';
  const heading = tab === 'All' ? 'Your collection' : tabLabel;
  const count = `${visible.length} ${visible.length === 1 ? 'item' : 'items'}`;
  const resultLine = deferredQuery.trim() ? `${count} match “${deferredQuery.trim()}”` : count;
  const detailItem = panel.kind === 'detail' ? find(panel.id) : undefined;
  const editItem = panel.kind === 'edit' ? find(panel.id) : undefined;
  const panelOpen = panel.kind === 'add' || !!detailItem || !!editItem;

  function listContent() {
    if (load.kind === 'loading')
      return (
        <div className="grid" aria-busy="true" aria-label="Loading your collection">
          <div className="skeleton" />
          <div className="skeleton" />
          <div className="skeleton" />
        </div>
      );
    if (load.kind === 'error')
      return (
        <div className="state state--error" role="alert">
          <p className="state__title">Your collection could not be loaded.</p>
          <p>Nothing was lost. Try again in a moment.</p>
          <button className="button button--primary" type="button" onClick={() => void refresh()}>
            Retry
          </button>
        </div>
      );
    if (items.length === 0)
      return (
        <div className="state">
          <p className="state__title">Your shelf is empty.</p>
          <p>Add the first thing you own, or something you want.</p>
          <button className="button button--primary" type="button" onClick={() => openAdd()}>
            Add your first item
          </button>
        </div>
      );
    if (visible.length === 0 && deferredQuery.trim())
      return (
        <div className="state">
          <p className="state__title">Nothing matches “{deferredQuery.trim()}”</p>
          <p>It isn't in your collection or wishlist yet.</p>
          <button className="button button--secondary" type="button" onClick={() => openAdd(deferredQuery.trim())}>
            Add it
          </button>
        </div>
      );
    if (visible.length === 0)
      return (
        <div className="state">
          <p className="state__title">No {tabLabel.toLowerCase()} yet.</p>
          <button className="button button--secondary" type="button" onClick={() => openAdd()}>
            Add one
          </button>
        </div>
      );
    return <ItemGrid items={visible} selectedId={detailItem?.id ?? editItem?.id} onOpen={(item) => setPanel({ kind: 'detail', id: item.id })} />;
  }

  return (
    <DbContext.Provider value={db}>
      <div className={`app ${panelOpen ? 'app--panel-open' : ''}`}>
        <nav className="sidebar" aria-label="Collection types">
          <div className="sidebar__brand">
            <h1 className="brand">
              Shelf<span className="brand__dot">.</span>
            </h1>
            <p className="tagline">Everything you own, so you never buy it twice.</p>
          </div>
          <ul className="tabs">
            {TABS.map((t) => (
              <li key={t.key}>
                <button type="button" className="tab" aria-pressed={tab === t.key} onClick={() => setTab(t.key)}>
                  <span>{t.label}</span>{' '}
                  <span className="tab__count">{items.filter((i) => inTab(i, t.key)).length}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <main className="main">
          <div className="main__head">
            <div>
              <h2 className="page-title" id="list-title">
                {heading}
              </h2>
              {load.kind === 'ready' && <p className="muted page-sub">{resultLine}</p>}
            </div>
            <button className="button button--primary" type="button" onClick={() => openAdd()}>
              <span aria-hidden="true">+</span>Add item
            </button>
          </div>

          <div className="search">
            <label className="search__label" htmlFor="search">
              Search names, series, authors
            </label>
            <input
              id="search"
              ref={searchRef}
              className="search__input"
              type="search"
              autoComplete="off"
              placeholder="Try “jujutsu kaizen”"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          {actionError && (
            <p className="field__error" role="alert">
              {actionError}
            </p>
          )}

          <div className="content">
            <section className="content__list" aria-labelledby="list-title">
              {listContent()}
            </section>

            {panelOpen && (
              <aside
                className="panel-side"
                aria-label={panel.kind === 'detail' ? 'Item details' : 'Item form'}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setPanel({ kind: 'none' });
                }}
              >
                {detailItem && (
                  <ItemDetail
                    item={detailItem}
                    justBought={justBought === detailItem.id}
                    onClose={() => setPanel({ kind: 'none' })}
                    onEdit={() => setPanel({ kind: 'edit', id: detailItem.id })}
                    onDelete={() => void handleDelete(detailItem)}
                    onMarkBought={() => void handleMarkBought(detailItem)}
                    onSavePrice={(price) => handleSavePrice(detailItem, price)}
                  />
                )}
                {panel.kind === 'add' && (
                  <ItemForm
                    key={JSON.stringify(panel.initial)}
                    mode="add"
                    initial={panel.initial}
                    items={items}
                    onSave={handleAdd}
                    onClose={() => setPanel({ kind: 'none' })}
                    onOpenItem={(id) => setPanel({ kind: 'detail', id })}
                  />
                )}
                {editItem && (
                  <ItemForm
                    key={editItem.id}
                    mode="edit"
                    initial={inputFromItem(editItem)}
                    items={items}
                    editingId={editItem.id}
                    onSave={(input) => handleEdit(editItem, input)}
                    onClose={() => setPanel({ kind: 'detail', id: editItem.id })}
                    onOpenItem={(id) => setPanel({ kind: 'detail', id })}
                  />
                )}
              </aside>
            )}
          </div>
        </main>

        {undo && <UndoToast title={displayTitle(undo)} onUndo={() => void handleUndo()} />}
      </div>
    </DbContext.Provider>
  );
}
