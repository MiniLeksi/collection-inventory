// Signing in to Dropbox with PKCE (ADR 0005, decision 58). The owner signs in on Dropbox's own page; Nevermore only
// ever receives a code, which it swaps for tokens. There is no secret: PKCE proves it is the same app that asked,
// with a random "verifier" kept on the device and only its fingerprint ("challenge") sent out first.
//
// Two ways back from Dropbox's page:
//  - redirect: Dropbox sends the browser back to Shelf with ?code=… in the address (laptop);
//  - code: Dropbox shows the code and the owner pastes it into Shelf (iPhone Home Screen app, or as a fallback).

export const DROPBOX_APP_KEY = 'kjk37oeuikny6e8'; // public by design (decision 57); there is no App secret in Nevermore

const AUTHORIZE_URL = 'https://www.dropbox.com/oauth2/authorize';
const TOKEN_URL = 'https://api.dropboxapi.com/oauth2/token';
const REVOKE_URL = 'https://api.dropboxapi.com/2/auth/token/revoke';
const PENDING_KEY = 'shelf-dropbox-pending';

export type SignInMode = 'redirect' | 'code';

/** What Shelf keeps on the device once connected. */
export interface DropboxToken {
  refreshToken: string;
  accessToken: string;
  /** Milliseconds since 1970 when the access token stops working (about 4 hours after it was made). */
  expiresAt: number;
  connectedAt: string;
}

/** A sign-in problem; the message is shown to the owner as-is. */
export class DropboxAuthError extends Error {}

interface Pending {
  verifier: string;
  state: string;
  mode: SignInMode;
  redirectUri?: string;
  /** When the owner tapped Connect (milliseconds), so a forgotten code sign-in is not offered forever. */
  startedAt?: number;
}

type KeyValue = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
type Fetch = typeof fetch;

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** A random 64-character verifier from the letters PKCE allows. */
export function makeVerifier(): string {
  return base64url(crypto.getRandomValues(new Uint8Array(48)));
}

/** The verifier's fingerprint: SHA-256, in URL-safe base64 (RFC 7636). */
export async function challengeFor(verifier: string): Promise<string> {
  return base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
}

/** Where Dropbox sends the browser back: this page's address without any file name or query. */
export function redirectUriFor(location: Pick<Location, 'origin' | 'pathname'>): string {
  return location.origin + location.pathname.replace(/index\.html$/, '');
}

/**
 * Prepares a sign-in and returns the address of Dropbox's sign-in page. The verifier is kept on the device until
 * the code comes back.
 */
/** A sign-in made ready ahead of time: the Dropbox address and what to remember until Dropbox answers. */
export interface PreparedSignIn {
  url: string;
  pending: Pending;
}

/**
 * Makes a sign-in ready without starting it. This part takes a moment (the fingerprint is computed by the
 * browser in the background), so Settings does it before the owner taps Connect: an iPhone only opens a new
 * window if it happens the instant the owner taps (bug B-006).
 */
export async function prepareSignIn(mode: SignInMode, options: { redirectUri?: string } = {}): Promise<PreparedSignIn> {
  const pending: Pending = { verifier: makeVerifier(), state: makeVerifier().slice(0, 24), mode };
  if (mode === 'redirect') pending.redirectUri = options.redirectUri;
  const params = new URLSearchParams({
    client_id: DROPBOX_APP_KEY,
    response_type: 'code',
    code_challenge: await challengeFor(pending.verifier),
    code_challenge_method: 'S256',
    token_access_type: 'offline', // a refresh token, so the owner signs in once per device
  });
  if (mode === 'redirect' && pending.redirectUri) {
    params.set('redirect_uri', pending.redirectUri);
    params.set('state', pending.state);
  }
  return { url: `${AUTHORIZE_URL}?${params}`, pending };
}

/** Starts a prepared sign-in at once (no waiting): remembers it and returns Dropbox's address. */
export function beginSignIn(prepared: PreparedSignIn, storage: KeyValue = localStorage, now = Date.now()): string {
  storage.setItem(PENDING_KEY, JSON.stringify({ ...prepared.pending, startedAt: now }));
  return prepared.url;
}

/** Prepares and starts a sign-in in one go. Returns the address of Dropbox's sign-in page. */
export async function startSignIn(mode: SignInMode, options: { storage?: KeyValue; redirectUri?: string } = {}): Promise<string> {
  return beginSignIn(await prepareSignIn(mode, options), options.storage ?? localStorage);
}

/** How long a started code sign-in waits for its code (Dropbox's codes expire well before). */
export const CODE_WAIT_MS = 30 * 60 * 1000;

