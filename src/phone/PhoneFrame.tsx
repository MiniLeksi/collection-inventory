// What every phone page has in common: the head with its title, the sync line and the Settings button, the part
// that scrolls, and the bar with the four pages.
import type { ReactNode } from 'react';
import type { SyncController } from '../sync/controller';
import { statusText, useSyncStatus } from '../ui/SyncStatus';

export type Tab = 'books' | 'cds' | 'figs' | 'find';
const TABS: readonly (readonly [Tab, string])[] = [['books', 'Books'], ['cds', 'CDs'], ['figs', 'Figures'], ['find', 'Search']];

function SyncLine({ sync }: { sync: SyncController }) {
  const status = useSyncStatus(sync);
  return status.kind === 'off' ? null : <p className="ph-sync">{statusText(status)}</p>;
}

interface HeadProps {
  title: string;
  sync: SyncController;
  onSettings: () => void;
  children: ReactNode;
}

/** The head: the page's title, how fresh the data is, and what the page needs above its list. */
export function PhoneHead({ title, sync, onSettings, children }: HeadProps) {
  return (
    <header className="ph-head">
      <div className="ph-top">
        <h1 className="ph-title">{title}</h1>
        <button type="button" className="ph-btn ph-gear" onClick={onSettings}>
          Settings
        </button>
      </div>
      <SyncLine sync={sync} />
      {children}
    </header>
  );
}

/** The words for a page that cannot show a list yet or any more. */
export function LoadWords({ load, onRetry }: { load: 'loading' | 'error'; onRetry: () => void }) {
  if (load === 'loading') return <p className="ph-hint" aria-busy="true">Loading your collection…</p>;
  return (
    <div className="ph-hint" role="alert">
      <p>Your collection could not be loaded. Nothing was lost.</p>
      <button type="button" className="ph-btn" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}

export function TabBar({ tab, onTab }: { tab: Tab; onTab: (tab: Tab) => void }) {
  return (
    <nav className="ph-bar" aria-label="Pages">
      {TABS.map(([key, name]) => (
        <button key={key} type="button" className="ph-tab" aria-current={key === tab ? 'page' : undefined} onClick={() => onTab(key)}>
          {name}
        </button>
      ))}
    </nav>
  );
}
