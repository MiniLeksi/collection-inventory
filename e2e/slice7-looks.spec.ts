// Slice 7 in a real browser: a theme restyles the page at once and survives a reload (F9), and Ctrl + zooms the
// app instead of the browser (F8).
import { expect, test } from '@playwright/test';

test('Gothic theme applies at once and is remembered', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The phone has its own looks (templates, package P3b); the laptop themes are checked at laptop size');
  await page.goto('./');
  await page.getByRole('button', { name: 'Settings' }).first().click();
  await page.getByText('Gothic', { exact: true }).click();

  const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const headingFont = () => page.evaluate(() => getComputedStyle(document.querySelector('.page-title')!).fontFamily);
  await expect.poll(bg).toBe('rgb(15, 11, 13)');
  expect(await headingFont()).toContain('UnifrakturMaguntia');

  await page.reload();
  await expect.poll(bg).toBe('rgb(15, 11, 13)');
});

test('Ctrl + and Ctrl − zoom the app in steps', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones have no Ctrl key; the zoom buttons are in Settings');
  await page.goto('./');
  await expect(page.getByText('Your shelf is empty.')).toBeVisible();
  const zoom = () => page.evaluate(() => getComputedStyle(document.documentElement).zoom);
  await page.keyboard.press('Control+Equal');
  await page.keyboard.press('Control+Equal');
  await expect.poll(zoom).toBe('1.2');
  await page.keyboard.press('Control+Minus');
  await expect.poll(zoom).toBe('1.1');
  await expect(page.getByRole('button', { name: /^Zoom 110 %/ }).first()).toBeVisible();
});
