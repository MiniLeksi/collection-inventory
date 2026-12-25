// The Summoning (package P12, spec SU1 to SU7) in the built app at laptop size: empty when it opens, a name called
// brings everything of it, a thing tells where it stands and takes you there, and the name stays until cleared.
// The collection is the invented sample one.
import { expect, test, type Page } from '@playwright/test';
import { scanAxe } from './helpers/axe';
import { seedCollection } from './helpers/seedCollection';

test.skip(({ isMobile }) => isMobile, 'The phone never shows the rooms (spec L1)');

const rooms = (page: Page) => page.getByRole('navigation', { name: 'Rooms' });
const field = (page: Page) => page.getByRole('searchbox', { name: 'Call a name' });
const summoned = (page: Page) => page.locator('[data-summoned]');

async function open(page: Page) {
  await seedCollection(page);
  await page.evaluate(() => localStorage.setItem('shelf-rooms', 'on'));
  await page.reload();
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(page.getByRole('region', { name: 'The Library' })).toBeVisible();
  await rooms(page).getByRole('button', { name: 'The Summoning' }).click();
  await expect(field(page)).toBeFocused();
}

const scrolls = (page: Page) => page.evaluate(() => document.scrollingElement!.scrollHeight - document.scrollingElement!.clientHeight);

test('SU1, SU2, SU3, SU7: it opens empty; a name brings everything of it, the room fits and has no accessibility faults', async ({ page }, info) => {
  await open(page);
  await expect(summoned(page)).toHaveCount(0);
  expect((await scanAxe(page, '.hall')).violations.map((v) => v.id)).toEqual([]);
  await field(page).pressSequentially('jujutsu kaisen');
  await expect(summoned(page)).toHaveCount(14);
  await expect(page.locator('.hall__answer')).toHaveText(/^You have .* volumes, 1 figure and 1 Pop\. Missing: volumes? .+\.$/);
  await expect(page.getByRole('group', { name: 'Books' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Figures and Funko Pops' })).toBeInViewport({ ratio: 1 });
  expect((await scanAxe(page, '.hall')).violations.map((v) => v.id)).toEqual([]);
  // Everything stands beside the others, inside the hall: nothing covers anything.
  const boxes = await summoned(page).evaluateAll((all) => all.map((b) => b.getBoundingClientRect().toJSON() as DOMRect));
  const covered = boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1));
  expect(covered).toHaveLength(0);
  const hall = (await page.locator('.hall__stage').boundingBox())!;
  for (const b of boxes) expect(b.left >= hall.x && b.right <= hall.x + hall.width).toBe(true);
  expect(await scrolls(page)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: info.outputPath('summoning.png') });
});

test('SU5, SU6: Go to it opens the Crypt on the thing, the name stays until cleared, and the next visit is empty', async ({ page }, info) => {
  await open(page);
  await field(page).fill('gojo');
  await summoned(page).first().click();
  const card = page.getByRole('complementary');
  await expect(card.getByRole('status')).toHaveText(/^In the Crypt, on .+\.$/);
  await page.screenshot({ path: info.outputPath('summoning-card.png') });
  await card.getByRole('button', { name: 'Go to it' }).click();
  await expect(page.getByRole('region', { name: 'The Crypt' })).toBeVisible();
  await expect(page.locator('[data-book="gojo"]')).toBeFocused();
  await expect(page.locator('[data-book="gojo"]')).toHaveAttribute('data-called', 'true');
  await expect(page.getByText('Looking for “gojo”')).toBeVisible();
  expect(await scrolls(page)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: info.outputPath('crypt-looking.png') });
  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(page.locator('[data-called]')).toHaveCount(0);
  await rooms(page).getByRole('button', { name: 'The Summoning' }).click();
  await expect(field(page)).toHaveValue('');
  await expect(summoned(page)).toHaveCount(0);
});

test('SU5: a CD gone to from the Summoning faces me on the wheel with its case open', async ({ page }) => {
  await open(page);
  await field(page).fill('razorblade');
  await summoned(page).first().click();
  await page.getByRole('button', { name: 'Go to it' }).click();
  await expect(page.getByRole('group', { name: 'Razorblade Romance, opened' })).toBeVisible();
  await expect(page.getByText('Looking for “razorblade”')).toBeVisible();
  expect(await scrolls(page)).toBeLessThanOrEqual(0);
});
