// The two things that cover the phone's page: the Group and Sort choices, and Settings (where Dropbox is connected,
// and the look). Settings is the one place that is not "looking": the phone has to set itself up on its own.
import { useEffect, useRef } from 'react';
import type { SyncController } from '../sync/controller';
import { SyncSection } from '../ui/SyncSection';
import { PhoneLookSection } from './PhoneLookSection';
import { GROUPS, SORTS } from './phoneList';
import type { Page } from './phoneModel';
import type { PagePrefs } from './phonePrefs';
import { Segmented } from './PhoneParts';
import type { usePhoneLook } from './usePhoneLook';

export interface SettingsProps {
  sync: SyncController;
  syncNotice?: { ok: boolean; message: string } | null;
  confirm: (message: string) => boolean;
  onClose: () => void;
}

interface ArrangeProps {
  page: Page;
  prefs: PagePrefs;
  onChange: (update: (p: PagePrefs) => PagePrefs) => void;
  onClose: () => void;
}

/** Group and Sort for the page that is open; the choice applies at once and is kept on this phone. */
export function ArrangeSheet({ page, prefs, onChange, onClose }: ArrangeProps) {
  const done = useRef<HTMLButtonElement>(null);
  useEffect(() => done.current?.focus(), []);
  return (
    <div className="ph-sheet" role="dialog" aria-modal="true" aria-label="Group and sort">
      <div className="ph-sheet__body">
        <h2 className="ph-sheet__title">Group by</h2>
        <Segmented label="Group by" options={GROUPS[page]} value={prefs.group[page]} onChange={(group) => onChange((p) => ({ ...p, group: { ...p.group, [page]: group } }))} />
        {prefs.group[page] === 'series' ? (
          <p className="ph-line">Series are listed by name, their volumes in order.</p>
        ) : (
          <>
            <h2 className="ph-sheet__title">Sort by</h2>
            <Segmented label="Sort by" options={SORTS[page]} value={prefs.sort[page]} onChange={(sort) => onChange((p) => ({ ...p, sort: { ...p.sort, [page]: sort } }))} />
          </>
        )}
        <button ref={done} type="button" className="ph-btn ph-btn--main" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
}

/** Settings on the phone: connecting Dropbox and seeing how syncing is going, and the look. */
export function SettingsPage({ sync, syncNotice, confirm, onClose, phoneLook }: SettingsProps & { phoneLook: ReturnType<typeof usePhoneLook> }) {
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => back.current?.focus(), []);
  return (
    <div className="ph-settings" role="dialog" aria-modal="true" aria-label="Settings">
      <div className="ph-item__bar">
        <button ref={back} type="button" className="ph-btn" onClick={onClose}>
          ← Back
        </button>
      </div>
      <div className="ph-item__scroll">
        <h2 className="ph-sheet__title">Settings</h2>
        <div className="ph-dropbox">
          <SyncSection controller={sync} notice={syncNotice} confirm={confirm} />
        </div>
        <PhoneLookSection phoneLook={phoneLook} />
      </div>
    </div>
  );
}
