// Settings (design.md section 1): Looks (slice 7: theme, font, zoom, background, effects) and Your data
// (slice 6a, decisions 44–48: export, import and the weekly backup).
import { useId, useState } from 'react';
import { canBackUpToFolder, pickFolder, runFolderBackup, setBackupFolder, type FolderHandle } from '../data/autoBackup';
import { BackupError, backupFileName, buildBackup, importBackup, readBackup, type Backup } from '../data/backup';
import type { BackupState } from '../data/db';
import type { Looks } from '../looks/looks';
import { PhoneTemplatesSection } from '../phone/PhoneTemplatesSection';
import { useDb } from './DbContext';
import type { SyncController } from '../sync/controller';
import { LooksSection } from './LooksSection';
import { RoomsSection } from './RoomsSection';
import { SyncSection } from './SyncSection';
import type { SaveFile } from './saveFile';

/** "15 December 2026" */
export const longDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

interface Props {
  backup: BackupState;
  saveFile: SaveFile;
  /** Called after an import or a backup-setting change, so the app reloads what changed. */
  onChanged: () => Promise<void>;
  looks: Looks;
  onLooks: (looks: Looks) => void;
  backgroundVersion: number;
  onBackgroundChanged: () => void;
  sync: SyncController;
  syncNotice?: { ok: boolean; message: string } | null;
  confirm: (message: string) => boolean;
  /** Changes whenever the collection was read again, so what came through sync shows. */
  version: unknown;
  /** Whether the new rooms are being tried on this device (spec L1). */
  tryRooms: boolean;
  onTryRooms: (on: boolean) => void;
}

type Message = { kind: 'ok' | 'error'; text: string } | null;

