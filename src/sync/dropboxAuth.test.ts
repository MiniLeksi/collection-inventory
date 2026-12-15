import { describe, expect, it, vi } from 'vitest';
import { challengeFor, DROPBOX_APP_KEY, finishSignIn, hasPendingSignIn, makeVerifier, readRedirect, redirectUriFor, refreshToken, startSignIn } from './dropboxAuth';

const memory = () => {
  const map = new Map<string, string>();
  return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k) };
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('PKCE pieces', () => {
  it('makes the challenge exactly as RFC 7636 describes', async () => {
    expect(await challengeFor('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
  });

  it('makes long random verifiers from the allowed letters', () => {
    const v = makeVerifier();
    expect(v).toMatch(/^[A-Za-z0-9_-]{64}$/);
    expect(makeVerifier()).not.toBe(v);
  });

  it('works out the address Dropbox sends the browser back to', () => {
    expect(redirectUriFor({ origin: 'https://minileksi.github.io', pathname: '/collection-inventory/' })).toBe('https://minileksi.github.io/collection-inventory/');
    expect(redirectUriFor({ origin: 'https://minileksi.github.io', pathname: '/collection-inventory/index.html' })).toBe('https://minileksi.github.io/collection-inventory/');
  });
});

describe('signing in', () => {
  it('redirect way: asks for a long-lived token with PKCE, then swaps the code for tokens', async () => {
    const storage = memory();
    const url = new URL(await startSignIn('redirect', { storage, redirectUri: 'http://localhost:5173/' }));
    expect(url.origin + url.pathname).toBe('https://www.dropbox.com/oauth2/authorize');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: DROPBOX_APP_KEY,
      response_type: 'code',
      code_challenge_method: 'S256',
      token_access_type: 'offline',
      redirect_uri: 'http://localhost:5173/',
    });
    expect(hasPendingSignIn(storage)).toBe(true);

    const fetcher = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => json({ access_token: 'sl.A', expires_in: 14400, refresh_token: 'R1', token_type: 'bearer' }));
    const back = readRedirect(`?code=CODE1&state=${url.searchParams.get('state')}`);
    expect(back).toEqual({ code: 'CODE1', state: url.searchParams.get('state') });
    const token = await finishSignIn('CODE1', { state: url.searchParams.get('state')!, storage, fetch: fetcher as typeof fetch, now: () => 1_000 });

    expect(token).toEqual({ refreshToken: 'R1', accessToken: 'sl.A', expiresAt: 1_000 + 14_400_000, connectedAt: new Date(1_000).toISOString() });
    const body = fetcher.mock.calls[0]![1]!.body as URLSearchParams;
    expect(Object.fromEntries(body)).toMatchObject({ code: 'CODE1', grant_type: 'authorization_code', client_id: DROPBOX_APP_KEY, redirect_uri: 'http://localhost:5173/' });
    // The verifier sent now must be the one whose fingerprint went out first.
    expect(await challengeFor(body.get('code_verifier')!)).toBe(url.searchParams.get('code_challenge'));
    expect(hasPendingSignIn(storage)).toBe(false);
  });

  it('code way: no address to come back to; the pasted code is swapped the same way', async () => {
    const storage = memory();
    const url = new URL(await startSignIn('code', { storage }));
    expect(url.searchParams.has('redirect_uri')).toBe(false);
    const fetcher = vi.fn(async () => json({ access_token: 'sl.B', expires_in: 100, refresh_token: 'R2' }));
    const token = await finishSignIn('  PASTED  ', { storage, fetch: fetcher as unknown as typeof fetch, now: () => 0 });
    expect(token.refreshToken).toBe('R2');
    const body = (fetcher.mock.calls[0] as unknown as [string, RequestInit])[1].body as URLSearchParams;
    expect(body.get('code')).toBe('PASTED');
    expect(body.has('redirect_uri')).toBe(false);
  });

  it('refuses a redirect whose state does not match the sign-in started here', async () => {
    const storage = memory();
    await startSignIn('redirect', { storage, redirectUri: 'http://localhost:5173/' });
    await expect(finishSignIn('X', { state: 'someone-elses', storage, fetch: vi.fn() as unknown as typeof fetch })).rejects.toThrow('does not match');
  });

  it('explains a refused or cancelled sign-in in plain words', async () => {
    expect(readRedirect('?error=access_denied&error_description=The+user+chose+not+to+give+your+app+access')).toEqual({ error: 'The user chose not to give your app access' });
    expect(readRedirect('?foo=1')).toBeNull();
    const storage = memory();
    await startSignIn('code', { storage });
    await expect(finishSignIn('OLD', { storage, fetch: (async () => json({ error: 'invalid_grant' }, 400)) as typeof fetch })).rejects.toThrow('Dropbox did not accept this sign-in');
    await expect(finishSignIn('X', { storage, fetch: (async () => Promise.reject(new TypeError('offline'))) as typeof fetch })).rejects.toThrow('could not be reached');
  });
});

describe('staying signed in', () => {
  const token = { refreshToken: 'R', accessToken: 'old', expiresAt: 0, connectedAt: '2026-12-15T00:00:00.000Z' };

  it('gets a fresh access token with the refresh token', async () => {
    const fetcher = vi.fn(async () => json({ access_token: 'new', expires_in: 14400 }));
    expect(await refreshToken(token, { fetch: fetcher as unknown as typeof fetch, now: () => 5 })).toEqual({ ...token, accessToken: 'new', expiresAt: 5 + 14_400_000 });
  });

  it('says so plainly when the owner removed Shelf from their Dropbox', async () => {
    await expect(refreshToken(token, { fetch: (async () => json({ error: 'invalid_grant' }, 400)) as typeof fetch })).rejects.toThrow('Connect again in Settings');
  });
});
