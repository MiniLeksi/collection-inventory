// The whole check's accessibility sweep (package P14): axe on every page of the laptop app in every theme, since a
// theme changes every colour; and on the screens no other test scans: the duplicate warning, the undo message and
// the details of each kind of item. The rooms, the phone and the panels are scanned in their own tests.
import { expect, test, type Page } from '@playwright/test';
import { scanAxe } from './helpers/axe';
import { seedCollection } from './helpers/seedCollection';

const PAGES = ['All', 'Manga', 'CDs', 'Figures', 'Funko Pops', 'Books', 'Wishlist', 'Series', 'Settings'];
const THEMES = ['Clean Shelf', 'Gothic', 'Pop Arcade', 'Sakura', 'Vinyl', 'Midnight', 'Nightshade'];

async function problemsOn(page: Page, screen: string): Promise<string[]> {
  const { violations } = await scanAxe(page);
  return violations.flatMap((v) => v.nodes.map((n) => `${screen}: [${v.impact}] ${v.id}: ${n.target.join(' ')}`));
}

const nav = (page: Page, name: string) => page.getByRole('navigation', { name: 'Collection types' }).getByRole('button', { name: new RegExp(`^${name}( \\d+)?$`) });

test.describe('every page in every theme', () => {
  test.skip(({ isMobile }) => isMobile, 'The phone has its own templates, scanned in p2a, p2b and p3b');
  for (const theme of THEMES) {
    test(`${theme}: no page has a problem axe can find`, async ({ page }) => {
      test.setTimeout(120_000);
      await seedCollection(page);
      await nav(page, 'Settings').click();
      await page.getByText(theme, { exact: true }).click();
      const found: string[] = [];
      for (const name of PAGES) {
        await nav(page, name).click();
        await expect(nav(page, name)).toHaveAttribute('aria-pressed', 'true');
        found.push(...(await problemsOn(page, `${theme}, ${name}`)));
      }
      expect(found).toEqual([]);
    });
  }
});

test('the duplicate warning, the details of each kind of item and the undo message have no problem axe can find', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The phone only looks (decision 118)');
  await seedCollection(page);
  const found: string[] = [];
  await page.getByRole('button', { name: /Add item/ }).click();
  await page.getByLabel('Name', { exact: true }).fill('Berserk');
  await page.getByLabel(/^Volume/).fill('3');
  await expect(page.getByText(/already/i).first()).toBeVisible();
  found.push(...(await problemsOn(page, 'duplicate warning')));
  await page.getByRole('button', { name: 'Close form' }).click();

  for (const [kind, name] of [['CDs', 'Join Me'], ['Figures', 'Nue'], ['Funko Pops', 'Satoru Gojo'], ['Books', 'Dracula'], ['Wishlist', 'Pochita']] as const) {
    await nav(page, kind).click();
    await page.getByRole('list', { name: 'Your items' }).getByRole('button', { name: new RegExp(name) }).first().click();
    found.push(...(await problemsOn(page, `details of ${name}`)));
    if (kind === 'Books') {
      page.once('dialog', (asked) => void asked.accept()); // "Delete …?" is the browser's own question
      await page.getByRole('button', { name: 'Delete', exact: true }).click();
      await expect(page.getByRole('status').filter({ hasText: /Dracula/ })).toBeVisible();
      found.push(...(await problemsOn(page, 'undo message')));
    } else await page.getByRole('button', { name: 'Close details' }).click();
  }
  expect(found).toEqual([]);
});
