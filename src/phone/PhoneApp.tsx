// The phone (spec P1 to P10, decisions 93 and 110): four pages to look things up, mostly in a shop. It changes
// nothing in the collection: everything is entered on the laptop and arrives through sync. What it keeps on this
// phone is only how it looks and is arranged (phonePrefs.ts, src/looks/phoneLook.ts).
import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type { Item } from '../domain/item';
import { loadPhoneLook } from '../looks/phoneLook';
import { seeAllOf, type PageFilter, type SeeAll } from './phoneFilter';
import type { Page } from './phoneModel';
import type { PagePrefs } from './phonePrefs';
import { FilterSheet } from './PhoneFilterSheet';
import { PhoneFindPage } from './PhoneFindPage';
import { TabBar, type Tab } from './PhoneFrame';
import { PhoneItemPage } from './PhoneItemPage';
import { PhoneListPage } from './PhoneListPage';
import { lookStyle } from './phoneStyle';
import { ArrangeSheet, SettingsPage, type SettingsProps } from './PhoneSheets';
import { usePageLooks, type PageLook } from './usePageLooks';
import { usePhonePrefs } from './usePhonePrefs';
import './phone.css';

export type PhoneLoad = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; items: Item[] };

export interface PhoneAppProps extends Omit<SettingsProps, 'onClose'> {
  load: PhoneLoad;
  onRetry: () => void;
  /** Whether Settings is open. The app owns this: Dropbox's sign-in page sends the phone back to it (B-007). */
  settingsOpen: boolean;
  onSettings: (open: boolean) => void;
}

function useEscape(onEscape: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onEscape();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
}

/** Opening a thing, and giving the focus back to the row it came from when it closes. */
function useOpened(items: readonly Item[]) {
  const [id, setId] = useState<string | null>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  const open = (next: string) => {
    returnTo.current = document.activeElement as HTMLElement | null;
    setId(next);
  };
  const close = () => {
    setId(null);
    setTimeout(() => returnTo.current?.focus(), 0);
  };
  /** Closes without going back to the row: we are moving to another page. */
  const leave = () => setId(null);
  return { item: id ? items.find((i) => i.id === id) : undefined, open, close, leave };
}

type Sheet = 'arrange' | 'filter' | null;

const focusLater = (find: () => HTMLElement | null | undefined) => setTimeout(() => find()?.focus(), 0);
const chip = () => document.querySelector<HTMLElement>('.ph-filterchip');

/** Which sheet covers the page; closing it gives the focus back to the button that opened it. */
function useSheet() {
  const [sheet, setSheet] = useState<Sheet>(null);
  const openedFrom = useRef<HTMLElement | null>(null);
  const open = (next: Sheet) => {
    openedFrom.current = document.activeElement as HTMLElement | null;
    setSheet(next);
  };
  const close = (focus: () => HTMLElement | null | undefined = () => openedFrom.current) => {
    setSheet(null);
    focusLater(focus);
  };
  return { sheet, open, close };
}

/** "All of ..." for the open item: its words, and what a tap does. */
function useSeeAll(items: readonly Item[], item: Item | undefined, go: (to: SeeAll) => void) {
  const to = useMemo(() => (item ? seeAllOf(items, item) : undefined), [items, item]);
  return to && { label: to.label, go: () => go(to) };
}

interface PageSheetsProps {
  sheet: Sheet;
  page: Page;
  items: readonly Item[];
  prefs: PagePrefs;
  current: PageFilter | undefined;
  onPrefs: Dispatch<SetStateAction<PagePrefs>>;
  onLook: (patch: Partial<PageLook>) => void;
  onClose: (focus?: () => HTMLElement | null) => void;
}

/** The sheet of a list page that is open, if any: Group and Sort, or Filter. */
function PageSheets({ sheet, page, items, prefs, current, onPrefs, onLook, onClose }: PageSheetsProps) {
  if (sheet === 'arrange') return <ArrangeSheet page={page} prefs={prefs} onChange={onPrefs} onClose={() => onClose()} />;
  if (sheet !== 'filter') return null;
  const pick = (filter: PageFilter) => {
    onLook({ filter });
    onClose(chip); // the chip that now says what is filtered, and removes it
  };
  return <FilterSheet page={page} items={items} current={current} onPick={pick} onClose={() => onClose()} />;
}

export default function PhoneApp({ load, onRetry, settingsOpen, onSettings, sync, syncNotice, confirm }: PhoneAppProps) {
  const [tab, setTab] = useState<Tab>('find');
  const sheets = useSheet();
  const [looks, changeLook] = usePageLooks();
  const [query, setQuery] = useState('');
  const [prefs, setPrefs] = usePhonePrefs();
  const look = useMemo(() => loadPhoneLook(), []);
  const items = useMemo(() => (load.kind === 'ready' ? load.items : []), [load]);
  const opened = useOpened(items);
  const seeAll = useSeeAll(items, opened.item, (to) => {
    // To the page of "All of ...", with everything of it showing: the filter on, the page's search and Show cleared.
    changeLook(to.page, { query: '', filter: to.filter });
    setPrefs((p) => ({ ...p, show: 'all' }));
    setTab(to.page);
    opened.leave();
    focusLater(chip);
  });
  // Escape closes what is on top, and only that, so the focus goes back to the right place.
  const closeAll = () => {
    if (settingsOpen) onSettings(false);
    else if (sheets.sheet) sheets.close();
    else if (opened.item) opened.close();
  };
  useEscape(closeAll);
  const common = { items, load: load.kind, prefs, onPrefs: setPrefs, pictures: look.pictures !== 'off', sync, onOpen: opened.open, onSettings: () => onSettings(true), onRetry };
  return (
    <div className="phone" style={lookStyle(look)}>
      <div className="ph-page" inert={settingsOpen || sheets.sheet !== null || !!opened.item}>
        {tab === 'find' ? (
          <PhoneFindPage {...common} query={query} onQuery={setQuery} />
        ) : (
          <PhoneListPage {...common} page={tab} look={looks[tab]} onLook={(patch) => changeLook(tab, patch)} onArrange={() => sheets.open('arrange')} onFilter={() => sheets.open('filter')} />
        )}
        <TabBar tab={tab} onTab={setTab} />
      </div>
      {opened.item && <PhoneItemPage item={opened.item} onClose={opened.close} seeAll={seeAll} />}
      {tab !== 'find' && <PageSheets {...{ items, prefs }} sheet={sheets.sheet} page={tab} current={looks[tab].filter} onPrefs={setPrefs} onLook={(patch) => changeLook(tab, patch)} onClose={sheets.close} />}
      {settingsOpen && <SettingsPage sync={sync} syncNotice={syncNotice} confirm={confirm} onClose={() => onSettings(false)} />}
    </div>
  );
}
