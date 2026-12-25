// How a book looks (package P8, spec K1 to K12) in the built app, in a real browser: the panel at laptop and narrow
// sizes, every control 44 pixels with a focus that can be seen, the keyboard and the finger, the colours as drawn, words
// typed and left when another book is pressed, a photo of a spine cut to the spine's shape, and Roman numerals that
// stay after a reload and can be undone. Invented collection; the repo is public.
import { expect, test, type Page } from '@playwright/test';
import { scanAxe } from './helpers/axe';
import { sampleCollection, seedCollection } from './helpers/seedCollection';

/** --room-focus and --room-panel, as the browser reports them. */
const FOCUS = 'rgb(240, 217, 160)';
const PANEL = 'rgb(23, 19, 22)';

const region = (page: Page) => page.getByRole('region', { name: 'The Library' });
const books = (page: Page) => region(page).locator('[data-book]');
const book = (page: Page, id: string) => region(page).locator(`[data-book="${id}"]`);
const status = (page: Page) => page.locator('.library [role="status"]');
const panel = (page: Page) => page.locator('.wood');
const inPanel = (page: Page, name: string | RegExp) => panel(page).getByRole('button', { name, exact: typeof name === 'string' });
const slider = (page: Page, name: RegExp) => panel(page).getByRole('slider', { name });
const thisBook = (page: Page) => page.getByRole('button', { name: 'This book', exact: true });
const lookButton = (page: Page) => page.getByRole('button', { name: 'Change its look' });
const undo = (page: Page) => page.getByRole('button', { name: 'Undo' });
const violations = (page: Page) => scanAxe(page, '.wood, .arrange').then((r) => r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`));

async function openLibrary(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(books(page)).toHaveCount(24);
}

async function setUp(page: Page, theme?: string): Promise<void> {
  await seedCollection(page, sampleCollection());
  await page.evaluate((theme) => {
    localStorage.setItem('shelf-rooms', 'on');
    if (theme) localStorage.setItem('shelf-looks', JSON.stringify({ theme }));
  }, theme);
  await page.reload();
  await openLibrary(page);
}

/** Chooses a book by the keyboard's focus and opens its panel from the bar. */
async function open(page: Page, id: string, title: string): Promise<void> {
  await book(page, id).focus();
  await thisBook(page).click();
  await lookButton(page).click();
  await expect(panel(page).getByRole('heading', { name: title, exact: true })).toBeFocused();
}

/** Moves the open book to an empty shelf, so that it has room to grow and turn. */
async function toEmptyShelf(page: Page): Promise<void> {
  await panel(page).getByRole('combobox', { name: 'Move it to' }).selectOption({ label: 'By the door, bottom shelf' });
  await inPanel(page, 'Move it').click();
  await expect(panel(page).getByText('By the door, bottom shelf.')).toBeVisible();
}

/** Controls of the panel smaller than 44 pixels (a tick is pressed by its whole label). */
const tooSmall = (page: Page) =>
  panel(page)
    .locator('button, input:not([hidden]), select')
    .evaluateAll((els) =>
      els
        .map((e) => (e.matches('[type="checkbox"]') ? e.closest('label')! : e))
        .filter((e) => e.getBoundingClientRect().height < 43.9 || e.getBoundingClientRect().width < 43.9)
        .map((e) => e.getAttribute('aria-label') ?? e.outerHTML.slice(0, 100)),
    );
const spills = (page: Page) => panel(page).evaluate((p) => p.scrollWidth > p.clientWidth || document.documentElement.scrollWidth > window.innerWidth);

/** The controls whose keyboard focus does not show as the room's own outline. */
async function unseenFocus(page: Page): Promise<string[]> {
  await page.keyboard.press('Shift'); // the keyboard is in use, so a focus counts as a keyboard focus
  return panel(page)
    .locator('button, input:not([hidden]), select')
    .evaluateAll(
      (els, colour) =>
        els
          .filter((e) => {
            (e as HTMLElement).focus();
            const s = getComputedStyle(e);
            return !(s.outlineStyle === 'solid' && parseFloat(s.outlineWidth) >= 2 && s.outlineColor === colour);
          })
          .map((e) => e.outerHTML.slice(0, 100)),
      FOCUS,
    );
}

async function checkPanel(page: Page, which: string): Promise<void> {
  expect(await tooSmall(page), which).toEqual([]);
  expect(await spills(page), which).toBe(false);
  expect(await violations(page), which).toEqual([]);
  expect(await unseenFocus(page), which).toEqual([]);
}

test.describe('on the laptop', () => {
  test.skip(({ isMobile }) => isMobile, 'The phone never shows the Library (spec L1)');

  for (const theme of ['clean-shelf', 'sakura'])
    test(`K10: in the ${theme} theme, 44 pixel controls, a focus that shows, nothing sideways, no accessibility problem`, async ({ page }, info) => {
      await setUp(page, theme);
      await open(page, 'ber3', 'Berserk 3');
      await expect(panel(page)).toHaveCSS('background-color', PANEL);
      await info.attach(`panel-${theme}`, { body: await page.screenshot({ path: info.outputPath('laptop.png') }), contentType: 'image/png' });
      await checkPanel(page, 'a manga');
      await inPanel(page, 'Close').click();
      await open(page, 'dracula', 'Dracula'); // in no series
      await expect(panel(page).getByRole('checkbox')).toHaveCount(0);
      await checkPanel(page, 'a book in no series');
    });

  test('K11, K12: one colour for a whole series, then for a whole row, drawn at once and still there after closing the app', async ({ page }, info) => {
    await setUp(page);
    await open(page, 'ber3', 'Berserk 3');
    const colourOf = (id: string) => book(page, id).locator('.book__body').evaluate((b) => (b as HTMLElement).style.backgroundColor);
    const pick = (hex: string) =>
      page.getByLabel('Book colour').evaluate((el, hex) => {
        (el as HTMLInputElement).value = hex;
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }, hex);
    const other = await colourOf('jjk1');
    await pick('#14506e');
    await inPanel(page, 'The same colours on all of Berserk').click();
    await expect(status(page)).toHaveText('All of Berserk has these colours now.');
    for (const id of ['ber1', 'ber2', 'ber14']) expect(await colourOf(id)).toBe('rgb(20, 80, 110)');
    expect(await colourOf('jjk1')).toBe(other);
    await inPanel(page, 'Take the colours off all of Berserk').scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath('series-dyed.png') });
    await checkPanel(page, 'a coloured series');
    await page.reload();
    await page.getByRole('button', { name: 'Library', exact: true }).click();
    await expect(book(page, 'ber1').locator('.book__body')).toHaveCSS('background-color', 'rgb(20, 80, 110)');
    await open(page, 'jjk1', 'Jujutsu Kaisen 1');
    await inPanel(page, 'The same colours on this whole row').click();
    await expect(status(page)).toHaveText(/^All \d+ books there have these colours now\.$/);
    const row = await book(page, 'jjk1').getAttribute('aria-label');
    const shelf = row!.slice(row!.indexOf(',') + 2);
    const all = await page.locator(`[data-book][aria-label$="${shelf}"] .book__body`).evaluateAll((bs) => bs.map((b) => (b as HTMLElement).style.backgroundColor));
    expect(all.length).toBeGreaterThan(5);
    expect(new Set(all)).toEqual(new Set([other]));
  });

  test('K1: the chosen book stays on screen beside the panel', async ({ page }) => {
    await setUp(page);
    await book(page, 'ber14').focus();
    await thisBook(page).click();
    await lookButton(page).click();
    await expect(panel(page)).toBeVisible();
    await expect(book(page, 'ber14')).toBeInViewport({ ratio: 0.9 });
  });

  test('K1, K9: by the keyboard alone: L, a slider that keeps the focus, Esc back to the book', async ({ page }) => {
    await setUp(page);
    await book(page, 'ber14').focus(); // the last of its row, with room to its right
    await page.keyboard.press('l');
    await expect(panel(page).getByRole('heading', { name: 'Berserk 14' })).toBeFocused();
    for (let i = 0; i < 12 && !(await slider(page, /Height/).evaluate((s) => s === document.activeElement)); i++) await page.keyboard.press('Tab');
    await expect(slider(page, /Height/)).toBeFocused();
    const was = Number(await slider(page, /Height/).inputValue());
    await page.keyboard.press('ArrowLeft');
    await expect(status(page)).toHaveText('Changed.');
    await expect(slider(page, /Height/)).toHaveValue(String(was - 1));
    await expect(slider(page, /Height/)).toBeFocused(); // bug B-023
    await page.keyboard.press('ArrowLeft');
    await expect(slider(page, /Height/)).toHaveValue(String(was - 2));
    await expect(slider(page, /Height/)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(panel(page)).toBeHidden();
    await expect(book(page, 'ber14')).toBeFocused();
  });

  test('K4: the colours are drawn on the spine, a pair that cannot be read is warned about and fixed', async ({ page }) => {
    await setUp(page);
    await open(page, 'ber3', 'Berserk 3');
    await panel(page).getByLabel('Book colour').fill('#e4dac6');
    await expect(book(page, 'ber3').locator('.book__body')).toHaveCSS('background-color', 'rgb(228, 218, 198)');
    await expect(panel(page).getByText('That text is hard to read on that colour.')).toBeVisible();
    await expect(inPanel(page, 'Fix the text')).toBeVisible();
    await checkPanel(page, 'with the warning');
    await inPanel(page, 'Fix the text').click();
    await expect(panel(page).getByText('That text is hard to read on that colour.')).toBeHidden();
    await expect(panel(page).getByLabel('Text colour')).toHaveValue('#16110d');
    await undo(page).click();
    await expect(panel(page).getByText('That text is hard to read on that colour.')).toBeVisible();
  });

  test('K5, K9: words typed and not yet saved go to their own book when another is pressed', async ({ page }) => {
    await setUp(page);
    await open(page, 'ber3', 'Berserk 3');
    await panel(page).getByRole('textbox', { name: 'Words on the spine' }).fill('Guts');
    await book(page, 'ber5').click(); // never left the field, no Enter
    await expect(panel(page).getByRole('heading', { name: 'Berserk 5' })).toBeVisible();
    await expect(book(page, 'ber3')).toHaveAccessibleName(/^Guts 3, /);
    await expect(book(page, 'ber5')).toHaveAccessibleName(/^Berserk 5, /);
    await expect(panel(page).getByRole('textbox', { name: 'Words on the spine' })).toHaveValue('Berserk');
    await expect(page.locator('dialog[open], [role="dialog"]')).toHaveCount(0); // no details opened over the panel
  });

  test('K2, K3: cover out, lying, a thicker book, and a gap offered where there is no room', async ({ page }) => {
    await setUp(page);
    await open(page, 'ber3', 'Berserk 3');
    await slider(page, /Thickness/).fill('64');
    await expect(status(page)).toHaveText('No room beside it to grow. Make a gap first.');
    await expect(slider(page, /Thickness/)).toHaveValue('28');
    await expect(inPanel(page, 'Make a gap after it')).toBeVisible();
    await toEmptyShelf(page);
    await slider(page, /Thickness/).fill('64');
    await expect(book(page, 'ber3')).toHaveCSS('width', '64px');
    await inPanel(page, 'Cover out').click();
    await expect(inPanel(page, 'Cover out')).toHaveAttribute('aria-pressed', 'true');
    await expect(slider(page, /Thickness/)).toHaveCount(0);
    await inPanel(page, 'Lay flat').click();
    await expect(inPanel(page, 'Lay flat')).toHaveAttribute('aria-pressed', 'true');
    await expect(slider(page, /Tilt/)).toHaveCount(0);
    await expect(book(page, 'ber3')).toHaveCSS('height', '64px');
    await checkPanel(page, 'lying flat');
  });

  test('K6, K9: Roman numerals on the whole series with one tick, kept over a reload and undone', async ({ page }) => {
    await setUp(page);
    await open(page, 'ber3', 'Berserk 3');
    await panel(page).getByRole('checkbox', { name: 'Roman numerals on all of Berserk' }).check();
    await expect(book(page, 'ber14')).toHaveAccessibleName(/^Berserk XIV, /);
    await expect(book(page, 'jjk3')).toHaveAccessibleName(/^Jujutsu Kaisen 3, /);
    await page.reload();
    await openLibrary(page);
    await expect(book(page, 'ber3')).toHaveAccessibleName(/^Berserk III, /);
    await book(page, 'ber3').focus();
    await page.keyboard.press('Control+z');
    await expect(book(page, 'ber3')).toHaveAccessibleName(/^Berserk 3, /);
  });

  test('B-025: on a 1280 by 720 laptop the page still fits the window with the new button in the bar', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await setUp(page);
    await book(page, 'ber3').focus();
    await thisBook(page).click();
    await expect(lookButton(page)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
  });

  test('K7: a photo of a spine lying down is cut upright to the spine’s shape, shown, and taken off', async ({ page }) => {
    await setUp(page);
    await open(page, 'ber3', 'Berserk 3');
    const png = await page.evaluate(() => {
      const c = Object.assign(document.createElement('canvas'), { width: 900, height: 160 });
      const pen = c.getContext('2d')!;
      pen.fillStyle = '#2a6';
      pen.fillRect(0, 0, 900, 160);
      pen.fillStyle = '#fff';
      pen.fillRect(0, 0, 150, 160);
      return c.toDataURL('image/png').split(',')[1]!;
    });
    const chooser = page.waitForEvent('filechooser');
    await inPanel(page, 'Use a photo of its real spine').click();
    await (await chooser).setFiles({ name: 'spine.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    await expect(status(page)).toHaveText('That is its real spine now.');
    await expect(book(page, 'ber3').locator('img')).toBeVisible();
    const kept = await book(page, 'ber3')
      .locator('img')
      .evaluate(async (img: HTMLImageElement) => {
        await img.decode();
        return { width: img.naturalWidth, height: img.naturalHeight };
      });
    expect(kept).toEqual({ width: 28 * 4, height: 146 * 4 });
    await inPanel(page, 'Take the spine photo off').click();
    await expect(book(page, 'ber3').locator('img')).toHaveCount(0);
    await (async () => {
      const again = page.waitForEvent('filechooser');
      await inPanel(page, 'Use a photo of its real spine').click();
      await (await again).setFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') });
    })();
    await expect(status(page)).toHaveText('That picture could not be read. Try a JPEG or PNG.');
  });
});

test.describe('on a narrow window', () => {
  test.skip(({ isMobile }) => isMobile, 'The phone never shows the Library (spec L1)');
  test.use({ viewport: { width: 820, height: 900 } });

  for (const width of [820, 1000, 1100])
    test(`K1: at ${width} pixels the button does not move the room, and nothing spills`, async ({ page }, info) => {
      await page.setViewportSize({ width, height: 800 });
      await setUp(page);
      const top = () => region(page).evaluate((r) => r.getBoundingClientRect().top + window.scrollY);
      const before = await top();
      await book(page, 'ber3').focus();
      expect(await top(), 'a book chosen').toBe(before);
      await thisBook(page).click();
      expect(await top(), 'its list').toBe(before);
      await lookButton(page).click();
      await expect(panel(page)).toBeVisible();
      await checkPanel(page, `at ${width}`);
      await panel(page).getByRole('heading').first().focus();
      await info.attach(`panel-${width}`, { body: await page.screenshot({ fullPage: true, path: info.outputPath('narrow.png') }), contentType: 'image/png' });
    });
});

test.describe('by touch', () => {
  test.skip(({ isMobile }) => isMobile, 'The phone never shows the Library (spec L1)');
  test.use({ viewport: { width: 1000, height: 800 }, hasTouch: true });

  test('K10: a finger taps a book, its button, a pose, the tick and Close', async ({ page }) => {
    await setUp(page);
    await book(page, 'ber14').tap();
    // The press on a book opens its details when no panel is open: shut them as the owner would.
    await page.keyboard.press('Escape');
    await thisBook(page).tap();
    await lookButton(page).tap();
    await inPanel(page, 'Turn it upside down').tap();
    await expect(inPanel(page, 'Turn it the right way up')).toBeVisible();
    await panel(page).getByRole('checkbox').tap();
    await expect(status(page)).toHaveText('Berserk has Roman numerals now.');
    await inPanel(page, 'Close').tap();
    await expect(panel(page)).toBeHidden();
  });
});
