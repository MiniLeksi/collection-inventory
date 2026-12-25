// B-005 in a real browser: when a new version is published, an open Shelf window switches to it by itself.
// Before, the new version waited until every Shelf window and tab was closed, so an installed app stayed old.
//
// The browser fetches the offline helper's file itself, out of Playwright's reach, so this test serves a copy
// of the build from its own small web server and really replaces that file with a "newer version".
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { expect, test } from '@playwright/test';

const TYPES: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};

let dir: string;
let server: Server;
let base: string;
test.beforeAll(async () => {
  test.skip(!!process.env.LIVE_URL, 'Needs its own copy of the build');
  dir = mkdtempSync(join(tmpdir(), 'shelf-update-'));
  cpSync('dist', dir, { recursive: true });
  server = createServer((req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url!, 'http://x').pathname)).replace(/^([/\\])+/, '') || 'index.html';
    try {
      const body = readFileSync(join(dir, path)); // read fresh every time, so a replaced file is served at once
      res.writeHead(200, { 'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  base = `http://localhost:${(server.address() as { port: number }).port}/`;
});
test.afterAll(() => {
  server?.close();
  if (dir) rmSync(dir, { recursive: true, force: true });
});

test('a newly published version takes over the open window by itself', async ({ page }) => {
  await page.goto(base);
  await expect(page.getByText('Your shelf is empty.').or(page.getByText('Nothing is on this phone yet.'))).toBeVisible(); // the laptop's or the phone's first screen
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, { timeout: 15_000 });
  await page.evaluate(() => ((window as unknown as { oldScreen: boolean }).oldScreen = true));

  // Publish a "new version": the offline helper's file changes.
  writeFileSync(join(dir, 'sw.js'), `${readFileSync(join(dir, 'sw.js'), 'utf8')}\n// a newer version`);
  const reloaded = page.waitForEvent('load', { timeout: 20_000 });
  await page.evaluate(async () => void (await navigator.serviceWorker.getRegistration())!.update());
  await reloaded;

  // The screen was reloaded onto the new version, and nothing is left waiting for windows to close.
  expect(await page.evaluate(() => (window as unknown as { oldScreen?: boolean }).oldScreen)).toBeUndefined();
  await expect(page.getByText('Your shelf is empty.').or(page.getByText('Nothing is on this phone yet.'))).toBeVisible(); // the laptop's or the phone's first screen
  expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())!.waiting)).toBeNull();
});
