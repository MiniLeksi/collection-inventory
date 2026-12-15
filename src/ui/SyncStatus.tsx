// The small sync status (decision 61): Synced · 2 min ago, Syncing…, Offline, or Sync problem with Retry.
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { SyncController, SyncStatus as Status } from '../sync/controller';

/** "just now", "2 min ago", "3 h ago", or the date. */
export function ago(iso: string, now = Date.now()): string {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function useSyncStatus(controller: SyncController): Status {
  return useSyncExternalStore(controller.subscribe, controller.getStatus);
}

export function statusText(status: Status, now = Date.now()): string {
  switch (status.kind) {
    case 'off':
      return 'Not syncing';
    case 'syncing':
      return 'Syncing…';
    case 'offline':
      return 'Offline · changes are saved and will sync';
    case 'error':
      return 'Sync problem';
    case 'idle':
      return status.lastSyncedAt ? `Synced · ${ago(status.lastSyncedAt, now)}` : 'Synced';
  }
}

interface Props {
  controller: SyncController;
  /** Opens Settings, for "Connect again". */
  onOpenSettings?: () => void;
}

/** The compact status under the app name. Shows nothing before Dropbox is connected. */
export function SyncStatus({ controller, onOpenSettings }: Props) {
  const status = useSyncStatus(controller);
  const [open, setOpen] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 30_000); // keeps "2 min ago" current
    return () => clearInterval(timer);
  }, []);
  if (status.kind === 'off') return null;

  return (
    <div className={`sync sync--${status.kind}`}>
      {status.kind === 'error' ? (
        <button type="button" className="sync__line sync__line--button" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <span className="sync__dot" aria-hidden="true" />
          {statusText(status)}
        </button>
      ) : (
        <p className="sync__line" role="status">
          <span className="sync__dot" aria-hidden="true" />
          {statusText(status)}
        </p>
      )}
      {status.kind === 'error' && open && (
        <div className="sync__detail" role="alert">
          <p>{status.message}</p>
          {status.needsConnect ? (
            <button type="button" className="button button--primary" onClick={onOpenSettings}>
              Connect again
            </button>
          ) : (
            <button type="button" className="button button--secondary" onClick={() => void controller.syncNow()}>
              Retry
            </button>
          )}
        </div>
      )}
    </div>
  );
}
