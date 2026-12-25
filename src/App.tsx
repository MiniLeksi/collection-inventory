// The app's main screen (design.md section 1). Two views:
//  - Collection: type tabs, search, filters (F4) and the grid of covers;
//  - Series: every series, or one series' page with its missing volumes (F7, F15);
//  - Library: the books on the shelves of the gothic room, behind "Try the new rooms" (spec L1 to L10);
//  - Settings: Looks (theme, font, zoom, background, effects: F8–F12) and Your data (export, import, backup: F17).
// Either view opens an item's details or the add / edit form in a panel: beside the grid on the laptop,
// full screen on the phone (decision 39). The phone also has a bottom bar (decision 43).
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { canBackUpToFolder, getBackupState, runFolderBackup } from './data/autoBackup';
import { CollectionDb, type BackupState } from './data/db';
import { addItem, listItems, removeItem, restoreItem, updateItem, type ItemPatch } from './data/itemsRepo';
import { applyFilters, type Filters } from './domain/filters';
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
import { buildSeries, missingText, missingVolumes, seriesKeyOf } from './domain/series';
import { DbContext } from './ui/DbContext';
import { FilterBar } from './ui/FilterBar';
import { ItemDetail } from './ui/ItemDetail';
import { ItemForm } from './ui/ItemForm';
import { ItemGrid } from './ui/ItemGrid';
import { SeriesList, SeriesPage, seriesCounts } from './ui/SeriesViews';
import { confetti, createFx } from './looks/fx';
import { applyLooks, loadLooks, saveLooks, stepZoom, zoomKey, type Looks } from './looks/looks';
import { SyncController } from './sync/controller';
import { waitingForCode } from './sync/dropboxAuth';
import { redirectUriFor } from './sync/dropboxAuth';
import { Backdrop } from './ui/Backdrop';
import { SyncStatus } from './ui/SyncStatus';
import { saveFile as defaultSaveFile, type SaveFile } from './ui/saveFile';
import { RoomZoomControl, ZoomControl } from './ui/ZoomControl';
import { SettingsView } from './ui/SettingsView';
import { UndoToast } from './ui/UndoToast';
import { loadPhoneLook } from './looks/phoneLook';
import { stepRoomZoom, zoomRooms } from './looks/roomZoom';
import { loadTryRooms, saveTryRooms, showsRooms } from './looks/roomsChoice';
import { LibraryRoom } from './room/ui/LibraryRoom';
import PhoneApp from './phone/PhoneApp';
import { usePhoneLayout } from './phone/usePhoneLayout';

/** The three states every list must show (design.md section 3). */
type Load = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; items: Item[] };
type Tab = 'All' | ItemType | 'Wishlist';
type View = { kind: 'collection' } | { kind: 'series-list' } | { kind: 'series'; key: string } | { kind: 'library' } | { kind: 'settings' };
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
  /** Hands an exported file to the owner. Tests pass a stand-in. */
  saveFile?: SaveFile;
  /** Talks to Dropbox. Tests pass a pretend Dropbox. */
  syncFetch?: typeof fetch;
}

let defaultDb: CollectionDb | undefined;
const getDefaultDb = () => (defaultDb ??= new CollectionDb());

