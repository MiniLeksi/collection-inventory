// Slice 5 in a real browser, laptop and phone: series page with missing volumes (F7, F15) and filters (F4).
import { expect, test, type Page } from '@playwright/test';

test.skip(({ isMobile }) => isMobile, 'The phone only looks (decision 118): adding and editing are checked at laptop size; the phone is checked in p2a-phone.spec.ts');

/** Adds items through the form, using "Save and add next volume" for runs of manga. */
async function addAll(page: Page) {
  await page.getByRole('button', { name: 'Add item' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Jujutsu Kaisen');
  await page.getByLabel('Author', { exact: true }).fill('Gege Akutami');
  await page.getByLabel(/^Publisher/).fill('Viz');
  await page.getByLabel(/^Volume/).fill('1');
  for (let v = 1; v <= 3; v++) {
    await page.getByRole('button', { name: 'Save and add next volume' }).click();
    await expect(page.getByText(`Added “Jujutsu Kaisen, vol. ${v}”.`)).toBeVisible();
  }
  await page.getByLabel(/^Volume/).fill('5');
  await page.getByRole('button', { name: 'Add manga' }).click();
  await expect(page.getByText('Added “Jujutsu Kaisen, vol. 5”.')).toBeVisible();

  await page.getByLabel('Name', { exact: true }).fill('Chainsaw Man');
  await page.getByLabel('Author', { exact: true }).fill('Tatsuki Fujimoto');
  await page.getByLabel(/^Publisher/).fill('Kodansha');
  await page.getByRole('button', { name: 'Add manga' }).click();
  await expect(page.getByText('Added “Chainsaw Man”.')).toBeVisible();

  await page.getByRole('radio', { name: 'Figure' }).check();
  await page.getByLabel('Name', { exact: true }).fill('Satoru Gojo');
  await page.getByLabel(/^Series/).fill('Jujutsu Kaisen');
  await page.getByRole('button', { name: 'Add Figure' }).click();
  await expect(page.getByText('Added “Satoru Gojo”.')).toBeVisible();
  await page.getByRole('button', { name: 'Close form' }).click();
}

test('the series page groups a series, in volume order, and shows the missing volume', async ({ page }) => {
  await page.goto('./');
  await addAll(page);

  // Phone: the bottom bar; laptop: the Series entry under the tabs.
  const seriesButton = page.getByRole('button', { name: /^Series/ }).filter({ visible: true });
  await seriesButton.first().click();
  const row = page.getByRole('list', { name: 'All series' }).getByRole('button', { name: /Jujutsu Kaisen/ });
  await expect(row).toContainText('Missing: 4');
  await row.click();

  await expect(page.getByRole('heading', { name: 'Jujutsu Kaisen', level: 2 })).toBeVisible();
  await expect(page.getByText('4 manga · 1 figure')).toBeVisible();
  const volumes = page.getByRole('list', { name: 'Manga in Jujutsu Kaisen' }).getByRole('button');
  await expect(volumes).toHaveText([/vol\. 1/, /vol\. 2/, /vol\. 3/, /vol\. 5/]);
  await expect(page.getByRole('list', { name: 'Figures in Jujutsu Kaisen' }).getByRole('button')).toHaveText([/Satoru Gojo/]);
});

test('filters the manga by publisher and clears the filter', async ({ page }) => {
  await page.goto('./');
  await addAll(page);

  await page.getByRole('button', { name: 'Manga 5' }).click();
  await page.getByRole('button', { name: 'Filters' }).click();
  await page.getByLabel('Publisher').selectOption({ label: 'Kodansha (1)' });
  const cards = page.getByRole('list', { name: 'Your items' }).getByRole('listitem');
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('Chainsaw Man');

  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(cards).toHaveCount(5);
});
