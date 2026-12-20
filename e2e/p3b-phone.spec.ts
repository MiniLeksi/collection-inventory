// Package P3b (spec P6, T3 to T5) in a real browser: the eight templates, my own, the readability warning, the
// background picture, text and picture size, and templates made on the laptop reaching the phone.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { fakeDropbox } from './helpers/fakeDropbox';
import { seedCollection } from './helpers/seedCollection';
import { addStopwatch, inWords, judged } from './helpers/stopwatch';

const PHONE = { width: 390, height: 844 };
/** A 4 by 4 red PNG. */
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAEUlEQVR4nGP4z8AARwgWXg4ArpMP8aaUSCMAAAAASUVORK5CYII=', 'base64');

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(PHONE);
  await seedCollection(page);
});

const settings = (page: Page) => page.getByRole('dialog', { name: 'Settings' });
const openSettings = (page: Page) => page.getByRole('button', { name: 'Settings', exact: true }).click();
const tile = (page: Page, name: string) => page.getByRole('group', { name: 'Templates' }).getByRole('button', { name, exact: true });
const style = (page: Page, prop: string, selector = '.phone') => page.locator(selector).evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop);
const make = (page: Page) => page.getByRole('button', { name: /Make your own from this|Copy this template/ }).click();
const colour = (page: Page, name: string, value: string) => page.getByLabel(`${name} colour`).fill(value);
/** Edits are saved a moment after the last one. */
const saved = (page: Page) => page.waitForTimeout(700);

test('P6: picking another template changes the whole phone at once and is kept; the laptop’s look is untouched', async ({ page }) => {
  await openSettings(page);
  await expect(tile(page, 'Crypt')).toHaveAttribute('aria-pressed', 'true');
  const laptop = await page.evaluate(() => localStorage.getItem('shelf-looks'));
  await tile(page, 'Parchment').click();
  expect(await style(page, 'background-color')).toBe('rgb(239, 230, 212)');
  await page.reload();
  expect(await style(page, 'background-color')).toBe('rgb(239, 230, 212)');
  expect(await page.evaluate(() => localStorage.getItem('shelf-looks'))).toBe(laptop);
});

test('P6: text size and picture size change the phone at once and are kept', async ({ page }) => {
  await openSettings(page);
  await page.getByRole('slider', { name: 'Text size' }).fill('130');
  expect(await style(page, 'font-size')).toBe('22.1px');
  await page.getByRole('group', { name: 'Pictures' }).getByRole('button', { name: 'Off' }).click();
  await page.reload();
  expect(await style(page, 'font-size')).toBe('22.1px');
  await page.getByRole('navigation', { name: 'Pages' }).getByRole('button', { name: 'CDs' }).click();
  await expect(page.locator('.ph-row').first()).toBeVisible();
  await expect(page.locator('.ph-thumb').first()).toBeHidden();
});

test('P6: my own template starts as the one I see, and its colours show at once and are kept', async ({ page }) => {
  await openSettings(page);
  await tile(page, 'Candle').click();
  await make(page);
  await expect(tile(page, 'My look 1')).toHaveAttribute('aria-pressed', 'true');
  expect(await style(page, 'background-color')).toBe('rgb(20, 14, 9)');
  await colour(page, 'Background', '#102030');
  expect(await style(page, 'background-color')).toBe('rgb(16, 32, 48)');
  await page.getByRole('group', { name: 'Heading font' }).getByRole('button', { name: 'Cinzel' }).click();
  expect(await style(page, 'font-family', '.ph-sheet__title >> nth=0')).toContain('Cinzel');
  await saved(page);
  await page.reload();
  expect(await style(page, 'background-color')).toBe('rgb(16, 32, 48)');
});

test('P6: a hard-to-read choice warns in colours I can still read, and Fix makes the text readable', async ({ page }) => {
  await openSettings(page);
  await make(page);
  await colour(page, 'Text', '#0f0d10'); // the background's own colour
  const warning = page.getByRole('alert');
  await expect(warning).toContainText('The text is hard to read on this background.');
  await warning.getByRole('button', { name: 'Fix the text' }).click();
  await expect(warning).toBeHidden();
  expect(await style(page, 'color')).toBe('rgb(242, 236, 226)');
});

test('the name shows on the tile; an emptied name becomes “My look”', async ({ page }) => {
  await openSettings(page);
  await make(page);
  const name = page.getByRole('textbox', { name: 'Name' });
  await name.fill('Night shop');
  await expect(tile(page, 'Night shop')).toBeVisible();
  await name.fill('');
  await saved(page);
  await expect(name).toHaveValue(''); // not refilled while I am still in the field
  await name.blur();
  await expect(name).toHaveValue('My look');
});