export default function App({ db = getDefaultDb(), confirm = (m) => window.confirm(m), undoMs = 10_000, saveFile = defaultSaveFile, syncFetch }: Props) {
  const phone = usePhoneLayout();
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  // Straight to Settings when a code sign-in waits for its code: the iPhone may have restarted Shelf (B-007).
  const [view, setView] = useState<View>(() => (waitingForCode() ? { kind: 'settings' } : { kind: 'collection' }));
  const [roomsSlot, setRoomsSlot] = useState<HTMLElement | null>(null);
  const [tab, setTab] = useState<Tab>('All');
  const [filters, setFilters] = useState<Filters>({});
  const [query, setQuery] = useState('');
  // Typing stays instant; the list catches up a moment later if filtering ever gets slow (F6).
  const deferredQuery = useDeferredValue(query);
  const [panel, setPanel] = useState<Panel>({ kind: 'none' });
  const [justBought, setJustBought] = useState<string | null>(null);
  const [undo, setUndo] = useState<Item | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [backup, setBackup] = useState<BackupState>({});

  // Sync with Dropbox (F16): runs by itself once connected; reloads the list when something arrives.
  const refreshRef = useRef<() => Promise<void>>(async () => {});
  const sync = useMemo(
    () => new SyncController({ db, fetch: syncFetch, onReceived: () => void refreshRef.current(), chosenTemplate: () => loadPhoneLook().template, showsRooms }),
    [db, syncFetch],
  );
  const [syncNotice, setSyncNotice] = useState<{ ok: boolean; message: string } | null>(null);
  useEffect(() => {
    let stopped = false;
    void (async () => {
      try {
        await sync.start();
      } catch {
        return; // the database closed while starting (the app is closing): nothing to do
      }
      // Back from Dropbox's sign-in page? Finish connecting, tidy the address, and show Settings with the result.
      const result = await sync.completeRedirect(window.location.search);
      if (stopped || !result) return;
      window.history.replaceState(null, '', redirectUriFor(window.location));
      setSyncNotice(result);
      setView({ kind: 'settings' });
    })();
    return () => {
      stopped = true;
      sync.stop();
    };
  }, [sync]);

  // The new rooms are tried out per device until they are complete (spec L1, plan section 6).
  const [tryRooms, setTryRooms] = useState(loadTryRooms);
  const changeTryRooms = (on: boolean) => {
    setTryRooms(on);
    saveTryRooms(on);
    if (on) sync.requestSoon(); // their pictures are only fetched while the rooms are on
  };

  // Looks of this device (F8–F12, decision 50): applied to the page and remembered whenever they change.
  const [looks, setLooks] = useState<Looks>(() => loadLooks());
  const [backgroundVersion, setBackgroundVersion] = useState(0);
  const fx = useMemo(() => createFx(), []);
  useEffect(() => {
    applyLooks(looks);
    saveLooks(looks);
    fx.setEnabled(looks.effects);
  }, [looks, fx]);

  // Sounds may only start after the owner's first click or key press (decision 55).
  useEffect(() => {
    const arm = () => fx.arm();
    window.addEventListener('pointerdown', arm, { once: true, capture: true });
    window.addEventListener('keydown', arm, { once: true, capture: true });
    return () => {
      window.removeEventListener('pointerdown', arm, { capture: true });
      window.removeEventListener('keydown', arm, { capture: true });
    };
  }, [fx]);

  // Ctrl + / Ctrl − / Ctrl 0 zoom the app instead of the browser (F8, decision 52); in the rooms, how close they are
  // (spec Z1, decision 194).
  const inRooms = view.kind === 'library';
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const direction = zoomKey(e);
      if (direction === null) return;
      e.preventDefault();
      if (inRooms) zoomRooms((z) => stepRoomZoom(z, direction));
      else setLooks((l) => ({ ...l, zoom: stepZoom(l.zoom, direction) }));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inRooms]);
  /** The weekly-backup reminder (decision 46): due but needs a click, or just done. */
  const [backupNotice, setBackupNotice] = useState<'due' | 'done' | null>(null);

  const loadBackup = useCallback(async () => setBackup(await getBackupState(db)), [db]);

  // On start: if a weekly backup is due and the browser still allows the folder, save it quietly;
  // if the browser wants the owner's OK first, show a reminder with a button instead.
  useEffect(() => {
    void (async () => {
      const state = await getBackupState(db);
      setBackup(state);
      if (!canBackUpToFolder() || !state.folder) return;
      try {
        const result = await runFolderBackup(db, state.folder, new Date());
        if (result === 'needs-permission') setBackupNotice('due');
        if (result === 'done') {
          setBackupNotice('done');
          setBackup(await getBackupState(db));
        }
      } catch {
        setBackupNotice('due');
      }
    })();
  }, [db]);

  async function backUpFromReminder() {
    try {
      const result = await runFolderBackup(db, backup.folder, new Date(), { interactive: true });
      setBackupNotice(result === 'done' || result === 'not-due' ? 'done' : 'due');
    } catch {
      setBackupNotice('due');
    }
    await loadBackup();
  }

  const refresh = useCallback(async () => {
    try {
      setLoad({ kind: 'ready', items: await listItems(db) });
    } catch {
      setLoad({ kind: 'error' });
    }
  }, [db]);
  refreshRef.current = refresh;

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
  const tabItems = useMemo(() => items.filter((i) => inTab(i, tab)), [items, tab]);
  const visible = useMemo(() => applyFilters(tabItems, filters).filter((i) => matchesQuery(i, deferredQuery)), [tabItems, filters, deferredQuery]);
  const allSeries = useMemo(() => buildSeries(items), [items]);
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

  function showCollection(nextTab: Tab = tab) {
    if (nextTab !== tab) {
      // Type-specific filters make no sense on another tab; Status and Edition stay (decision 41).
      setFilters((f) => ({ status: nextTab === 'Wishlist' ? undefined : f.status, edition: f.edition }));
      setTab(nextTab);
    }
    setView({ kind: 'collection' });
  }

  function openSeries(key: string) {
    setPanel({ kind: 'none' });
    setView({ kind: 'series', key });
  }

  function openAdd(name = '') {
    const type: ItemType = view.kind === 'collection' && tab !== 'All' && tab !== 'Wishlist' ? tab : 'Manga';
    setPanel({ kind: 'add', initial: { ...emptyInput(type), names: [name], status: view.kind === 'collection' && tab === 'Wishlist' ? 'Wishlist' : 'Owned' } });
  }

  async function handleAdd(input: ItemInput) {
    const ok = await run(() => addItem(db, createItem(input, new Date(), crypto.randomUUID())));
    if (ok) fx.react('add');
    return ok;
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
      fx.react('delete');
    }
  }

  async function handleUndo() {
    const item = undo;
    setUndo(null);
    if (item && (await run(() => restoreItem(db, item)))) setPanel({ kind: 'detail', id: item.id });
  }

  async function handleMarkBought(item: Item) {
    // Confetti from the button that was pressed (F12), if effects are on.
    const from = document.activeElement?.getBoundingClientRect();
    if (await run(() => updateItem(db, item.id, { status: 'Owned' }))) {
      setJustBought(item.id);
      confetti(from ? from.left + from.width / 2 : window.innerWidth / 2, from ? from.top + from.height / 2 : window.innerHeight / 3);
      fx.react('bought');
    }
  }

  async function handleSavePrice(item: Item, price: number | undefined) {
    if (price === item.price || (await run(() => updateItem(db, item.id, { price })))) setJustBought(null);
  }

  const detailItem = panel.kind === 'detail' ? find(panel.id) : undefined;
  const editItem = panel.kind === 'edit' ? find(panel.id) : undefined;
  const panelOpen = panel.kind === 'add' || !!detailItem || !!editItem;
  const selectedId = detailItem?.id ?? editItem?.id;
  const openItem = (item: Item) => setPanel({ kind: 'detail', id: item.id });
  const currentSeries = view.kind === 'series' ? allSeries.find((s) => s.key === view.key) : undefined;
  const detailSeriesKey = detailItem && seriesKeyOf(items, detailItem);
  const detailSeries = detailSeriesKey ? allSeries.find((s) => s.key === detailSeriesKey) : undefined;

  const tabLabel = TABS.find((t) => t.key === tab)?.label ?? 'All';
  const count = `${visible.length} ${visible.length === 1 ? 'item' : 'items'}`;
  const resultLine = deferredQuery.trim() ? `${count} match “${deferredQuery.trim()}”` : count;
  const activeFilters = Object.values(filters).some(Boolean);

  let heading = tab === 'All' ? 'Your collection' : tabLabel;
  let subline = load.kind === 'ready' ? resultLine : '';
  if (view.kind === 'library') {
    heading = 'Library';
    subline = '';
  } else if (view.kind === 'series-list') {
    heading = 'Series';
    subline = `${allSeries.length} ${allSeries.length === 1 ? 'series' : 'series'}`;
  } else if (view.kind === 'settings') {
    heading = 'Settings';
    subline = '';
  } else if (currentSeries) {
    heading = currentSeries.name;
    subline = seriesCounts(currentSeries);
  }

  function collectionContent() {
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
          <p>{activeFilters ? 'Filters are on, so some items are hidden.' : "It isn't in your collection or wishlist yet."}</p>
          <button className="button button--secondary" type="button" onClick={() => openAdd(deferredQuery.trim())}>
            Add it
          </button>
        </div>
      );
    if (visible.length === 0 && activeFilters)
      return (
        <div className="state">
          <p className="state__title">Nothing matches these filters.</p>
          <button className="button button--secondary" type="button" onClick={() => setFilters({})}>
            Clear filters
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
    return <ItemGrid items={visible} selectedId={selectedId} onOpen={openItem} />;
  }

  // The phone only looks (decisions 93 and 110): its own four pages, nothing that changes the collection.
  if (phone)
    return (
      <DbContext.Provider value={db}>
        <PhoneApp load={load} onRetry={() => void refresh()} settingsOpen={view.kind === 'settings'} onSettings={(open) => setView(open ? { kind: 'settings' } : { kind: 'collection' })} sync={sync} syncNotice={syncNotice} confirm={confirm} />
      </DbContext.Provider>
    );

  return (
    <DbContext.Provider value={db}>
      {looks.background && <Backdrop version={backgroundVersion} />}
      <div className={`app ${panelOpen ? 'app--panel-open' : ''}`}>
        <nav className="sidebar" aria-label="Collection types">
          <div className="sidebar__brand">
            <h1 className="brand">
              Nevermore
            </h1>
            <p className="tagline">Never buy the same thing twice.</p>
            <SyncStatus controller={sync} onOpenSettings={() => setView({ kind: 'settings' })} />
          </div>
          <ul className="tabs">
            {TABS.map((t) => (
              <li key={t.key}>
                <button type="button" className="tab" aria-pressed={view.kind === 'collection' && tab === t.key} onClick={() => showCollection(t.key)}>
                  <span>{t.label}</span>{' '}
                  <span className="tab__count">{items.filter((i) => inTab(i, t.key)).length}</span>
                </button>
              </li>
            ))}
            {tryRooms && (
              <li>
                <button type="button" className="tab" aria-pressed={view.kind === 'library'} onClick={() => setView({ kind: 'library' })}>
                  <span>Library</span>
                </button>
              </li>
            )}
            <li className="tabs__series">
              <button type="button" className="tab" aria-pressed={view.kind === 'series-list' || view.kind === 'series'} onClick={() => setView({ kind: 'series-list' })}>
                <span>Series</span> <span className="tab__count">{allSeries.length}</span>
              </button>
            </li>
            <li className="tabs__settings">
              <button type="button" className="tab" aria-pressed={view.kind === 'settings'} onClick={() => setView({ kind: 'settings' })}>
                <span>Settings</span>
              </button>
            </li>
          </ul>
          <div className="sidebar__zoom">
            {inRooms ? <RoomZoomControl /> : <ZoomControl zoom={looks.zoom} onChange={(zoom) => setLooks((l) => ({ ...l, zoom }))} />}
          </div>
        </nav>

        <main className="main">
          {view.kind === 'series' && (
            <button type="button" className="link-button back-link" onClick={() => setView({ kind: 'series-list' })}>
              ← All series
            </button>
          )}
          <div className="main__head">
            <div>
              <h2 className="page-title" id="list-title">
                {heading}
              </h2>
              {subline && <p className="muted page-sub">{subline}</p>}
            </div>
            {/* The rooms bar of the Library, the Crypt and the Choir is drawn here, beside the title, where there is room (decision 169). */}
            {view.kind === 'library' && <div ref={setRoomsSlot} className="main__rooms" />}
            <button className="button button--primary main__add" type="button" onClick={() => openAdd()}>
              <span aria-hidden="true">+</span>Add item
            </button>
          </div>

          {view.kind === 'collection' && (
            <>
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
              {load.kind === 'ready' && items.length > 0 && <FilterBar tab={tab} items={tabItems} filters={filters} onChange={setFilters} />}
            </>
          )}

          {backupNotice && (
            <div className={`notice ${backupNotice === 'done' ? 'notice--ok' : 'notice--warn'} backup-notice`} role="status">
              <p className="notice__title">{backupNotice === 'done' ? `Weekly backup saved in “${backup.folder?.name ?? 'your folder'}”.` : 'Your weekly backup is due.'}</p>
              <div className="inline-row">
                {backupNotice === 'due' && (
                  <button type="button" className="button button--primary" onClick={() => void backUpFromReminder()}>
                    Back up now
                  </button>
                )}
                <button type="button" className="button button--secondary" onClick={() => setBackupNotice(null)}>
                  {backupNotice === 'due' ? 'Not now' : 'OK'}
                </button>
              </div>
            </div>
          )}

          {actionError && (
            <p className="field__error" role="alert">
              {actionError}
            </p>
          )}

          <div className="content">
            <section className="content__list" aria-labelledby="list-title">
              {view.kind === 'collection' && collectionContent()}
              {view.kind === 'library' && load.kind === 'ready' && (
                <LibraryRoom items={items} roomsSlot={roomsSlot} selectedId={selectedId} onOpen={openItem} onClose={() => setPanel({ kind: 'none' })} onItemsChanged={() => void refresh()} />
              )}
              {view.kind === 'library' && load.kind !== 'ready' && collectionContent()}
              {view.kind === 'series-list' && <SeriesList series={allSeries} onOpen={openSeries} />}
              {view.kind === 'settings' && (
                <SettingsView
                  version={load}
                  backup={backup}
                  saveFile={saveFile}
                  looks={looks}
                  onLooks={setLooks}
                  backgroundVersion={backgroundVersion}
                  onBackgroundChanged={() => setBackgroundVersion((v) => v + 1)}
                  sync={sync}
                  syncNotice={syncNotice}
                  confirm={confirm}
                  tryRooms={tryRooms}
                  onTryRooms={changeTryRooms}
                  onChanged={async () => {
                    sync.requestSoon(); // an import has to reach the other devices too (B-050)
                    await refresh();
                    await loadBackup();
                  }}
                />
              )}
              {view.kind === 'series' &&
                (currentSeries ? (
                  <SeriesPage series={currentSeries} selectedId={selectedId} onOpenItem={openItem} />
                ) : (
                  <div className="state">
                    <p className="state__title">This series has nothing in it any more.</p>
                    <button className="button button--secondary" type="button" onClick={() => setView({ kind: 'series-list' })}>
                      See all series
                    </button>
                  </div>
                ))}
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
                    series={detailSeries && { name: detailSeries.name, missing: missingText(missingVolumes(detailSeries.manga)) }}
                    onOpenSeries={() => detailSeries && openSeries(detailSeries.key)}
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

        {/* Phone only (hidden on the laptop by CSS): the main places, in reach of the thumb (decision 43). */}
        <nav className="bottombar" aria-label="Main">
          <button type="button" className="bottombar__item" aria-current={view.kind === 'collection' ? 'page' : undefined} onClick={() => showCollection()}>
            Collection
          </button>
          <button type="button" className="bottombar__item bottombar__add" aria-label="Add item" onClick={() => openAdd()}>
            <span aria-hidden="true">+</span> Add
          </button>
          <button type="button" className="bottombar__item" aria-current={view.kind === 'series-list' || view.kind === 'series' ? 'page' : undefined} onClick={() => setView({ kind: 'series-list' })}>
            Series
          </button>
          <button type="button" className="bottombar__item" aria-current={view.kind === 'settings' ? 'page' : undefined} onClick={() => setView({ kind: 'settings' })}>
            Settings
          </button>
        </nav>

        {undo && <UndoToast title={displayTitle(undo)} onUndo={() => void handleUndo()} />}
      </div>
    </DbContext.Provider>
  );
}