/**
 * True when the owner started signing in with a code in the last 30 minutes and has not finished. An iPhone often
 * restarts a Home Screen app while the owner copies the code from Dropbox, so Shelf uses this to bring the code
 * box back (bug B-007) instead of starting over, which would make the copied code useless.
 */
export function waitingForCode(storage: KeyValue = localStorage, now = Date.now()): boolean {
  try {
    const pending = JSON.parse(storage.getItem(PENDING_KEY) ?? 'null') as Pending | null;
    return pending?.mode === 'code' && now - (pending.startedAt ?? 0) < CODE_WAIT_MS;
  } catch {
    return false;
  }
}

export function hasPendingSignIn(storage: KeyValue = localStorage): boolean {
  return storage.getItem(PENDING_KEY) !== null;
}

/** Reads Dropbox's answer from the address after a redirect; null when the address has none. */
export function readRedirect(search: string): { code: string; state: string } | { error: string } | null {
  const params = new URLSearchParams(search);
  const error = params.get('error');
  if (error) return { error: params.get('error_description') ?? error };
  const code = params.get('code');
  const state = params.get('state');
  return code && state ? { code, state } : null;
}

async function tokenRequest(body: Record<string, string>, fetcher: Fetch): Promise<Record<string, unknown>> {
  let response: Response;
  try {
    response = await fetcher(TOKEN_URL, { method: 'POST', body: new URLSearchParams(body) });
  } catch {
    throw new DropboxAuthError('Dropbox could not be reached. Check the internet connection and try again.');
  }
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    if (data.error === 'invalid_grant') throw new DropboxAuthError('Dropbox did not accept this sign-in. It may be old or already used: connect again.');
    throw new DropboxAuthError(`Dropbox refused the sign-in (${String(data.error_description ?? data.error ?? response.status)}).`);
  }
  return data;
}

/**
 * Swaps the code from Dropbox for tokens. `state` is checked for the redirect way back, so a link from someone else
 * can't connect this device to their Dropbox.
 */
export async function finishSignIn(code: string, options: { state?: string; storage?: KeyValue; fetch?: Fetch; now?: () => number } = {}): Promise<DropboxToken> {
  const storage = options.storage ?? localStorage;
  const raw = storage.getItem(PENDING_KEY);
  if (!raw) throw new DropboxAuthError('This sign-in was not started here. Press Connect Dropbox again.');
  const pending = JSON.parse(raw) as Pending;
  if (pending.mode === 'redirect' && options.state !== pending.state) throw new DropboxAuthError('This sign-in does not match the one started here. Press Connect Dropbox again.');

  const body: Record<string, string> = { code: code.trim(), grant_type: 'authorization_code', code_verifier: pending.verifier, client_id: DROPBOX_APP_KEY };
  if (pending.mode === 'redirect' && pending.redirectUri) body.redirect_uri = pending.redirectUri;
  const data = await tokenRequest(body, options.fetch ?? fetch);
  storage.removeItem(PENDING_KEY);

  const now = (options.now ?? Date.now)();
  if (typeof data.refresh_token !== 'string' || typeof data.access_token !== 'string') throw new DropboxAuthError('Dropbox sent an incomplete answer. Please connect again.');
  return {
    refreshToken: data.refresh_token,
    accessToken: data.access_token,
    expiresAt: now + Number(data.expires_in ?? 14400) * 1000,
    connectedAt: new Date(now).toISOString(),
  };
}

export function cancelSignIn(storage: KeyValue = localStorage): void {
  storage.removeItem(PENDING_KEY);
}

/** Gets a fresh access token with the long-lived refresh token. */
export async function refreshToken(token: DropboxToken, options: { fetch?: Fetch; now?: () => number } = {}): Promise<DropboxToken> {
  try {
    const data = await tokenRequest({ grant_type: 'refresh_token', refresh_token: token.refreshToken, client_id: DROPBOX_APP_KEY }, options.fetch ?? fetch);
    return { ...token, accessToken: String(data.access_token), expiresAt: (options.now ?? Date.now)() + Number(data.expires_in ?? 14400) * 1000 };
  } catch (e) {
    if (e instanceof DropboxAuthError && e.message.startsWith('Dropbox did not accept')) {
      throw new DropboxAuthError('Dropbox has disconnected Nevermore (the access was removed). Connect again in Settings.');
    }
    throw e;
  }
}

/** Tells Dropbox to forget this device's access. Failing quietly is fine: the token is deleted here anyway. */
export async function revokeToken(accessToken: string, fetcher: Fetch = fetch): Promise<void> {
  try {
    await fetcher(REVOKE_URL, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` } });
  } catch {
    // offline: the access simply expires on its own
  }
}
