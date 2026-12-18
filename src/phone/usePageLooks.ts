// What is typed in each page's own search and which filter is on. Each page keeps its own while you switch
// between pages; nothing of it is kept once the app is closed (decision 119).
import { useState } from 'react';
import type { PageFilter } from './phoneFilter';
import type { Page } from './phoneModel';

export interface PageLook {
  query: string;
  filter?: PageFilter;
}

export type PageLooks = Record<Page, PageLook>;

const NOTHING: PageLooks = { books: { query: '' }, cds: { query: '' }, figs: { query: '' } };

export function usePageLooks() {
  const [looks, setLooks] = useState<PageLooks>(NOTHING);
  const change = (page: Page, patch: Partial<PageLook>) => setLooks((all) => ({ ...all, [page]: { ...all[page], ...patch } }));
  return [looks, change] as const;
}