test('six templates of my own at most; deleting takes two taps and goes back to Crypt', async ({ page }) => {
  await openSettings(page);
  for (let n = 1; n <= 6; n++) {
    await make(page);
    await expect(tile(page, `My look ${n}`)).toBeVisible();
  }
  await make(page);
  await expect(page.getByText('You can keep 6 templates. Delete one first.')).toBeVisible();
  await page.getByRole('button', { name: 'Delete this template' }).click();
  await expect(tile(page, 'My look 6')).toBeVisible();
  await page.getByRole('button', { name: 'Tap again to delete “My look 6”' }).click();
  await expect(tile(page, 'My look 6')).toHaveCount(0);
  await expect(tile(page, 'Crypt')).toHaveAttribute('aria-pressed', 'true');
});

test('a background picture shows behind the phone, can be darkened, and can be removed', async ({ page }) => {
  await openSettings(page);
  await make(page);
  await page.getByLabel('Background picture file').setInputFiles({ name: 'wall.png', mimeType: 'image/png', buffer: PNG });
  await expect.poll(() => style(page, 'background-image')).toMatch(/linear-gradient.*url\("blob:/);
  await page.getByRole('slider', { name: 'Darken the picture' }).fill('30');
  expect(await style(page, 'background-image')).toContain('rgba(15, 13, 16, 0.3)');
  await saved(page);
  await page.reload();
  await expect.poll(() => style(page, 'background-image')).toContain('rgba(15, 13, 16, 0.3)');
  await openSettings(page);
  await page.getByRole('button', { name: 'Remove' }).click();
  await expect.poll(() => style(page, 'background-image')).toBe('none');
});

test('a file that is not a picture is refused in plain words', async ({ page }) => {
  await openSettings(page);
  await make(page);
  await page.getByLabel('Background picture file').setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') });
  await expect(page.getByText("This photo can't be read here. Try a JPG or PNG picture.")).toBeVisible();
});

test('T4: my template deleted elsewhere: the phone shows Crypt', async ({ page }) => {
  await openSettings(page);
  await make(page);
  await colour(page, 'Background', '#102030');
  await saved(page);
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('collection-inventory');
        open.onsuccess = () => {
          const tx = open.result.transaction('templates', 'readwrite');
          tx.objectStore('templates').clear();
          tx.oncomplete = () => (open.result.close(), resolve());
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
  await page.reload();
  await expect(page.locator('.phone')).toBeVisible();
  await expect.poll(() => style(page, 'background-color')).toBe('rgb(15, 13, 16)');
});

test('settings with a template open: 44 px controls, nothing for axe, and nothing off a small screen at 160 %', async ({ page }) => {
  const check = async (screen: string) => {
    const small = await page.evaluate(
      (screen) =>
        [...document.querySelectorAll<HTMLElement>('.ph-settings button, .ph-settings input:not([type=file])')]
          .filter((el) => el.getBoundingClientRect().height < 44 || el.getBoundingClientRect().width < 44)
          .map((el) => `${screen}: "${(el.getAttribute('aria-label') ?? el.textContent ?? '').slice(0, 30)}" is smaller than 44 px`),
      screen,
    );
    const axe = (await new AxeBuilder({ page }).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${screen}: [${v.impact}] ${v.id}: ${n.target.join(' ')}`));
    return [...small, ...axe];
  };
  await openSettings(page);
  const found = await check('ready template');
  await make(page);
  await page.getByLabel('Background picture file').setInputFiles({ name: 'wall.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.getByRole('button', { name: 'Remove' })).toBeVisible();
  found.push(...(await check('own template')));
  await tile(page, 'Parchment').click();
  found.push(...(await check('light template')));
  await page.setViewportSize({ width: 320, height: 568 });
  await page.getByRole('slider', { name: 'Text size' }).fill('160');
  await tile(page, 'My look 1').click();
  found.push(...(await check('160 % on a small phone')));
  const wide = await settings(page).evaluate((el) => [...el.querySelectorAll('*')].filter((c) => c.getBoundingClientRect().right > window.innerWidth + 1).map((c) => c.className || c.tagName));
  expect(wide).toEqual([]);
  expect(found).toEqual([]);
});

test('a template made in the laptop’s Settings reaches the phone, which keeps its own choice (P6, decision 105)', async ({ browser, page }) => {
  const box = fakeDropbox();
  await page.setViewportSize({ width: 1280, height: 800 });
  await box.attach(page.context());
  await page.getByRole('button', { name: 'Settings' }).first().click();
  await page.getByRole('button', { name: 'Connect Dropbox' }).click();
  await expect(page.getByText('Dropbox is connected. Your collection now syncs by itself.')).toBeVisible();
  await page.getByRole('button', { name: 'Settings' }).first().click();
  await tile(page, 'Velvet').click();
  await make(page);
  await page.getByRole('textbox', { name: 'Name' }).fill('From the laptop');
  await page.getByLabel('Background picture file').setInputFiles({ name: 'wall.png', mimeType: 'image/png', buffer: PNG });
  await expect.poll(() => [...box.files.keys()].some((p) => p.startsWith('/photos/')), { timeout: 20_000 }).toBe(true);

  const other = await browser.newContext({ viewport: PHONE });
  await box.attach(other);
  const phone = await other.newPage();
  await phone.goto('./');
  await openSettings(phone);
  await phone.getByRole('button', { name: 'Connect Dropbox' }).click();
  await expect(tile(phone, 'From the laptop')).toBeVisible({ timeout: 20_000 });
  await expect(tile(phone, 'Crypt')).toHaveAttribute('aria-pressed', 'true'); // nothing changed by itself
  await tile(phone, 'From the laptop').click();
  await expect.poll(() => style(phone, 'background-image'), { timeout: 20_000 }).toContain('url("blob:'); // fetched once picked (T5)
  await other.close();
});

test('the Dropbox box in Settings follows the template too', async ({ page }) => {
  await openSettings(page);
  expect(await style(page, 'background-color', '.ph-dropbox .sheet')).toBe('rgb(28, 23, 26)'); // Crypt's card
  await tile(page, 'Parchment').click();
  expect(await style(page, 'background-color', '.ph-dropbox .sheet')).toBe('rgb(225, 216, 199)');
});

test('with text the colour of the background, the Settings button can still be seen, so I can get back', async ({ page }) => {
  await openSettings(page);
  await make(page);
  await colour(page, 'Text', '#0f0d10');
  for (const button of [page.getByRole('button', { name: '← Back' }), page.locator('.ph-gear')]) {
    expect(await button.evaluate((el) => [getComputedStyle(el).color, getComputedStyle(el).backgroundColor])).toEqual(['rgb(22, 17, 13)', 'rgb(242, 236, 226)']);
  }
});

/** The background colour of my own template as saved on this device (edits are saved a moment after the last one). */
const storedBackground = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const open = indexedDB.open('collection-inventory');
        open.onsuccess = () => {
          const all = open.result.transaction('templates').objectStore('templates').getAll();
          all.onsuccess = () => (open.result.close(), resolve((all.result[0] as { bg: string }).bg));
          all.onerror = () => reject(all.error);
        };
      }),
  );

/** Changes the background colour once for each given colour, timing each. */
const timeColours = (page: Page, colours: string[]) =>
  page.evaluate(async (colours) => {
    const phone = document.querySelector<HTMLElement>('.phone')!;
    const tries: number[] = [];
    for (const value of colours) {
      tries.push(await window.stopwatch.time(() => window.stopwatch.type('input[aria-label="Background colour"]', value), () => phone.style.getPropertyValue('--ph-bg') === value));
    }
    return tries;
  }, colours);

/** Changes the text size once for each given percentage (with the size in pixels it gives), timing each. */
const timeTextSizes = (page: Page, sizes: [string, string][]) =>
  page.evaluate(async (sizes) => {
    const phone = document.querySelector<HTMLElement>('.phone')!;
    const tries: number[] = [];
    for (const [percent, px] of sizes) {
      tries.push(await window.stopwatch.time(() => window.stopwatch.type('input[aria-label="Text size"]', percent), () => getComputedStyle(phone).fontSize === px));
    }
    return tries;
  }, sizes);

test('with 1,000 things loaded, a colour or text size change shows within 150 ms', { tag: '@speed' }, async ({ page }) => {
  const many = Array.from({ length: 1000 }, (_, i) => ({ id: `perf-${i}`, type: 'Manga' as const, names: [`Series ${Math.floor(i / 10)}`], creator: `Author ${i % 25}`, volume: (i % 10) + 1, status: 'Owned' as const }));
  await seedCollection(page, many);
  await page.getByRole('navigation', { name: 'Pages' }).getByRole('button', { name: 'Books' }).click();
  await openSettings(page);
  await make(page);
  await expect(tile(page, 'My look 1')).toHaveAttribute('aria-pressed', 'true');
  await addStopwatch(page);
  const colours = await timeColours(page, ['#123456', '#654321', '#204060', '#402060', '#123450']);
  await expect.poll(() => storedBackground(page)).toBe('#123450'); // so that saving it does not fall into a text size
  const sizes = await timeTextSizes(page, [['140', '23.8px'], ['130', '22.1px'], ['150', '25.5px'], ['120', '20.4px'], ['140', '23.8px']]);
  console.log(`colour ${inWords(colours)} ms, text size ${inWords(sizes)} ms`);
  expect(judged(colours)).toBeLessThan(150);
  expect(judged(sizes)).toBeLessThan(150);
});

test('every font a template offers is in the app itself (decision 103), so it looks as picked, also offline', async ({ page }) => {
  const missing = await page.evaluate(async () => {
    const wanted = ["400 16px 'Alegreya Sans'", "700 16px 'Alegreya Sans'", "400 16px 'Atkinson Hyperlegible'", '400 16px Literata', '700 16px Literata', '700 16px Grenze', "400 16px 'IM Fell English'", '700 16px Cinzel'];
    const loaded = await Promise.all(wanted.map(async (font) => ((await document.fonts.load(font)).length ? '' : font)));
    return loaded.filter(Boolean);
  });
  expect(missing).toEqual([]);
});
