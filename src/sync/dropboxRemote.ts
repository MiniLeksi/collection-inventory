// The owner's Dropbox App Folder as a RemoteStore (ADR 0005). Paths are relative to the app's own folder,
// for example "changes/<device>/0000000001-0000000004.json" or "photos/<hash>.jpg".
// Uses Dropbox's HTTP API directly (https://www.dropbox.com/developers/documentation/http/documentation):
// no Dropbox library, so nothing extra to download.
import type { RemoteStore } from './remote';

const API = 'https://api.dropboxapi.com/2';
const CONTENT = 'https://content.dropboxapi.com/2';

/** A Dropbox problem. `offline` is true when the network itself failed, so the app can say "Offline". */
export class RemoteError extends Error {
  constructor(
    message: string,
    readonly status = 0,
    readonly offline = false,
  ) {
    super(message);
  }
}

/** Gives an access token; with `fresh`, a newly refreshed one (after Dropbox said the old one expired). */
export type TokenSource = (fresh?: boolean) => Promise<string>;

/** Dropbox wants its argument header in plain ASCII: other letters are written as \uXXXX. */
export function apiArg(value: unknown): string {
  return JSON.stringify(value).replace(/[\u007f-￿]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
}

export class DropboxRemote implements RemoteStore {
  constructor(
    private readonly token: TokenSource,
    private readonly fetcher: typeof fetch = (...args) => fetch(...args),
  ) {}

  /** Sends a request with the access token; if Dropbox says it expired, refreshes it once and tries again. */
  private async call(url: string, init: RequestInit): Promise<Response> {
    let fresh = false;
    for (;;) {
      const headers = new Headers(init.headers);
      headers.set('Authorization', `Bearer ${await this.token(fresh)}`);
      let response: Response;
      try {
        response = await this.fetcher(url, { ...init, headers });
      } catch {
        throw new RemoteError('No internet connection.', 0, true);
      }
      if (response.status === 401 && !fresh) {
        fresh = true;
        continue;
      }
      return response;
    }
  }

  private async fail(response: Response, what: string): Promise<never> {
    const text = await response.text().catch(() => '');
    let summary = text;
    try {
      summary = (JSON.parse(text) as { error_summary?: string }).error_summary ?? text;
    } catch {
      // not JSON: keep the text
    }
    if (response.status === 429) throw new RemoteError('Dropbox asked Nevermore to slow down. It will try again shortly.', 429);
    if (response.status === 507 || /insufficient_space/.test(summary)) throw new RemoteError('Your Dropbox is full. Free some space, then press Retry.', response.status);
    throw new RemoteError(`Dropbox could not ${what} (${response.status}${summary ? `: ${summary.slice(0, 120)}` : ''}).`, response.status);
  }

  async list(prefix: string): Promise<string[]> {
    const folder = `/${prefix.replace(/\/+$/, '')}`;
    const paths: string[] = [];
    let response = await this.call(`${API}/files/list_folder`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: folder, recursive: true, limit: 2000 }),
    });
    for (;;) {
      if (response.status === 409) {
        const text = await response.clone().text();
        if (text.includes('not_found')) return paths; // the folder doesn't exist yet: nothing there
      }
      if (!response.ok) await this.fail(response, 'list the files');
      const page = (await response.json()) as { entries: { '.tag': string; path_display: string }[]; cursor: string; has_more: boolean };
      for (const entry of page.entries) if (entry['.tag'] === 'file') paths.push(entry.path_display.replace(/^\//, ''));
      if (!page.has_more) return paths.filter((p) => p.startsWith(prefix));
      response = await this.call(`${API}/files/list_folder/continue`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cursor: page.cursor }),
      });
    }
  }

  private async download(path: string): Promise<Response> {
    const response = await this.call(`${CONTENT}/files/download`, { method: 'POST', headers: { 'Dropbox-API-Arg': apiArg({ path: `/${path}` }) } });
    if (!response.ok) await this.fail(response, `read ${path}`);
    return response;
  }

  private async upload(path: string, body: BodyInit): Promise<void> {
    const response = await this.call(`${CONTENT}/files/upload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        // "overwrite": sending the same file again after a dropped connection must not fail or make a copy.
        'Dropbox-API-Arg': apiArg({ path: `/${path}`, mode: 'overwrite', mute: true }),
      },
      body,
    });
    if (!response.ok) await this.fail(response, `save ${path}`);
  }

  async read(path: string): Promise<string> {
    return (await this.download(path)).text();
  }

  async readBytes(path: string): Promise<ArrayBuffer> {
    return (await this.download(path)).arrayBuffer();
  }

  async write(path: string, content: string): Promise<void> {
    await this.upload(path, new TextEncoder().encode(content));
  }

  async writeBytes(path: string, data: ArrayBuffer): Promise<void> {
    await this.upload(path, data);
  }
}
