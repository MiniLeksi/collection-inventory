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
  await expect(page.getByText('1 CD on the wheel')).toBeVisible();
  await expect(page.locator('[data-unpack]')).toHaveText('Unpack 1');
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

/** A real picture of one colour, made in the page, for the file chooser. */
async function picture(page: Page, colour: string) {
  const data = await page.evaluate((colour) => {
    const c = Object.assign(document.createElement('canvas'), { width: 300, height: 200 });
    const pen = c.getContext('2d')!;
    pen.fillStyle = colour;
    pen.fillRect(0, 0, 300, 200);
    return c.toDataURL('image/png').split(',')[1]!;
  }, colour);
  return { name: 'case.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') };
}

test('CH11, CH12, CH13: the order opens as a list; a row dragged takes another place; one Undo takes a run of moves back', async ({ page }) => {
  await start(page, fifty());
  await page.getByRole('button', { name: 'The order' }).click();
  const list = page.getByRole('complementary', { name: 'The order' });
  const names = () => list.locator('.choir__row b').allTextContents();
  await expect(list.getByRole('listitem')).toHaveCount(50);
  // Drag the first row onto the third with the mouse.
  const from = (await list.locator('[data-row="0"]').boundingBox())!;
  const to = (await list.locator('[data-row="2"]').boundingBox())!;
  await page.mouse.move(from.x + 40, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + 40, to.y + to.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => (await names()).slice(0, 3)).toEqual(['Album 1', 'Album 2', 'Album 0']);
  // The same CD moved on twice more with the keys: one Undo takes all three moves back.
  await list.getByRole('button', { name: /Album 0 ·/ }).click();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect.poll(async () => (await names())[4]).toBe('Album 0');
  expect((await scanAxe(page, '.choir')).violations.map((v) => v.id)).toEqual([]);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(async () => (await names()).slice(0, 3)).toEqual(['Album 0', 'Album 1', 'Album 2']);
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled();
});

test('CH14: a photo of the case and of the disc show on the wheel and the open case, and stay after closing the app', async ({ page }) => {
  await start(page);
  await page.locator('[data-cd="join"]').click();
  for (const [button, colour] of [['Use a photo of the case', '#a03040'], ['Use a photo of the disc', '#3060a0']] as const) {
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: button }).click();
    await (await chooser).setFiles(await picture(page, colour));
    await expect(status(page)).toHaveText(button.includes('case') ? 'That is its case now.' : 'That is its disc now.');
  }
  const shown = () => page.locator('.parts img').evaluateAll((all) => new Set(all.map((i) => (i as HTMLImageElement).src)).size);
  await expect.poll(shown).toBe(2);
  await page.reload();
  await openChoir(page);
  await expect(page.locator('[data-cd="join"] img').first()).toBeAttached();
  await page.locator('[data-cd="join"]').click();
  await page.getByRole('button', { name: 'Back to the first disc' }).click();
  await expect(status(page)).toHaveText('Back to the first disc.');
  await expect(page.getByRole('button', { name: 'Back to the first cover' })).toBeVisible();
});

