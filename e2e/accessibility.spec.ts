// Accessibility check with axe (spec G6, principles section 7), on the main screens at laptop and phone size.
// This is also the working example of @axe-core/playwright for later packages: call `problemsOn(page, screen)`
// after opening a screen, and expect the list to be empty.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** Every problem axe finds on the screen as it is now, described so a failure says which rule and which element. */
async function problemsOn(page: Page, screen: string): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations.flatMap((violation) =>
    violation.nodes.map((node) => `${screen}: [${violation.impact}] ${violation.id}: ${node.target.join(' ')}`),
  );
}

test('the main screens have no accessibility problems axe can find', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The laptop app is checked here; the phone pages are checked in p2a-phone.spec.ts');
  await page.goto('./');
  const found: string[] = [...(await problemsOn(page, 'empty'))];

  await page.getByRole('button', { name: 'Add your first item' }).click();
  found.push(...(await problemsOn(page, 'add form')));
  await page.getByLabel('Name', { exact: true }).fill('Jujutsu Kaisen');
  await page.getByLabel('Author', { exact: true }).fill('Gege Akutami');
  await page.getByLabel(/^Volume/).fill('3');
  await page.getByRole('button', { name: 'Add manga' }).click();
  await page.getByRole('button', { name: 'Close form' }).click();

  found.push(...(await problemsOn(page, 'list')));
  await page.getByRole('list', { name: 'Your items' }).getByRole('button').first().click();
  found.push(...(await problemsOn(page, 'details')));
  await page.getByRole('button', { name: 'Close details' }).click();

  // The phone has a bottom bar and the laptop has a sidebar; the visible button is the one to press.
  await page.getByRole('button', { name: /^Series/ }).filter({ visible: true }).first().click();
  found.push(...(await problemsOn(page, 'series list')));
  await page.getByRole('button', { name: 'Settings' }).filter({ visible: true }).first().click();
  found.push(...(await problemsOn(page, 'settings')));

  expect(found).toEqual([]);
});

// Proves axe is really looking: a button with no name and a picture with no description must be reported.
// Without this, a broken setup would give a green "no problems" forever.
test('axe reports a problem that is planted on purpose', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', '<button id="planted"></button><img id="planted-picture" src="data:,">');
  });
  const found = await problemsOn(page, 'planted');
  expect(found.some((problem) => problem.includes('button-name'))).toBe(true);
  expect(found.some((problem) => problem.includes('image-alt'))).toBe(true);
});
