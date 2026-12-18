// Package P2b (spec P8 and P10, decision 119) in a real browser, at phone size: each page's own search, Filter,
// and "All of ..." from an item.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { seedCollection } from './helpers/seedCollection';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedCollection(page);
});

const goTo = (page: Page, name: string) => page.getByRole('navigation', { name: 'Pages' }).getByRole('button', { name }).click();
const rows = (page: Page) => page.locator('.ph-row__title');
const filterSheet = (page: Page) => page.getByRole('dialog', { name: /^Filter/ });

test('P8: each page’s search looks only through that page, and keeps its own words', async ({ page }) => {
  await goTo(page, 'CDs');
  await page.getByRole('searchbox', { name: 'Search CDs only' }).fill('him');
  await expect(rows(page)).toHaveText(['Join Me', 'Razorblade Romance']);
  await expect(page.getByText('2 found · you have 2')).toBeVisible();

  await goTo(page, 'Books');
  const books = page.getByRole('searchbox', { name: 'Search books and manga only' });
  await expect(books).toHaveValue('');
  await books.fill('jujutsu');
  await expect(rows(page)).toHaveCount(12);
  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Missing' }).click();
  await expect(rows(page)).toHaveText(['Jujutsu Kaisen, vol. 7', 'Jujutsu Kaisen, vol. 12']);

  await goTo(page, 'CDs');
  await expect(page.getByRole('searchbox', { name: 'Search CDs only' })).toHaveValue('him');
  await expect(page.getByText('None of them under “Missing”.')).toBeVisible();
});

test('P8: nothing found on a page points to Search; the words are not kept after closing', async ({ page }) => {
  await goTo(page, 'Figures');
  await page.getByRole('searchbox', { name: /Search figures/ }).fill('qqqqzz');
  await expect(page.getByText('Nothing found on this page')).toBeVisible();
  await expect(page.getByText('Check the spelling once, or look in Search: it covers every page.')).toBeVisible();
  await page.reload();
  await goTo(page, 'Figures');
  await expect(page.getByRole('searchbox', { name: /Search figures/ })).toHaveValue('');
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('qqqqzz');
});

test('P10: tapping HIM in Filter shows only HIM’s CDs with how many I have; the chip removes it', async ({ page }) => {
  await goTo(page, 'CDs');
  await page.getByRole('button', { name: 'Filter' }).click();
  await filterSheet(page).getByRole('button', { name: /^HIM/ }).click();
  await expect(filterSheet(page)).toBeHidden();
  await expect(rows(page)).toHaveText(['Join Me', 'Razorblade Romance']);
  await expect(page.getByText('2 · you have 2')).toBeVisible();
  await page.getByRole('button', { name: 'Only HIM remove the filter' }).click();
  await expect(rows(page)).toHaveCount(3);
});

test('P10: typing "juj" leaves only Jujutsu Kaisen to tap, and tapping it shows all its volumes', async ({ page }) => {
  await goTo(page, 'Books');
  await page.getByRole('button', { name: 'Filter' }).click();
  await filterSheet(page).getByRole('searchbox', { name: 'Type to narrow the choices' }).fill('juj');
  const choices = filterSheet(page).getByRole('region', { name: 'Manga series' }).getByRole('button');
  await expect(choices).toHaveCount(1);
  await expect(choices).toContainText('10 of 12');
  await choices.click();
  await expect(rows(page)).toHaveCount(12);
  await expect(page.getByRole('region', { name: 'Berserk' })).toHaveCount(0);
});

