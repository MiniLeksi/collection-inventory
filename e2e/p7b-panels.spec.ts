// The Carpentry panel as the approved prototype draws it (package P7b, spec W13 and W14) in the built app: the
// pictures on the buttons, every control 44 pixels with a focus that can be seen, nothing spilling sideways even with
// the longest names, the room's own dark look in every theme, keyboard and touch, and the room staying where it is
// when something is chosen, also on a narrow window. Invented collection; the repo is public.
import { expect, test, type Page } from '@playwright/test';
import { scanAxe } from './helpers/axe';
import { sampleCollection, seedCollection, type SeedItem } from './helpers/seedCollection';

/** The app's themes (src/looks/themes.ts). */
const THEMES = ['clean-shelf', 'gothic', 'pop-arcade', 'sakura', 'vinyl', 'midnight', 'nightshade'];
const LONG: SeedItem = { id: 'long', type: 'Book', names: ['Zyzzyva and the Extraordinarily Long Title'], status: 'Owned' };
/** --room-focus and --room-panel, as the browser reports them. */
const FOCUS = 'rgb(240, 217, 160)';
const PANEL = 'rgb(23, 19, 22)';

const region = (page: Page) => page.getByRole('region', { name: 'The Library' });
const books = (page: Page) => region(page).locator('[data-book]');
const status = (page: Page) => page.locator('.library [role="status"]');
const panel = (page: Page) => page.locator('.wood');
const inPanel = (page: Page, name: string | RegExp) => panel(page).getByRole('button', { name, exact: typeof name === 'string' });
const plate = (page: Page, name: string) => page.getByRole('button', { name: `${name}, bookcase. Change it` });
const carpentry = (page: Page) => page.getByRole('button', { name: 'Carpentry' });
// The panel and the buttons above the room, what this package draws. Not the books: the very long title here is cut
// short on its spine, which axe reports as a name that differs from the written words (docs/project/whats-missing.md).
const violations = (page: Page) => scanAxe(page, '.wood, .arrange').then((r) => r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`));

async function openLibrary(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(books(page)).toHaveCount(25);
}

async function setUp(page: Page, looks: Record<string, unknown> = {}): Promise<void> {
  await seedCollection(page, [...sampleCollection(), LONG]);
  await page.evaluate((looks) => {
    localStorage.setItem('shelf-rooms', 'on');
    localStorage.setItem('shelf-looks', JSON.stringify(looks));
  }, looks);
  await page.reload();
  await openLibrary(page);
}

/** Opens every kind of panel in turn (the wall, a wall shelf, a plinth, a bookcase, a row, a divider) and checks it. */
async function inEveryPanel(page: Page, check: (which: string) => Promise<void>): Promise<void> {
  const titled = (title: string) => expect(panel(page).getByRole('heading', { name: title, exact: true })).toBeVisible();
  const wallAgain = async () => {
    await inPanel(page, 'Close').click();
    await carpentry(page).click();
  };
  await carpentry(page).click();
  await inPanel(page, 'Add a wall shelf').click();
  await titled('Wall shelf');
  await check('a wall shelf');
  await wallAgain();
  await inPanel(page, 'Add a plinth').click();
  await titled('Plinth');
  await check('a plinth');
  await wallAgain();
  await check('the whole wall'); // now with a wall shelf and a plinth in its list
  await plate(page, 'By the window').click();
  await titled('Bookcase');
  await check('a bookcase');
  await inPanel(page, /^Top shelf, /).click();
  await titled('Top shelf');
  await check('a row');
  await inPanel(page, 'Put a divider in this row').click();
  // Its own message: one from the change before may still be on screen (B-027).
  await expect(status(page)).toHaveText('The divider is in. Drag it to move it.');
  await inPanel(page, 'Bookcase').click();
  await inPanel(page, 'Divider 1, top shelf').click();
  await titled('Divider');
  await check('a divider');
}

/** Controls of the panel smaller than 44 pixels, and whether anything sticks out of it sideways. */
const tooSmall = (page: Page) =>
  panel(page)
    .locator('button, input, select')
    .evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height < 43.9 || e.getBoundingClientRect().width < 43.9).map((e) => e.getAttribute('aria-label') ?? e.textContent));
const spills = (page: Page) => panel(page).evaluate((p) => p.scrollWidth > p.clientWidth);

/** The controls whose keyboard focus does not show as the room's own outline. */
async function unseenFocus(page: Page): Promise<string[]> {
  await page.keyboard.press('Shift'); // the keyboard is in use, so a focus counts as a keyboard focus
  return panel(page)
    .locator('button, input, select')
    .evaluateAll(
      (els, colour) =>
        els
          .filter((e) => {
            (e as HTMLElement).focus();
            const s = getComputedStyle(e);
            return !(s.outlineStyle === 'solid' && parseFloat(s.outlineWidth) >= 2 && s.outlineColor === colour);
          })
          .map((e) => e.getAttribute('aria-label') ?? e.textContent ?? e.tagName),
      FOCUS,
    );
}

const pictureSizes = (page: Page, names: ReadonlyArray<string | RegExp>) =>
  Promise.all(names.map((n) => inPanel(page, n).locator('svg').boundingBox().then((b) => !!b && b.width >= 40 && b.height >= 40)));

test.describe('on the laptop', () => {
  test.skip(({ isMobile }) => isMobile, 'The phone never shows the Library (spec L1)');

  test('W13: bookcases, wall shelves, plinths and the four looks have their pictures on the buttons', async ({ page }) => {
    await setUp(page);
    await carpentry(page).click();
    await inPanel(page, 'Add a wall shelf').click();
    await expect(panel(page).getByRole('heading', { name: 'Wall shelf' })).toBeVisible(); // made, and chosen
    await inPanel(page, 'Close').click();
    await carpentry(page).click();
    expect(await pictureSizes(page, ['Add a bookcase', 'Add a wall shelf', 'Add a plinth', 'By the window', 'Late nights', 'By the door', 'Wall shelf 1'])).toEqual(Array(7).fill(true));
    await inPanel(page, 'By the door').click();
    expect(await pictureSizes(page, ['Wood', 'Glass', 'Stone', 'Coffin'])).toEqual(Array(4).fill(true));
  });

  test('W13: every panel: 44 pixel controls, a focus that shows, nothing sideways, no accessibility problem', async ({ page }) => {
    await setUp(page);
    await inEveryPanel(page, async (which) => {
      expect(await tooSmall(page), which).toEqual([]);
      expect(await spills(page), which).toBe(false);
      expect(await violations(page), which).toEqual([]);
      expect(await unseenFocus(page), which).toEqual([]);
      await panel(page).getByRole('heading').first().focus();
    });
  });

  test('W13: the rows as the prototype lists them, and pairs side by side', async ({ page }) => {
    await setUp(page);
    await plate(page, 'By the window').click();
    const at = async (name: string | RegExp) => (await inPanel(page, name).boundingBox())!;
    const [add, row, out, next] = [await at('Add a row at the top'), await at(/^Top shelf, /), await at('Take out the top shelf'), await at(/^Add a row here, under the top shelf/)];
    expect(add.width).toBeGreaterThan(row.width + out.width - 1); // a line of its own above its row
    expect(add.y + add.height).toBeLessThanOrEqual(row.y + 1);
    expect(out.x).toBeGreaterThanOrEqual(row.x + row.width - 1);
    expect(out.width).toBeLessThan(row.width / 1.5); // Take out is as wide as its words; the row has the rest
    expect(Math.abs(out.y - row.y)).toBeLessThan(2);
    expect(next.y).toBeGreaterThanOrEqual(row.y + row.height - 1);
    const [left, right] = [await at('Move left'), await at('Move right')];
    expect(Math.abs(left.y - right.y)).toBeLessThan(2);
    const [wood, glass, stone] = [await at('Wood'), await at('Glass'), await at('Stone')];
    expect(Math.abs(wood.y - glass.y)).toBeLessThan(2);
    expect(stone.y).toBeGreaterThan(wood.y + 40); // two looks by two
  });

  test('W13: by the keyboard alone, from the panel’s title to a picture and Enter', async ({ page }) => {
    await setUp(page);
    await carpentry(page).click();
    await inPanel(page, 'By the door').focus();
    await page.keyboard.press('Enter');
    await expect(panel(page).getByRole('heading', { name: 'Bookcase' })).toBeFocused();
    for (let i = 0; i < 6 && !(await inPanel(page, 'Glass').evaluate((b) => b === document.activeElement)); i++) await page.keyboard.press('Tab');
    await expect(inPanel(page, 'Glass')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(status(page)).toHaveText('It is glass now.');
    await expect(inPanel(page, 'Glass')).toHaveAttribute('aria-pressed', 'true');
  });

  test('W13: a divider that did not fit offers its wish as the strong red button', async ({ page }) => {
    await setUp(page);
    await plate(page, 'By the window').click();
    await panel(page).getByRole('slider', { name: /Width/ }).press('Home'); // as narrow as its books allow
    await expect(status(page)).not.toHaveText('');
    await inPanel(page, /^Top shelf, /).click();
    await inPanel(page, 'Put a divider in this row').click();
    const wish = inPanel(page, 'Slide the books aside for it');
    await expect(wish).toHaveCSS('background-color', 'rgb(110, 26, 31)'); // --room-wish
    expect((await wish.boundingBox())!.height).toBeGreaterThanOrEqual(51.9);
    expect(await violations(page)).toEqual([]);
  });

  test('W13: a name of 22 wide letters, in Cyrillic or with emoji, stays inside its tile', async ({ page }) => {
    await setUp(page);
    let name = 'By the door';
    for (const next of ['WWWWWWWWWWWWWWWWWWWWWW', 'Щщщщщщщщщщщщщщщщщщщщщщ', '🦇🦇🦇🦇🦇🦇🦇🦇🦇🦇🦇']) {
      await plate(page, name).click();
      await panel(page).getByRole('textbox', { name: 'Name' }).fill(next);
      await panel(page).getByRole('textbox', { name: 'Name' }).press('Enter');
      await expect(plate(page, next)).toBeVisible();
      await inPanel(page, 'Close').click();
      await carpentry(page).click();
      expect(await spills(page), next).toBe(false);
      const [tile, box] = [await inPanel(page, next).boundingBox(), await panel(page).boundingBox()];
      expect(tile!.x + tile!.width, next).toBeLessThanOrEqual(box!.x + box!.width);
      await inPanel(page, 'Close').click();
      name = next;
    }
  });

  for (const theme of THEMES)
    test(`W13: in the ${theme} theme the panel keeps the room’s look and reads`, async ({ page }) => {
      await setUp(page, { theme });
      await carpentry(page).click();
      await expect(panel(page)).toHaveCSS('background-color', PANEL);
      expect(await violations(page)).toEqual([]);
      await inPanel(page, 'By the window').click();
      expect(await violations(page)).toEqual([]);
    });
});

test.describe('on a narrow window', () => {
  test.skip(({ isMobile }) => isMobile, 'The phone never shows the Library (spec L1)');
  test.use({ viewport: { width: 820, height: 900 } });

  for (const width of [820, 1000, 1100])
    test(`W14: at ${width} pixels choosing a book, a long one or a bookcase does not move the room`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await setUp(page);
      const top = () => region(page).evaluate((r) => r.getBoundingClientRect().top + window.scrollY);
      const before = await top();
      await region(page).getByRole('button', { name: /^Berserk 1,/ }).focus();
      expect(await top(), 'a book').toBe(before);
      await page.getByRole('button', { name: 'This book', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Move left', exact: true })).toBeVisible();
      expect(await top(), 'its list').toBe(before);
      await page.keyboard.press('Escape');
      await region(page).getByRole('button', { name: /^Zyzzyva/ }).focus();
      expect(await top(), 'a long title').toBe(before);
      await plate(page, 'By the window').click();
      await expect(panel(page)).toBeVisible();
      expect(await top(), 'a bookcase').toBe(before);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });

  test('W13: under the room the panel is as wide as the room, 44 pixel controls and no accessibility problem', async ({ page }) => {
    await setUp(page);
    await carpentry(page).click();
    const [room, box] = [await region(page).boundingBox(), await panel(page).boundingBox()];
    expect(box!.y).toBeGreaterThanOrEqual(room!.y + room!.height - 1);
    expect(Math.abs(box!.width - room!.width)).toBeLessThan(2);
    await inPanel(page, 'Close').click();
    await inEveryPanel(page, async (which) => {
      expect(await tooSmall(page), which).toEqual([]);
      expect(await spills(page), which).toBe(false);
      expect(await violations(page), which).toEqual([]);
    });
  });
});

test.describe('by touch', () => {
  test.skip(({ isMobile }) => isMobile, 'The phone never shows the Library (spec L1)');
  test.use({ viewport: { width: 1000, height: 800 }, hasTouch: true });

  test('W13: a finger taps a plate, a look and a row’s button', async ({ page }) => {
    await setUp(page);
    await plate(page, 'By the door').tap();
    await inPanel(page, 'Stone').tap();
    await expect(status(page)).toHaveText('It is stone now.');
    await inPanel(page, 'Add a row at the top').tap();
    await expect(status(page)).toHaveText('A new empty row, at the top.');
  });
});
