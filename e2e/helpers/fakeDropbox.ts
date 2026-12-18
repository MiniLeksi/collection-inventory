// A pretend Dropbox that browser tests share between devices: it answers the sign-in page, the token call and the
// file calls. The real Dropbox is tried by the owner on their own devices.
import type { BrowserContext } from '@playwright/test';

/** A pretend Dropbox shared by both devices: answers the sign-in page, the token call, and the file calls. */
export function fakeDropbox() {
  const files = new Map<string, Buffer>();
  async function attach(context: BrowserContext) {
    await context.route('https://www.dropbox.com/oauth2/authorize**', (route) => {
      const url = new URL(route.request().url());
      const back = `${url.searchParams.get('redirect_uri')}?code=CODE&state=${url.searchParams.get('state')}`;
      return route.fulfill({ status: 302, headers: { location: back } });
    });
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' };
    const json = (body: unknown, status = 200) => ({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    await context.route(/https:\/\/(api|content)\.dropboxapi\.com\/.*/, (route) => {
      const request = route.request();
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      const url = request.url();
      const arg = request.headers()['dropbox-api-arg'];
      if (url.endsWith('/oauth2/token')) return route.fulfill(json({ access_token: 'sl.T', expires_in: 14400, refresh_token: 'R' }));
      if (url.endsWith('/files/upload')) {
        files.set(JSON.parse(arg!).path, request.postDataBuffer() ?? Buffer.alloc(0));
        return route.fulfill(json({}));
      }
      if (url.endsWith('/files/download')) {
        const data = files.get(JSON.parse(arg!).path);
        return data ? route.fulfill({ status: 200, headers: cors, body: data }) : route.fulfill(json({ error_summary: 'path/not_found/' }, 409));
      }
      if (url.endsWith('/files/list_folder')) {
        const folder = (JSON.parse(request.postData()!) as { path: string }).path;
        const entries = [...files.keys()].filter((p) => p.startsWith(`${folder}/`)).map((p) => ({ '.tag': 'file', path_display: p }));
        return entries.length ? route.fulfill(json({ entries, cursor: 'c', has_more: false })) : route.fulfill(json({ error_summary: 'path/not_found/' }, 409));
      }
      return route.fulfill(json({}));
    });
  }
  return { files, attach };
}