test('P10: from a manga, "All of Jujutsu Kaisen" shows the whole series, whatever Show was set to', async ({ page }) => {
  await goTo(page, 'Books');
  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Missing' }).click();
  await page.getByRole('button', { name: /^Jujutsu Kaisen, vol\. 7/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'All of Jujutsu Kaisen' }).click();
  await expect(rows(page)).toHaveCount(12);
  await expect(page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Only Jujutsu Kaisen remove the filter' })).toBeFocused();
});

test('P10: from an item on Search, "All from ..." goes to the Figures page', async ({ page }) => {
  await page.getByRole('searchbox', { name: /Search everything/ }).fill('satoru');
  await page.getByRole('button', { name: /^Satoru Gojo/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'All from Jujutsu Kaisen' }).click();
  await expect(page.getByRole('heading', { name: 'Figures and Pops', level: 1 })).toBeVisible();
  await expect(rows(page)).toHaveText(['Nue', 'Satoru Gojo']);
});

test('a single book has no "All of"', async ({ page }) => {
  await goTo(page, 'Books');
  await page.getByRole('button', { name: /^Dracula/ }).click();
  expect(await page.getByRole('dialog').getByRole('button').allTextContents()).toEqual(['← Back']);
});

test('Escape closes the Filter sheet and nothing is filtered', async ({ page }) => {
  await goTo(page, 'CDs');
  await page.getByRole('button', { name: 'Filter' }).click();
  await page.keyboard.press('Escape');
  await expect(filterSheet(page)).toBeHidden();
  await expect(rows(page)).toHaveCount(3);
});

test('on a short phone with text at 160 %, the list still has room and nothing runs off the screen', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('shelf-phone-look', JSON.stringify({ template: 'crypt', zoom: 160, pictures: 'big' })));
  await page.setViewportSize({ width: 375, height: 667 });
  await page.reload();
  await goTo(page, 'CDs');
  await page.getByRole('button', { name: 'Filter' }).click();
  await filterSheet(page).getByRole('button', { name: /^HIM/ }).click();
  await rows(page).first().scrollIntoViewIfNeeded();
  await expect(rows(page).first()).toBeInViewport();
  // No button word is cut in half: each page name and each Show choice stays on one line.
  const broken = await page.evaluate(() =>
    [...document.querySelectorAll('.ph-tab, .ph-seg__button')]
      .filter((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return range.getClientRects().length > 1;
      })
      .map((el) => el.textContent),
  );
  expect(broken).toEqual([]);
  const room = await page.evaluate(() => document.querySelector('.ph-scroll')!.clientHeight);
  expect(room).toBeGreaterThan(200);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test('every control on a filtered page and in the Filter sheet is at least 44 px, and axe finds nothing', async ({ page }) => {
  const check = async (screen: string) => {
    const small = await page.evaluate(
      (screen) =>
        [...document.querySelectorAll<HTMLElement>('.phone button, .phone input')]
          .filter((el) => !el.closest('[inert]'))
          .filter((el) => el.getBoundingClientRect().width > 0 && (el.getBoundingClientRect().height < 44 || el.getBoundingClientRect().width < 44))
          .map((el) => `${screen}: "${(el.textContent ?? '').trim().slice(0, 25)}" is smaller than 44 px`),
      screen,
    );
    const axe = (await new AxeBuilder({ page }).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${screen}: [${v.impact}] ${v.id}: ${n.target.join(' ')}`));
    return [...small, ...axe];
  };
  await goTo(page, 'CDs');
  await page.getByRole('button', { name: 'Filter' }).click();
  const found = await check('filter sheet');
  await filterSheet(page).getByRole('button', { name: /^HIM/ }).click();
  await page.getByRole('searchbox', { name: 'Search CDs only' }).fill('join');
  found.push(...(await check('filtered list')));
  await rows(page).first().click();
  found.push(...(await check('item with All by')));
  expect(found).toEqual([]);
});

test('the Filter sheet takes the focus, and gives it back: to Filter on close, to the chip after a choice', async ({ page }) => {
  await goTo(page, 'CDs');
  const filterButton = page.getByRole('button', { name: 'Filter', exact: true });
  await filterButton.click();
  await expect(filterSheet(page).getByRole('heading', { name: 'Filter CDs' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(filterButton).toBeFocused();
  await filterButton.click();
  await filterSheet(page).getByRole('button', { name: 'Close' }).click();
  await expect(filterButton).toBeFocused();
  await filterButton.click();
  await filterSheet(page).getByRole('button', { name: /^HIM/ }).click();
  await expect(page.getByRole('button', { name: 'Only HIM remove the filter' })).toBeFocused();
});

test('Group and Sort give the focus back to their button too', async ({ page }) => {
  await goTo(page, 'CDs');
  const arrange = page.getByRole('button', { name: /^Group:/ });
  await arrange.click();
  await page.getByRole('dialog', { name: 'Group and sort' }).getByRole('button', { name: 'Done' }).click();
  await expect(arrange).toBeFocused();
});

test('with sixty artists, Close is on the screen without scrolling the sheet', async ({ page }) => {
  const cds = Array.from({ length: 60 }, (_, n) => ({ id: `cd${n}`, type: 'CD' as const, names: [`Album ${n}`], creator: `Artist ${n}`, status: 'Owned' as const }));
  await seedCollection(page, cds);
  await goTo(page, 'CDs');
  await page.getByRole('button', { name: 'Filter', exact: true }).click();
  await expect(filterSheet(page).getByRole('button', { name: 'Close' })).toBeInViewport();
  // Nothing to tap shows through under it.
  const under = await page.evaluate(() => {
    const close = [...document.querySelectorAll('.ph-sheet button')].at(-1)!.getBoundingClientRect();
    const found: string[] = [];
    for (let y = close.bottom + 2; y < window.innerHeight; y += 4) {
      const choice = document.elementFromPoint(close.x + close.width / 2, y)?.closest('.ph-choice');
      if (choice) found.push(choice.textContent!);
    }
    return found;
  });
  expect(under).toEqual([]);
});

test('with 1,000 things, a page’s search answers within 150 ms and Filter opens within half a second', async ({ page }) => {
  const words = ['Chainsaw', 'Berserk', 'Monster', 'Vagabond', 'Frieren', 'Dandadan', 'Blame', 'Pluto', 'Akira', 'Hellsing'];
  const many = Array.from({ length: 1000 }, (_, i) => ({
    id: `perf-${i}`,
    type: 'Manga' as const,
    names: [`${words[i % 10]} ${Math.floor(i / 10)}`], // the worst case for Filter: a thousand series
    creator: `Author ${i % 25}`,
    volume: (i % 30) + 1,
    status: i % 5 ? ('Owned' as const) : ('Wishlist' as const),
  }));
  await seedCollection(page, many);
  await goTo(page, 'Books');
  const ms = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const input = document.querySelector<HTMLInputElement>('input[type="search"]')!;
        const start = performance.now();
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
        setter.call(input, 'ber');
        input.dispatchEvent(new Event('input', { bubbles: true }));
        const check = () => (document.querySelector('.ph-line')!.textContent!.includes('found') ? resolve(performance.now() - start) : requestAnimationFrame(check));
        check();
      }),
  );
  const filterMs = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const button = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Filter')!;
        const start = performance.now();
        button.click();
        const check = () => (document.querySelector('.ph-choice') ? requestAnimationFrame(() => resolve(performance.now() - start)) : requestAnimationFrame(check));
        check();
      }),
  );
  console.log(`page search ${Math.round(ms)} ms, Filter opens ${Math.round(filterMs)} ms`);
  expect(ms).toBeLessThan(150);
  expect(filterMs).toBeLessThan(500);
});