export function SettingsView({ backup, saveFile, onChanged, looks, onLooks, backgroundVersion, onBackgroundChanged, sync, syncNotice, confirm, version, tryRooms, onTryRooms }: Props) {
  const db = useDb();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [exportMsg, setExportMsg] = useState<Message>(null);
  const [importMsg, setImportMsg] = useState<Message>(null);
  const [folderMsg, setFolderMsg] = useState<Message>(null);
  const [pending, setPending] = useState<Backup | null>(null);

  async function handleExport() {
    setBusy(true);
    setExportMsg(null);
    try {
      const now = new Date();
      const name = backupFileName(now);
      const result = await saveFile(await buildBackup(db, now), name);
      if (result !== 'cancelled') setExportMsg({ kind: 'ok', text: `Saved ${name}. Keep it somewhere safe, away from this device.` });
    } catch {
      setExportMsg({ kind: 'error', text: 'The backup could not be made. Please try again.' });
    }
    setBusy(false);
  }

  async function handleChooseFile(file: File | undefined) {
    setImportMsg(null);
    setPending(null);
    if (!file) return;
    try {
      setPending(await readBackup(file));
    } catch (e) {
      setImportMsg({ kind: 'error', text: e instanceof BackupError ? e.message : 'This file could not be read.' });
    }
  }

  async function handleImport() {
    if (!pending) return;
    setBusy(true);
    try {
      const result = await importBackup(db, pending);
      await onChanged();
      setImportMsg({ kind: 'ok', text: `Imported ${result.items} ${result.items === 1 ? 'item' : 'items'} and ${result.photos} ${result.photos === 1 ? 'photo' : 'photos'}.` });
      setPending(null);
    } catch {
      setImportMsg({ kind: 'error', text: 'The import did not finish. Nothing was lost; please try again.' });
    }
    setBusy(false);
  }

  async function backUpNow(folder: FolderHandle | undefined) {
    setBusy(true);
    setFolderMsg(null);
    try {
      const result = await runFolderBackup(db, folder, new Date(), { force: true, interactive: true });
      setFolderMsg(
        result === 'done'
          ? { kind: 'ok', text: `Backup saved in “${folder?.name}”.` }
          : { kind: 'error', text: 'Nevermore was not allowed to save in that folder. Try again and choose “Allow”.' },
      );
    } catch {
      setFolderMsg({ kind: 'error', text: 'The backup could not be saved in that folder. Is it still there?' });
    }
    await onChanged();
    setBusy(false);
  }

  async function chooseFolder() {
    try {
      const folder = await pickFolder();
      await setBackupFolder(db, folder);
      await backUpNow(folder);
    } catch (e) {
      if ((e as DOMException).name !== 'AbortError') setFolderMsg({ kind: 'error', text: 'That folder could not be used. Please choose another.' });
    }
  }

  async function stopWeekly() {
    await setBackupFolder(db, undefined);
    setFolderMsg(null);
    await onChanged();
  }

  const note = (m: Message) =>
    m && (
      <p className={`notice ${m.kind === 'ok' ? 'notice--ok' : 'notice--warn'}`} role={m.kind === 'ok' ? 'status' : 'alert'}>
        {m.text}
      </p>
    );

  return (
    <div className="settings">
      <SyncSection controller={sync} notice={syncNotice} confirm={confirm} />

      <LooksSection looks={looks} onChange={onLooks} backgroundVersion={backgroundVersion} onBackgroundChanged={onBackgroundChanged} />
      <PhoneTemplatesSection version={version} sync={sync} />
      <RoomsSection on={tryRooms} onChange={onTryRooms} />

      <section className="sheet settings__section" aria-labelledby={`${id}-data`}>
        <h3 className="section-title" id={`${id}-data`}>
          Your data
        </h3>

        <div className="settings__block">
          <h4 className="settings__label">Export</h4>
          <p className="muted">One file with every item, photo and edit. You can open it on any computer, and import it here again.</p>
          <button type="button" className="button button--primary" disabled={busy} onClick={() => void handleExport()}>
            Export backup
          </button>
          {note(exportMsg)}
        </div>

        <div className="settings__block">
          <h4 className="settings__label">Import</h4>
          <p className="muted">Bring back a backup, for example on a new phone. It is merged with what is here: for each detail the latest edit wins, so nothing newer is lost.</p>
          <div className="dropzone">
            <input
              id={`${id}-import`}
              className="visually-hidden"
              type="file"
              accept=".zip,application/zip"
              onChange={(e) => {
                void handleChooseFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <label className="button button--secondary" htmlFor={`${id}-import`}>
              Choose a backup file
            </label>
          </div>
          {pending && (
            <div className="notice notice--ok">
              <p className="notice__title">
                Backup from {pending.exportedAt ? longDate(pending.exportedAt) : 'an unknown date'}: {pending.items.length} {pending.items.length === 1 ? 'item' : 'items'}, {pending.photos.length}{' '}
                {pending.photos.length === 1 ? 'photo' : 'photos'}.
              </p>
              <div className="inline-row">
                <button type="button" className="button button--primary" disabled={busy} onClick={() => void handleImport()}>
                  Import
                </button>
                <button type="button" className="button button--secondary" onClick={() => setPending(null)}>
                  Cancel
                </button>
              </div>
            </div>
          )}
          {note(importMsg)}
        </div>

        <div className="settings__block">
          <h4 className="settings__label">Weekly backup</h4>
          {!canBackUpToFolder() ? (
            <p className="muted">Automatic weekly backups need Edge or Chrome on a computer; this browser does not let websites save into a folder (Brave and phones turn it off). On this device, use Export backup now and then, and keep the file somewhere safe, for example in Google Drive.</p>
          ) : backup.folder ? (
            <>
              <p>
                Every week, a backup is saved in the folder “{backup.folder.name}”. The newest 4 are kept.
                {backup.lastBackupAt && ` Last backup: ${longDate(backup.lastBackupAt)}.`}
              </p>
              <div className="inline-row inline-row--wrap">
                <button type="button" className="button button--primary" disabled={busy} onClick={() => void backUpNow(backup.folder)}>
                  Back up now
                </button>
                <button type="button" className="button button--secondary" disabled={busy} onClick={() => void chooseFolder()}>
                  Change folder
                </button>
                <button type="button" className="link-button link-button--danger" onClick={() => void stopWeekly()}>
                  Stop weekly backup
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="muted">Pick a folder, for example one inside OneDrive or on a USB stick, and Nevermore saves a backup there every week.</p>
              <button type="button" className="button button--secondary" disabled={busy} onClick={() => void chooseFolder()}>
                Choose a folder
              </button>
            </>
          )}
          {note(folderMsg)}
        </div>
      </section>
    </div>
  );
}
