// The Dropbox store against a pretend Dropbox web server that answers the way Dropbox's HTTP API does.
import { describe, expect, it, vi } from 'vitest';
import { apiArg, DropboxRemote, RemoteError } from './dropboxRemote';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** A small fake of Dropbox's API: files in a map, pages of 2 entries, and tokens that can expire. */
function fakeDropbox() {
  const files = new Map<string, Uint8Array>();
  let validToken = 'T1';
  const calls: string[] = [];
  const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const headers = new Headers(init?.headers);
    calls.push(url.replace(/^https:\/\/[a-z.]+\/2/, ''));
    if (headers.get('Authorization') !== `Bearer ${validToken}`) return json({ error_summary: 'expired_access_token/' }, 401);
    const arg = headers.get('Dropbox-API-Arg');
    if (url.endsWith('/files/upload')) {
      const { path } = JSON.parse(arg!) as { path: string };
      files.set(path, new Uint8Array(init!.body as ArrayBuffer));
      return json({ path_display: path });
    }
    if (url.endsWith('/files/download')) {
      const { path } = JSON.parse(arg!) as { path: string };
      const data = files.get(path);
      return data ? new Response(data.slice().buffer as ArrayBuffer) : json({ error_summary: 'path/not_found/' }, 409);
    }
    if (url.endsWith('/files/list_folder') || url.endsWith('/files/list_folder/continue')) {
      const body = JSON.parse(String(init!.body)) as { path?: string; cursor?: string };
      const folder = body.path ?? body.cursor!.split('|')[0]!;
      const start = body.cursor ? Number(body.cursor.split('|')[1]) : 0;
      const all = [...files.keys()].filter((p) => p.startsWith(`${folder}/`)).sort();
      if (all.length === 0 && !body.cursor) return json({ error_summary: 'path/not_found/..' }, 409);
      const entries = all.slice(start, start + 2).map((p) => ({ '.tag': 'file', path_display: p }));
      if (start === 0) entries.unshift({ '.tag': 'folder', path_display: folder });
      return json({ entries, cursor: `${folder}|${start + 2}`, has_more: start + 2 < all.length });
    }
    return json({}, 404);
  });
  return { files, fetcher: fetcher as unknown as typeof fetch, calls, expire: (next: string) => (validToken = next) };
}

describe('DropboxRemote', () => {
  it('writes, lists (page by page, files only) and reads back text and bytes', async () => {
    const box = fakeDropbox();
    const remote = new DropboxRemote(async () => 'T1', box.fetcher);
    expect(await remote.list('changes/')).toEqual([]); // folder not there yet

    await remote.write('changes/dev-a/0000000001-0000000002.json', '[{"x":"Jujutsu Kaisen"}]');
    await remote.write('changes/dev-a/0000000003-0000000003.json', '[]');
    await remote.write('changes/dev-b/0000000001-0000000001.json', '[]');
    await remote.writeBytes('photos/abc.jpg', new Uint8Array([1, 2, 3]).buffer);

    expect(await remote.list('changes/')).toEqual(['changes/dev-a/0000000001-0000000002.json', 'changes/dev-a/0000000003-0000000003.json', 'changes/dev-b/0000000001-0000000001.json']);
    expect(await remote.read('changes/dev-a/0000000001-0000000002.json')).toBe('[{"x":"Jujutsu Kaisen"}]');
    expect([...new Uint8Array(await remote.readBytes('photos/abc.jpg'))]).toEqual([1, 2, 3]);
  });

  it('refreshes an expired access token once and carries on', async () => {
    const box = fakeDropbox();
    box.expire('T2');
    const token = vi.fn(async (fresh?: boolean) => (fresh ? 'T2' : 'T1'));
    const remote = new DropboxRemote(token, box.fetcher);
    await remote.write('changes/a/0000000001-0000000001.json', '[]');
    expect(token).toHaveBeenLastCalledWith(true);
    expect(box.files.has('/changes/a/0000000001-0000000001.json')).toBe(true);
  });

  it('reports a dropped connection as offline, and other problems plainly', async () => {
    const offline = new DropboxRemote(async () => 'T', (async () => Promise.reject(new TypeError('Failed to fetch'))) as typeof fetch);
    await expect(offline.list('changes/')).rejects.toMatchObject({ offline: true });

    const full = new DropboxRemote(async () => 'T', (async () => json({ error_summary: 'path/insufficient_space/' }, 409)) as typeof fetch);
    await expect(full.write('photos/x.jpg', 'x')).rejects.toThrow('Your Dropbox is full');
    const busy = new DropboxRemote(async () => 'T', (async () => json({}, 429)) as typeof fetch);
    await expect(busy.read('changes/x')).rejects.toBeInstanceOf(RemoteError);
  });

  it('writes the argument header in plain ASCII, as Dropbox requires', () => {
    expect(apiArg({ path: '/photos/ñ.jpg' })).toBe('{"path":"/photos/\\u00f1.jpg"}');
  });
});
