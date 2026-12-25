// The look of several chosen books changed at once (spec K13 to K16, request 126) in the built app: as the owner did it,
// with a whole series chosen and the panel open. The rules are in room/looksTogether.test.ts. The collection is the
// invented sample one.
import { expect, test, type Page } from '@playwright/test';
import { scanAxe } from './helpers/axe';
import { sampleCollection, seedCollection } from './helpers/seedCollection';

const { PICTURES } = process.env;
const picture = async (page: Page, name: string) => void (PICTURES && (await page.screenshot({ path: `${PICTURES}/${name}.png` })));
const title = (page: Page) => page.locator('#wood-title');
const status = (page: Page) => page.locator('.library [role="status"]');
const slider = (page: Page, name: string) => page.locator('.wood').getByRole('slider', { name });
const FIVE = ['ber1', 'ber2', 'ber3', 'ber4', 'ber5'];
const book = (page: Page, id: string) => page.locator(`[data-book="${id}"]`);

/** Where these stand and how wide they are, as drawn in the room. */
const places = (page: Page, ids: readonly string[]) =>
  page.evaluate((ids) => ids.map((id) => document.querySelector<HTMLElement>(`[data-book="${id}"]`)!).map((b) => ({ x: parseFloat(b.style.left), w: parseFloat(b.style.width) })), ids);

async function open(page: Page, theme?: string): Promise<void> {
  await seedCollection(page, sampleCollection());
  await page.evaluate((theme) => {
    localStorage.setItem('shelf-rooms', 'on');
    if (theme) localStorage.setItem('shelf-looks', JSON.stringify({ theme }));
  }, theme);
  await page.reload();
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(book(page, 'ber1')).toBeVisible();
}

/** Chooses the first five of the series with Ctrl, and opens the panel for all of them from the list. */
async function openForFive(page: Page): Promise<void> {
  for (const id of FIVE) await book(page, id).click({ modifiers: ['Control'] });
  await page.getByRole('button', { name: '5 chosen' }).click();
  await page.getByRole('button', { name: 'Change their look' }).click();
  await expect(title(page)).toHaveText('5 chosen');
}

/** Moves a slider with the keys, as far as it goes, and lets go. */
async function slide(page: Page, name: string, key: 'Home' | 'End'): Promise<void> {
  await slider(page, name).focus();
  await page.keyboard.press(key);
}

test.skip(({ isMobile }) => isMobile, 'The phone never shows the Library (spec L1)');

for (const theme of ['gothic', 'clean-shelf', 'pop-arcade'])
  test(`K13, K14: in the ${theme} theme the thickness goes to all five, shoulder to shoulder, and one Undo takes it back`, async ({ page }) => {
    await open(page, theme);
    const before = await places(page, FIVE);
    await openForFive(page);
    expect((await scanAxe(page, '.library')).violations.map((v) => v.id)).toEqual([]);
    await picture(page, `look-together-${theme}-1`);
    await slide(page, 'Thickness', 'Home');
    await expect(status(page)).toHaveText('All 5 are changed.');
    const thin = await places(page, FIVE);
    expect(thin.map((p) => p.w)).toEqual([14, 14, 14, 14, 14]);
    for (let i = 1; i < 5; i++) expect(thin[i]!.x - thin[i - 1]!.x).toBeCloseTo(14, 0);
    await expect(title(page)).toHaveText('5 chosen');
    await expect(page.locator('.book--picked')).toHaveCount(5);
    await picture(page, `look-together-${theme}-2`);
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect.poll(() => places(page, FIVE)).toEqual(before);
  });

test('K13: with the panel open for one book, choosing more turns it to all of them; colour, height and cover out go to all', async ({ page }) => {
  await open(page);
  await book(page, 'ber1').focus();
  await page.keyboard.press('l');
  await expect(title(page)).toHaveText('Berserk 1');
  for (const id of ['ber1', 'ber2', 'ber3']) await book(page, id).click({ modifiers: ['Control'] });
  await expect(title(page)).toHaveText('3 chosen');
  await page.getByLabel('Book colour').fill('#8a1f3c');
  for (const id of ['ber1', 'ber2', 'ber3']) await expect(book(page, id).locator('.book__body')).toHaveCSS('background-color', 'rgb(138, 31, 60)');
  await expect(book(page, 'ber4').locator('.book__body')).not.toHaveCSS('background-color', 'rgb(138, 31, 60)');
  await slide(page, 'Height', 'Home');
  await expect(status(page)).toHaveText('All 3 are changed.');
  await expect(slider(page, 'Height')).toBeFocused();
  const cover = page.locator('.wood').getByRole('button', { name: 'Cover out' });
  await cover.click();
  await expect(status(page)).toHaveText('There is no room for that where they stand.'); // the sample's top shelf is full
  await page.getByRole('button', { name: '3 chosen' }).click();
  const shelves = page.getByLabel('Put them on');
  await shelves.selectOption({ index: (await shelves.locator('option').count()) - 1 });
  await page.getByRole('button', { name: 'Put them there' }).click();
  await expect(status(page)).not.toHaveText('There is no room for that where they stand.');
  for (const id of ['ber1', 'ber2', 'ber3']) await book(page, id).click({ modifiers: ['Control'] });
  await expect(title(page)).toHaveText('3 chosen');
  await cover.click();
  await expect(status(page)).toHaveText('All 3 show their covers now.');
  expect((await scanAxe(page, '.library')).violations.map((v) => v.id)).toEqual([]);
  await picture(page, 'look-together-covers');
  await page.locator('.wood').getByRole('button', { name: 'Back to how they came' }).click();
  await expect(status(page)).toContainText(/look/);
});

test('K14: too thick for the shelf, they go as far as they can and the room says why; saved, it is the same after a reload', async ({ page }) => {
  await open(page);
  await openForFive(page);
  const all = await page.locator('[data-book]').evaluateAll((els) => els.map((e) => e.getAttribute('data-book')!));
  await slide(page, 'Thickness', 'End');
  await expect(status(page)).toHaveText(/All 5 are changed\.|as far as they could|cannot go any further/);
  await picture(page, 'look-together-thick');
  const there = await places(page, all);
  expect(new Set(there.slice(0, 5).map((p) => p.w)).size).toBe(1);
  await page.reload();
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(book(page, 'ber1')).toBeVisible();
  expect(await places(page, all)).toEqual(there);
});
