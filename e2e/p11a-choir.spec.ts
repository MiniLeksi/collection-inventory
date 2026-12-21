// The Choir (package P11a, spec CH1 to CH9) in the built app at laptop size: the rooms bar takes you there, the CDs
// you own stand on the wheel, it turns by the keys, scrolling and dragging, every one of fifty CDs can be reached,
// a case opens and comes apart, and a CD moved or put in the box stays so after closing the app, with Undo.
// The collection is invented: the sample one (two HIM CDs owned, a Kate Bush one only wished for), or fifty made-up CDs.
import { expect, test, type Page } from '@playwright/test';
import { scanAxe } from './helpers/axe';
import { sampleCollection, seedCollection, type SeedItem } from './helpers/seedCollection';

test.skip(({ isMobile }) => isMobile, 'The phone never shows the rooms (spec L1)');

const stage = (page: Page) => page.getByRole('region', { name: 'The Choir' });
const caps = (page: Page) => page.locator('[data-caps] b');
const status = (page: Page) => page.locator('.choir [role="status"]');
const rooms = (page: Page) => page.getByRole('navigation', { name: 'Rooms' });

async function openChoir(page: Page) {
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(page.getByRole('region', { name: 'The Library' })).toBeVisible();
  await rooms(page).getByRole('button', { name: 'The Choir' }).click();
  await expect(stage(page)).toBeVisible();
}

async function start(page: Page, items?: SeedItem[]) {
  await seedCollection(page, items);
  await page.evaluate(() => localStorage.setItem('shelf-rooms', 'on'));
  await page.reload();
  await openChoir(page);
}

const fifty = (): SeedItem[] => Array.from({ length: 50 }, (_, i) => ({ id: `cd${String(i).padStart(2, '0')}`, type: 'CD' as const, names: [`Album ${i}`], creator: 'Made-up Band', status: 'Owned' as const }));

test('CH1, CH5: the rooms bar opens the Choir; the two CDs I own face me, the wished one is not there; no accessibility faults', async ({ page }) => {
  await start(page);
  await expect(rooms(page).getByRole('button', { name: 'The Choir' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByText('2 CDs on the wheel')).toBeVisible();
  await expect(caps(page)).toHaveText(['Join Me', 'Razorblade Romance']);
  await expect(page.locator('[data-cd]')).toHaveCount(2);
  await expect(page.locator('[data-cd="hounds"]')).toHaveCount(0);
  expect((await scanAxe(page, '.choir')).violations.map((v) => v.id)).toEqual([]);
  await rooms(page).getByRole('button', { name: 'The Crypt' }).click();
  await expect(page.getByRole('region', { name: 'The Crypt' })).toBeVisible();
});

test('CH6: with fifty CDs, the arrow keys bring every one to the front, and so does Tab', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page, fifty());
  await expect(page.getByText('50 CDs on the wheel')).toBeVisible();
  await page.locator('[data-cd="cd00"]').focus();
  const seen = new Set<string>();
  for (let n = 0; n < 50; n++) {
    seen.add((await caps(page).nth(1).textContent()) ?? '');
    await page.keyboard.press('ArrowRight');
  }
  expect(seen.size).toBe(50);
  await expect(caps(page)).toHaveText(['Album 0', 'Album 1']);
  // Tab: each case in turn takes the focus and comes to the front.
  for (const i of [1, 2, 3]) {
    await page.keyboard.press('Tab');
    await expect(page.locator(`[data-cd="cd0${i}"]`)).toBeFocused();
    await expect(page.locator(`[data-cd="cd0${i}"]`)).toHaveAttribute('data-front', 'true');
  }
  await page.locator('[data-cd="cd37"]').focus();
  await expect(page.locator('[data-cd="cd37"]')).toHaveAttribute('data-front', 'true');
});

