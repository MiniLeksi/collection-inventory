// Books, CDs and Figures (spec P2 to P4): Show, Group, Sort, and the rows. Folding a group is not kept.
import { useMemo, useState } from 'react';
import type { Item } from '../domain/item';
import type { SyncController } from '../sync/controller';
import { LoadWords, PhoneHead } from './PhoneFrame';
import { GROUPS, PAGE_TITLES, SHOWS, SORTS, buildPage } from './phoneList';
import type { Page } from './phoneModel';
import type { PagePrefs } from './phonePrefs';
import { GroupList, Segmented } from './PhoneParts';

function arrangeWords(page: Page, prefs: PagePrefs): string {
  const name = (list: readonly (readonly [string, string])[], key: string) => list.find(([k]) => k === key)?.[1] ?? '';
  const group = name(GROUPS[page], prefs.group[page]);
  const sort = name(SORTS[page], prefs.sort[page]);
  return group === 'None' ? `Sort: ${sort}` : `Group: ${group}${prefs.group[page] === 'series' ? '' : ` · ${sort}`}`;
}

interface Props {
  page: Page;
  items: readonly Item[];
  load: 'loading' | 'error' | 'ready';
  prefs: PagePrefs;
  onPrefs: (update: (p: PagePrefs) => PagePrefs) => void;
  pictures: boolean;
  sync: SyncController;
  onOpen: (id: string) => void;
  onArrange: () => void;
  onSettings: () => void;
  onRetry: () => void;
}

export function PhoneListPage({ page, items, load, prefs, onPrefs, pictures, sync, onOpen, onArrange, onSettings, onRetry }: Props) {
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());
  const list = useMemo(
    () => buildPage(items, page, { show: prefs.show, group: prefs.group[page], sort: prefs.sort[page], folded }),
    [items, page, prefs.show, prefs.group, prefs.sort, folded],
  );
  const fold = (key: string) => setFolded((f) => new Set(f.has(key) ? [...f].filter((k) => k !== key) : [...f, key]));
  return (
    <>
      <PhoneHead title={PAGE_TITLES[page]} sync={sync} onSettings={onSettings}>
        <p className="ph-line">{load === 'ready' ? list.line : ''}</p>
        <Segmented label="Show" options={SHOWS} value={prefs.show} onChange={(show) => onPrefs((p) => ({ ...p, show }))} />
        <button type="button" className="ph-btn" aria-haspopup="dialog" onClick={onArrange}>
          {arrangeWords(page, prefs)}
        </button>
      </PhoneHead>
      <main className="ph-scroll">
        {load !== 'ready' && <LoadWords load={load} onRetry={onRetry} />}
        {load === 'ready' && list.empty && <p className="ph-hint">{list.empty}</p>}
        {load === 'ready' && !list.empty && <GroupList groups={list.groups} pictures={pictures} onOpen={onOpen} onFold={fold} />}
      </main>
    </>
  );
}
