// The phone (spec P1 to P10, decisions 93 and 110): four pages to look things up, mostly in a shop. It changes
// nothing in the collection: everything is entered on the laptop and arrives through sync. What it keeps on this
// phone is only how it looks and is arranged (phonePrefs.ts, src/looks/phoneLook.ts).
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Item } from '../domain/item';
import { loadPhoneLook } from '../looks/phoneLook';
import { PhoneFindPage } from './PhoneFindPage';
import { TabBar, type Tab } from './PhoneFrame';
import { PhoneItemPage } from './PhoneItemPage';
import { PhoneListPage } from './PhoneListPage';
import { lookStyle } from './phoneStyle';
import { ArrangeSheet, SettingsPage, type SettingsProps } from './PhoneSheets';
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
  return { item: id ? items.find((i) => i.id === id) : undefined, open, close };
}

export default function PhoneApp({ load, onRetry, settingsOpen, onSettings, sync, syncNotice, confirm }: PhoneAppProps) {
  const [tab, setTab] = useState<Tab>('find');
  const [arranging, setArranging] = useState(false);
  const [query, setQuery] = useState('');
  const [prefs, setPrefs] = usePhonePrefs();
  const look = useMemo(() => loadPhoneLook(), []);
  const items = useMemo(() => (load.kind === 'ready' ? load.items : []), [load]);
  const opened = useOpened(items);
  const closeAll = () => {
    setArranging(false);
    onSettings(false);
    opened.close();
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeAll();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  const common = { items, load: load.kind, prefs, onPrefs: setPrefs, pictures: look.pictures !== 'off', sync, onOpen: opened.open, onSettings: () => onSettings(true), onRetry };
  return (
    <div className="phone" style={lookStyle(look)}>
      <div className="ph-page" inert={settingsOpen || arranging || !!opened.item}>
        {tab === 'find' ? <PhoneFindPage {...common} query={query} onQuery={setQuery} /> : <PhoneListPage {...common} page={tab} onArrange={() => setArranging(true)} />}
        <TabBar tab={tab} onTab={setTab} />
      </div>
      {opened.item && <PhoneItemPage item={opened.item} onClose={opened.close} />}
      {arranging && tab !== 'find' && <ArrangeSheet page={tab} prefs={prefs} onChange={setPrefs} onClose={() => setArranging(false)} />}
      {settingsOpen && <SettingsPage sync={sync} syncNotice={syncNotice} confirm={confirm} onClose={() => onSettings(false)} />}
    </div>
  );
}
