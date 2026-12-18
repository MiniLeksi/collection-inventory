// Books, CDs and Figures (spec P2 to P4, P8 and P10): the page's own search, Show, Group, Sort, Filter and the rows.
// Folding a group is not kept.
import { useDeferredValue, useMemo, useState } from 'react';
import type { Item } from '../domain/item';
import type { SyncController } from '../sync/controller';
import { LoadWords, PhoneHead } from './PhoneFrame';
import { filterName } from './phoneFilter';
import { GROUPS, PAGE_TITLES, SHOWS, SORTS, buildPage } from './phoneList';
import type { Page } from './phoneModel';
import type { PagePrefs } from './phonePrefs';
import { GroupList, Segmented } from './PhoneParts';
import type { PageLook } from './usePageLooks';

const FIND: Record<Page, { only: string; hint: string }> = {
  books: { only: 'books and manga', hint: 'Title or author' },
  cds: { only: 'CDs', hint: 'Album or artist' },
  figs: { only: 'figures and Pops', hint: 'Character, name or anime' },
};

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
  /** This page's own search words and filter. */
  look: PageLook;
  onLook: (patch: Partial<PageLook>) => void;
  onFilter: () => void;
  pictures: boolean;
  sync: SyncController;
  onOpen: (id: string) => void;
  onArrange: () => void;
  onSettings: () => void;
  onRetry: () => void;
}

type ControlsProps = Pick<Props, 'page' | 'items' | 'prefs' | 'onPrefs' | 'look' | 'onLook' | 'onArrange' | 'onFilter'> & { line: string };

/** The page's own search, the counts, Show, Group and Sort, Filter, and the filter that is on. */
function ListControls({ page, items, prefs, onPrefs, look, onLook, onArrange, onFilter, line }: ControlsProps) {
  const { filter } = look;
  return (
    <>
      <input
        className="ph-field"
        type="search"
        aria-label={`Search ${FIND[page].only} only`}
        placeholder={FIND[page].hint}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
        value={look.query}
        onChange={(e) => onLook({ query: e.target.value })}
      />
      <p className="ph-line" role="status">{line}</p>
      <Segmented label="Show" options={SHOWS} value={prefs.show} onChange={(show) => onPrefs((p) => ({ ...p, show }))} />
      <div className="ph-tools">
        <button type="button" className="ph-btn" aria-haspopup="dialog" onClick={onArrange}>
          {arrangeWords(page, prefs)}
        </button>
        <button type="button" className="ph-btn" aria-haspopup="dialog" onClick={onFilter}>
          Filter
        </button>
      </div>
      {filter && (
        <button type="button" className="ph-btn ph-filterchip" onClick={() => onLook({ filter: undefined })}>
          Only {filterName(items, filter)} <span aria-hidden="true">×</span>
          <span className="visually-hidden">remove the filter</span>
        </button>
      )}
    </>
  );
}

export function PhoneListPage({ page, items, load, prefs, onPrefs, look, onLook, onFilter, pictures, sync, onOpen, onArrange, onSettings, onRetry }: Props) {
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());
  const query = useDeferredValue(look.query); // typing stays instant on a big page
  const { filter } = look;
  const list = useMemo(
    () => buildPage(items, page, { show: prefs.show, group: prefs.group[page], sort: prefs.sort[page], folded, query, filter }),
    [items, page, prefs.show, prefs.group, prefs.sort, folded, query, filter],
  );
  const fold = (key: string) => setFolded((f) => new Set(f.has(key) ? [...f].filter((k) => k !== key) : [...f, key]));
  return (
    <>
      <PhoneHead title={PAGE_TITLES[page]} sync={sync} onSettings={onSettings}>
        <ListControls {...{ page, items, prefs, onPrefs, look, onLook, onArrange, onFilter }} line={load === 'ready' ? list.line : ''} />
      </PhoneHead>
      <main className="ph-scroll">
        {load !== 'ready' && <LoadWords load={load} onRetry={onRetry} />}
        {load === 'ready' && list.empty && <p className="ph-hint">{list.empty}</p>}
        {load === 'ready' && !list.empty && <GroupList groups={list.groups} pictures={pictures} onOpen={onOpen} onFold={fold} />}
      </main>
    </>
  );
}