test('CH5: scrolling and dragging turn the wheel, and it stops with two in front', async ({ page }) => {
  await start(page, fifty());
  const box = (await stage(page).boundingBox())!;
  await page.mouse.move(box.x + 60, box.y + 60);
  await page.mouse.wheel(0, 300);
  await expect(caps(page)).not.toHaveText(['Album 0', 'Album 1']);
  await expect(caps(page)).toHaveCount(2);
  const after = await caps(page).allTextContents();
  await page.mouse.move(box.x + 80, box.y + 40);
  await page.mouse.down();
  await page.mouse.move(box.x + 300, box.y + 40, { steps: 8 });
  await page.mouse.up();
  await expect(caps(page)).not.toHaveText(after);
  await expect(caps(page)).toHaveCount(2);
});

test('CH7: the case under the mouse grows', async ({ page }) => {
  await start(page);
  const grow = page.locator('[data-cd="razor"] .cd__grow');
  expect(await grow.evaluate((e) => getComputedStyle(e).transform)).toBe('none');
  await page.locator('[data-cd="razor"]').hover();
  await expect.poll(() => grow.evaluate((e) => getComputedStyle(e).transform)).toMatch(/^matrix\(1\.09/);
});

test('CH8: a click opens the case and takes it apart into back, disc, booklet and lid; it goes together again; Esc goes back to the wheel', async ({ page }) => {
  await start(page);
  await page.locator('[data-cd="razor"]').click();
  const opened = page.getByRole('group', { name: 'Razorblade Romance, opened' });
  await expect(opened).toBeVisible();
  await expect(page.locator('.parts')).toHaveAttribute('data-apart', 'true');
  await expect(page.locator('[data-part]')).toHaveCount(4);
  await expect(page.locator('.part__tag')).toHaveText(['Back', 'Disc', 'Booklet', 'Lid']);
  await opened.getByRole('button', { name: 'Put together' }).click();
  await expect(page.locator('.parts')).toHaveAttribute('data-apart', 'false');
  expect((await scanAxe(page, '.choir')).violations.map((v) => v.id)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(opened).toHaveCount(0);
  await expect(page.locator('[data-cd="razor"]')).toBeFocused();
});

test('CH2: One place later moves it and it stays moved after closing the app; Undo puts it back', async ({ page }) => {
  await start(page);
  await page.locator('[data-cd="join"]').click();
  await page.getByRole('button', { name: 'One place later' }).click();
  await expect(status(page)).toHaveText('Moved one place on.');
  await page.getByRole('button', { name: 'Back to the wheel' }).click();
  await expect(caps(page)).toHaveText(['Razorblade Romance', 'Join Me']);
  await page.reload();
  await openChoir(page);
  await expect(caps(page)).toHaveText(['Razorblade Romance', 'Join Me']);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(caps(page)).toHaveText(['Join Me', 'Razorblade Romance']);
});

test('CH3: In the unpacking box takes it off the wheel; Put it on the wheel brings it back; both are kept', async ({ page }) => {
  await start(page);
  await page.locator('[data-cd="join"]').click();
  await page.getByRole('button', { name: 'In the unpacking box' }).click();
  await expect(status(page)).toHaveText('Join Me is in the unpacking box.');
  await expect(page.getByText('1 CD on the wheel · 1 waiting in the unpacking box')).toBeVisible();
  await expect(page.locator('[data-cd]')).toHaveCount(1);
  await page.reload();
  await openChoir(page);
  await page.getByRole('button', { name: 'Unpack 1' }).click();
  expect((await scanAxe(page, '.choir')).violations.map((v) => v.id)).toEqual([]);
  await page.getByRole('button', { name: 'Put it on the wheel: Join Me' }).click();
  await expect(status(page)).toHaveText('Join Me is on the wheel.');
  await expect(page.locator('[data-cd]')).toHaveCount(2);
  await expect(page.getByText('No CDs wait in the box.')).toBeVisible();
});

test('CH9: the Choir fits a 1280 by 720 laptop without scrolling the page, with a case open', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await start(page, [...sampleCollection(), ...fifty()]);
  await page.locator('[data-front]').first().click();
  await expect(page.getByRole('button', { name: 'Back to the wheel' })).toBeInViewport();
  expect(await page.evaluate(() => document.scrollingElement!.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
});