test('CH17: discs are added and given photos, they stand side by side clear of the buttons at 1280 by 720, and stay after closing the app', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await start(page);
  await page.locator('[data-cd="join"]').click();
  const fits = async (name: string) => {
    await expect(page.locator('.parts')).toHaveAttribute('data-apart', 'true');
    await page.waitForTimeout(1200); // the parts come to rest
    await page.screenshot({ path: test.info().outputPath(`${name}.png`) });
    const tags = await page.locator('.part__tag').evaluateAll((all) => all.map((t) => t.getBoundingClientRect()).map((r) => ({ left: r.left, right: r.right, bottom: r.bottom })));
    const card = await page.locator('.choir__card').evaluate((c) => c.getBoundingClientRect().top);
    expect(Math.max(...tags.map((t) => t.bottom)), `${name}: the names above the buttons`).toBeLessThanOrEqual(card);
    expect(Math.min(...tags.map((t) => t.left)), `${name}: the left edge`).toBeGreaterThanOrEqual(0);
    expect(Math.max(...tags.map((t) => t.right)), `${name}: the right edge`).toBeLessThanOrEqual(1280);
    await expect(page.getByRole('button', { name: 'Back to the wheel' })).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.scrollingElement!.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
  };
  await fits('one');
  await page.getByRole('button', { name: 'Add a disc' }).click();
  await expect(status(page)).toHaveText('Disc 2 is in the case.');
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Use a photo of disc 2' }).click();
  await (await chooser).setFiles(await picture(page, '#3060a0'));
  await expect(status(page)).toHaveText('That is disc 2 now.');
  await fits('two');
  expect((await scanAxe(page, '.choir')).violations.map((v) => v.id)).toEqual([]);
  for (let n = 3; n <= 12; n++) {
    await page.getByRole('button', { name: 'Add a disc' }).click();
    await expect(status(page)).toHaveText(`Disc ${n} is in the case.`);
    if (n === 4) await fits('four');
  }
  await fits('twelve');
  await page.getByRole('button', { name: 'Disc 2', exact: true }).click();
  await fits('twelve, the second picked');
  await page.reload();
  await openChoir(page);
  await page.locator('[data-cd="join"]').click();
  await expect(page.locator('.part--disc')).toHaveCount(12);
  await expect(page.locator('[data-part="Disc 2"] img')).toBeAttached();
});

test('CH15: I don’t have it keeps its place faint and puts it on the wish list; Found it and Undo turn it, also after closing the app', async ({ page }) => {
  await start(page);
  await page.locator('[data-cd="join"]').click();
  await page.getByRole('button', { name: 'I don’t have it, only keep its place' }).click();
  await expect(status(page)).toHaveText('Join Me keeps its place, marked as not yours.');
  await expect(page.getByText('1 CD on the wheel')).toBeVisible();
  // The rest of the app hears of it: the wish list holds it now, one more than the six in the sample.
  await expect(page.getByRole('button', { name: 'Wishlist 7' })).toBeVisible();
  await page.reload();
  await openChoir(page);
  await expect(page.locator('[data-cd="join"]')).toHaveClass(/cd--faint/);
  await expect(page.getByText('1 CD on the wheel')).toBeVisible();
  expect((await scanAxe(page, '.choir')).violations.map((v) => v.id)).toEqual([]);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('2 CDs on the wheel')).toBeVisible();
  await expect(page.locator('[data-cd="join"]')).not.toHaveClass(/cd--faint/);
  await expect(page.getByRole('button', { name: 'Wishlist 6' })).toBeVisible();
});

test('CH9: with the order or a case open, nothing scrolls the page at 1280 by 720, and the case’s buttons are all in view', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await start(page, [...sampleCollection(), ...fifty()]);
  await page.getByRole('button', { name: 'The order' }).click();
  expect(await page.evaluate(() => document.scrollingElement!.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'The order' }).click();
  await page.locator('[data-front]').first().click();
  for (const name of ['Take apart', 'Put together']) if (await page.getByRole('button', { name }).count()) await expect(page.getByRole('button', { name })).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Back to the wheel' })).toBeInViewport();
  expect(await page.evaluate(() => document.scrollingElement!.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
  // Taken apart, the four parts and their names stay clear of the buttons.
  await expect(page.locator('.parts')).toHaveAttribute('data-apart', 'true');
  await page.waitForTimeout(1200);
  const bottom = await page.locator('.part__tag').evaluateAll((tags) => Math.max(...tags.map((t) => t.getBoundingClientRect().bottom)));
  const top = await page.locator('.choir__card').evaluate((card) => card.getBoundingClientRect().top);
  await page.screenshot({ path: test.info().outputPath('choir-open.png') });
  expect(bottom).toBeLessThanOrEqual(top);
});
