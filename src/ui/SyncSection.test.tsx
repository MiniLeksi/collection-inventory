// B-006: on an iPhone Home Screen app, Connect Dropbox did nothing. Safari only opens a new window when it
// happens during the tap itself, and Shelf first waited for the sign-in fingerprint. Now it is made ready while
// Settings is open, so the tap opens Dropbox's page at once.
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SyncController } from '../sync/controller';
import { SyncSection } from './SyncSection';
import { beginSignIn, prepareSignIn } from '../sync/dropboxAuth';

const OFF = { kind: 'off' };
const offController = {
  subscribe: () => () => {},
  getStatus: () => OFF,
} as unknown as SyncController;

afterEach(() => {
  delete (navigator as Navigator & { standalone?: boolean }).standalone;
});

describe('SyncSection (B-006)', () => {
  it('opens Dropbox during the tap itself on an iPhone Home Screen app', async () => {
    (navigator as Navigator & { standalone?: boolean }).standalone = true;
    const go = vi.fn();
    render(<SyncSection controller={offController} confirm={() => true} go={go} />);
    await new Promise((r) => setTimeout(r, 50)); // Settings has been open a moment

    fireEvent.click(screen.getByRole('button', { name: 'Connect Dropbox' }));
    // No waiting here: anything opened later than the tap is blocked by the iPhone.
    expect(go).toHaveBeenCalledWith(expect.stringContaining('https://www.dropbox.com/oauth2/authorize?client_id=kjk37oeuikny6e8'), 'code');
    expect(localStorage.getItem('shelf-dropbox-pending')).toContain('"mode":"code"');
    expect(await screen.findByLabelText('Code from Dropbox')).toBeInTheDocument();
  });

  it('a second tap starts a fresh sign-in', async () => {
    const go = vi.fn();
    render(<SyncSection controller={offController} confirm={() => true} go={go} />);
    await new Promise((r) => setTimeout(r, 50));
    fireEvent.click(screen.getByRole('button', { name: 'Connect Dropbox' }));
    await new Promise((r) => setTimeout(r, 50));
    fireEvent.click(screen.getByRole('button', { name: 'Connect Dropbox' }));
    expect(go).toHaveBeenCalledTimes(2);
    const challenge = (n: number) => new URL(go.mock.calls[n]![0] as string).searchParams.get('code_challenge');
    expect(challenge(0)).not.toBe(challenge(1));
    expect(go.mock.calls[0]![1]).toBe('redirect');
  });
});

// B-007: an iPhone often restarts a Home Screen app while the owner copies the code from Dropbox. Coming back,
// the code box must still be there; starting over would make the copied code useless.
describe('SyncSection (B-007)', () => {
  it('brings the code box back after a restart, for the sign-in already started', async () => {
    const started = await prepareSignIn('code');
    beginSignIn(started, localStorage, Date.now() - 60_000); // tapped Connect a minute ago, then Shelf restarted
    const go = vi.fn();
    render(<SyncSection controller={offController} confirm={() => true} go={go} />);
    expect(screen.getByLabelText('Code from Dropbox')).toBeInTheDocument();
    expect(go).not.toHaveBeenCalled();
    expect(localStorage.getItem('shelf-dropbox-pending')).toContain(started.pending.verifier);
  });

  it('forgets a code sign-in left unfinished for more than 30 minutes', async () => {
    beginSignIn(await prepareSignIn('code'), localStorage, Date.now() - 31 * 60_000);
    render(<SyncSection controller={offController} confirm={() => true} />);
    expect(screen.queryByLabelText('Code from Dropbox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Connect Dropbox' })).toBeInTheDocument();
  });
});
