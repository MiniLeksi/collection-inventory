// B-003 and the spec's rule (section 3): on the phone every button and field is at least 44 × 44 px, on every page
// and sheet of the phone (decision 118: the phone only looks, so there is no form to check).
import { expect, test, type Page } from '@playwright/test';
import { seedCollection } from './helpers/seedCollection';

/** Visible controls smaller than 44 px, described so a failure says which one. */
const tooSmall = (page: Page, screen: string) =>
  page.evaluate(
    (screen) =>
      [...document.querySelectorAll<HTMLElement>('.phone button, .phone input')]
        .filter((el) => !el.closest('[inert]'))
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && (r.height < 44 || r.width < 44);
        })
        .map((el) => `${screen}: "${(el.textContent ?? '').trim().slice(0, 25)}" ${Math.round(el.getBoundingClientRect().width)}×${Math.round(el.getBoundingClientRect().height)}`),
    screen,
  );

test('every button and field on the phone is at least 44 px, on every page and sheet', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedCollection(page);
  const pages = page.getByRole('navigation', { name: 'Pages' });
  const found: string[] = [];
  await page.keyboard.type('jujutsu');
  found.push(...(await tooSmall(page, 'search')));
  for (const name of ['Books', 'CDs', 'Figures']) {
    await pages.getByRole('button', { name }).click();
    found.push(...(await tooSmall(page, name)));
  }
  await page.locator('.ph-row').first().click();
  found.push(...(await tooSmall(page, 'item')));
  await page.getByRole('button', { name: '← Back' }).click();
  await page.getByRole('button', { name: /^(Group|Sort):/ }).click();
  found.push(...(await tooSmall(page, 'sheet')));
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  found.push(...(await tooSmall(page, 'settings')));
  expect(found).toEqual([]);
});
