// Settings → Sync with Dropbox (decisions 57–61). Connect, see how sync is going, sync now, or disconnect.
import { useId, useState } from 'react';
import type { SyncController } from '../sync/controller';
import { cancelSignIn, redirectUriFor, startSignIn, type SignInMode } from '../sync/dropboxAuth';
import { statusText, useSyncStatus } from './SyncStatus';

interface Props {
  controller: SyncController;
  /** A message from coming back from Dropbox's page, shown once. */
  notice?: { ok: boolean; message: string } | null;
  confirm: (message: string) => boolean;
  /** Opens Dropbox's sign-in page. Tests replace it. */
  go?: (url: string, mode: SignInMode) => void;
}

/** An iPhone Home Screen app keeps its storage apart from Safari, so it uses the code way (decision 58). */
export const isIosHomeScreenApp = () => (navigator as Navigator & { standalone?: boolean }).standalone === true;

const defaultGo = (url: string, mode: SignInMode) => {
  if (mode === 'redirect') window.location.assign(url);
  else window.open(url, '_blank', 'noopener');
};

export function SyncSection({ controller, notice, confirm, go = defaultGo }: Props) {
  const id = useId();
  const status = useSyncStatus(controller);
  const [codeMode, setCodeMode] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; message: string } | null>(notice ?? null);

  async function connect(mode: SignInMode) {
    setMessage(null);
    const url = await startSignIn(mode, { redirectUri: redirectUriFor(window.location) });
    if (mode === 'code') setCodeMode(true);
    go(url, mode);
  }

  async function submitCode() {
    setBusy(true);
    const result = await controller.connectWithCode(code);
    setMessage(result);
    if (result.ok) {
      setCodeMode(false);
      setCode('');
    }
    setBusy(false);
  }

  async function disconnect() {
    if (!confirm('Disconnect Dropbox on this device? Your collection stays here and in Dropbox; this device just stops syncing.')) return;
    await controller.disconnect();
    setMessage({ ok: true, message: 'Dropbox is disconnected on this device.' });
  }

  const connected = status.kind !== 'off';
  return (
    <section className="sheet settings__section" aria-labelledby={`${id}-sync`}>
      <h3 className="section-title" id={`${id}-sync`}>
        Sync with Dropbox
      </h3>

      {connected ? (
        <div className="settings__block">
          <p className={`sync sync--${status.kind} sync--large`} role="status">
            <span className="sync__dot" aria-hidden="true" />
            {statusText(status)}
          </p>
          {status.kind === 'error' && <p className="notice notice--warn">{status.message}</p>}
          <p className="muted">Changes sync by themselves: when Shelf opens, a few seconds after each change, and every minute while it is open. Everything is kept in your Dropbox in the folder Apps › Shelf.</p>
          <div className="inline-row inline-row--wrap">
            {status.kind === 'error' && status.needsConnect ? (
              <button type="button" className="button button--primary" onClick={() => void connect(isIosHomeScreenApp() ? 'code' : 'redirect')}>
                Connect again
              </button>
            ) : (
              <button type="button" className="button button--primary" disabled={status.kind === 'syncing'} onClick={() => void controller.syncNow()}>
                Sync now
              </button>
            )}
            <button type="button" className="link-button link-button--danger" onClick={() => void disconnect()}>
              Disconnect Dropbox
            </button>
          </div>
        </div>
      ) : (
        <div className="settings__block">
          <p className="muted">Connect your Dropbox to keep this device and your other devices in step. You sign in on Dropbox's own page; Shelf never sees your password and can only use its own folder.</p>
          {!codeMode ? (
            <div className="inline-row inline-row--wrap">
              <button type="button" className="button button--primary" onClick={() => void connect(isIosHomeScreenApp() ? 'code' : 'redirect')}>
                Connect Dropbox
              </button>
              {!isIosHomeScreenApp() && (
                <button type="button" className="link-button" onClick={() => void connect('code')}>
                  Use a code instead
                </button>
              )}
            </div>
          ) : (
            <form
              className="code-form"
              onSubmit={(e) => {
                e.preventDefault();
                void submitCode();
              }}
            >
              <p>Dropbox opened in a new window. Sign in, press <strong>Allow</strong>, then copy the code it shows and paste it here.</p>
              <label className="field__label" htmlFor={`${id}-code`}>
                Code from Dropbox
              </label>
              <input id={`${id}-code`} className="field__input" autoComplete="off" autoCapitalize="off" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} />
              <div className="inline-row inline-row--wrap">
                <button type="submit" className="button button--primary" disabled={busy || code.trim() === ''}>
                  Connect
                </button>
                <button
                  type="button"
                  className="button button--secondary"
                  onClick={() => {
                    cancelSignIn();
                    setCodeMode(false);
                    setCode('');
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}
      {message && (
        <p className={`notice ${message.ok ? 'notice--ok' : 'notice--warn'}`} role={message.ok ? 'status' : 'alert'}>
          {message.message}
        </p>
      )}
    </section>
  );
}
