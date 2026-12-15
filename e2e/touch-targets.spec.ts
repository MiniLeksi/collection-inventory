// B-003 and the spec's rule (section 3): on the phone every button and field is at least 44 × 44 px,
// on every main screen.
import { expect, test, type Page } from '@playwright/test';

/** Visible controls smaller than 44 px, described so a failure says which one. */
const tooSmall = (page: Page, screen: string) =>
  page.evaluate((screen) => {
    return [...document.querySelectorAll<HTMLElement>('button, a[href], input:not([type=hidden]), select, textarea, label.button')]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || getComputedStyle(el).visibility === 'hidden' || el.classList.contains('visually-hidden')) return false;
        if (el.matches('input[type=radio], input[type=checkbox]') && el.closest('label')) return false; // the whole label is the target
        return r.height < 44 || r.width < 44;
      })
      .map((el) => `${screen}: "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)}" ${Math.round(el.getBoundingClientRect().width)}×${Math.round(el.getBoundingClientRect().height)}`);
  }, screen);

test('every button and field on the phone is at least 44 px', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'The 44 px rule is about fingers');
  await page.goto('./');
  const found: string[] = [...(await tooSmall(page, 'empty'))];

  await page.getByRole('button', { name: 'Add your first item' }).click();
  found.push(...(await tooSmall(page, 'add form')));
  await page.getByLabel('Name', { exact: true }).fill('Jujutsu Kaisen');
  await page.getByLabel('Author', { exact: true }).fill('Gege Akutami');
  await page.getByLabel(/^Volume/).fill('3');
  await page.getByRole('button', { name: 'Add manga' }).click();
  await page.getByRole('button', { name: 'Close form' }).click();

  await page.getByRole('button', { name: 'Filters' }).click();
  found.push(...(await tooSmall(page, 'list with filters')));
  await page.getByRole('list', { name: 'Your items' }).getByRole('button').first().click();
  found.push(...(await tooSmall(page, 'details')));
  await page.getByRole('button', { name: 'Close details' }).click();

  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Series' }).click();
  found.push(...(await tooSmall(page, 'series list')));
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Settings' }).click();
  found.push(...(await tooSmall(page, 'settings')));

  expect(found).toEqual([]);
});
