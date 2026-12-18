// Package P2a (spec P1 to P5 and P9, decisions 93, 110 and 118) in a real browser, at phone size: the four pages,
// Show, Group, one item with nothing to change, and what Search looks in. The items are written straight into the
// database, because the phone cannot add anything.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { seedCollection } from './helpers/seedCollection';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedCollection(page);
});

const pages = (page: Page) => page.getByRole('navigation', { name: 'Pages' });
const goTo = (page: Page, name: string) => pages(page).getByRole('button', { name }).click();

test('P1: it opens on Search with the field ready, and "jujutsu" answers while typing', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Do I have this?', level: 1 })).toBeVisible();
  const field = page.getByRole('searchbox', { name: /Search everything/ });
  await expect(field).toBeFocused();
  await page.keyboard.type('jujutsu');
  await expect(page.getByText('You have 10 of 12')).toBeVisible();
  await expect(page.getByText('Missing: 7 (on wishlist).')).toBeVisible(); // 12 is past my last volume, so it is not a gap
  await expect(page.getByRole('list', { name: 'Volumes of Jujutsu Kaisen' }).getByRole('listitem')).toHaveCount(12);
  await expect(page.getByRole('button', { name: /^Nue/ })).toBeVisible(); // the figure of it
  await expect(page.getByRole('button', { name: /^Satoru Gojo/ })).toBeVisible(); // the Funko Pop that knows it as "JJK"
  await expect(page.getByRole('region', { name: 'Books and manga' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Figures and Pops' })).toBeVisible();
});

test('P9: with CDs off, "him" never says "not in your list"; switching CDs on finds them, and it is kept', async ({ page }) => {
  await page.keyboard.type('him');
  await expect(page.getByText('Not in Manga, Figures and Funko Pops')).toBeVisible();
  await expect(page.getByText('But there is something like it in CDs.')).toBeVisible();
  await expect(page.getByText('Not in your list')).toBeHidden();
  await page.getByRole('button', { name: 'Search CDs too' }).click();
  await expect(page.getByRole('region', { name: 'CDs' }).getByRole('button')).toHaveCount(3); // the heading and HIM's two CDs
  await page.reload();
  await expect(page.getByRole('button', { name: 'CDs', exact: true }).filter({ hasText: 'CDs' }).first()).toBeVisible();
  await expect(page.getByRole('group', { name: /Looking in/ }).getByRole('button', { name: 'CDs' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.type('zzzqqq');
  await expect(page.getByText('Not in your list')).toBeVisible();
});

test('the last category cannot be switched off, so Search always looks somewhere', async ({ page }) => {
  const looks = page.getByRole('group', { name: /Looking in/ });
  for (const name of ['Figures', 'Funko Pops', 'Manga']) await looks.getByRole('button', { name }).click();
  await expect(looks.getByRole('button', { name: 'Manga' })).toHaveAttribute('aria-pressed', 'true');
});

test('P2: Books shows books and manga with Have or Missing; Missing lists only what is lacking; volumes stay in order', async ({ page }) => {
  await goTo(page, 'Books');
  await expect(page.getByRole('heading', { name: 'Books and manga', level: 1 })).toBeVisible();
  await expect(page.getByText('28 · you have 24 · 4 missing')).toBeVisible();
  const berserk = page.getByRole('region', { name: 'Berserk' });
  await expect(berserk.getByText('13 of 14')).toBeVisible();
  await expect(berserk.getByText('Missing: 7 (on wishlist)')).toBeVisible();
  const titles = await berserk.locator('.ph-row__title').allTextContents();
  expect(titles.slice(0, 8)).toEqual(Array.from({ length: 8 }, (_, n) => `Berserk, vol. ${n + 1}`));
  await expect(page.getByRole('region', { name: 'Other books' })).toBeVisible();

  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Missing' }).click();
  await expect(page.locator('.ph-row')).toHaveCount(4);
  await expect(page.locator('.ph-row .ph-mark--have')).toHaveCount(0);
  await expect(page.getByText('up to 7 €').first()).toBeVisible();
  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Have' }).click();
  await expect(page.locator('.ph-row .ph-mark--miss')).toHaveCount(0);
});

test('P2: a series folds away and back, and the choices are kept after a reload', async ({ page }) => {
  await goTo(page, 'Books');
  const heading = page.locator('.ph-group', { hasText: 'Berserk' });
  await heading.click();
  await expect(page.getByRole('region', { name: 'Berserk' }).locator('.ph-row')).toHaveCount(0);
  await heading.click();
  await expect(page.getByRole('region', { name: 'Berserk' }).locator('.ph-row')).toHaveCount(14);
  await page.getByRole('button', { name: /^Group: Series/ }).click();
  await page.getByRole('group', { name: 'Group by' }).getByRole('button', { name: 'Author' }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('region', { name: 'Bram Stoker' })).toBeVisible();
  await page.reload();
  await goTo(page, 'Books');
  await expect(page.getByRole('region', { name: 'Bram Stoker' })).toBeVisible();
});

test('P3: CDs grouped by artist, with how many of each I have', async ({ page }) => {
  await goTo(page, 'CDs');
  await expect(page.getByRole('region', { name: 'HIM' }).getByText('2 of 2')).toBeVisible();
  const kate = page.getByRole('region', { name: 'Kate Bush' });
  await expect(kate.getByText('0 of 1')).toBeVisible();
  await expect(kate.getByText('up to 15 €')).toBeVisible();
});

test('P4: Figures and Funko Pops grouped by series, a Pop joining its manga through the other spelling', async ({ page }) => {
  await goTo(page, 'Figures');
  const jjk = page.getByRole('region', { name: 'Jujutsu Kaisen' });
  await expect(jjk.locator('.ph-row')).toHaveCount(2);
  await expect(jjk.getByText('JJK · Pop 1110')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Chainsaw Man' })).toBeVisible();
});

test('P5: one item shows its picture, every detail and the answer, and has nothing that changes anything', async ({ page }) => {
  await goTo(page, 'CDs');
  await page.getByRole('button', { name: /^Hounds of Love/ }).click();
  const item = page.getByRole('dialog', { name: 'Hounds of Love' });
  await expect(item.getByText('You don’t have it. Pay up to 15 €')).toBeVisible();
  await expect(item.getByText('Kate Bush').first()).toBeVisible();
  await expect(item.locator('dd', { hasText: '1985' })).toBeVisible();
  expect(await item.getByRole('button').allTextContents()).toEqual(['← Back', 'All by Kate Bush']); // only ways to look: no edit, no "I bought it", no delete
  await expect(item.getByRole('textbox')).toHaveCount(0);
  await item.getByRole('button', { name: '← Back' }).click();
  await expect(item).toBeHidden();
  await expect(page.getByRole('button', { name: /^Hounds of Love/ })).toBeFocused(); // back where I was
});

test('the phone has no Add button and no way to change the collection', async ({ page }) => {
  for (const name of ['Books', 'CDs', 'Figures', 'Search']) {
    await goTo(page, name);
    await expect(page.getByRole('button', { name: /^(add|edit|delete|i bought)/i })).toHaveCount(0);
  }
});

test('Settings is reachable on the phone: Dropbox can be connected there', async ({ page }) => {
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { name: /Dropbox/ }).first()).toBeVisible();
  await page.getByRole('button', { name: '← Back' }).click();
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeHidden();
});

test('text at 160 % and tiny pictures: nothing runs off the screen, and long names wrap', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('shelf-phone-look', JSON.stringify({ template: 'crypt', zoom: 160, pictures: 'big' })));
  await page.reload();
  await goTo(page, 'Books');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await expect(page.getByRole('button', { name: /^Berserk, vol\. 1\b/ })).toBeVisible();
  const wide = await page.evaluate(() => [...document.querySelectorAll('.ph-row, .ph-group')].filter((el) => el.scrollWidth > el.clientWidth + 1).length);
  expect(wide).toBe(0);
});

test('with 1,000 things, typing in Search answers within 150 ms (F6) and a page opens quickly', async ({ page }) => {
  const words = ['Chainsaw', 'Berserk', 'Monster', 'Vagabond', 'Frieren', 'Dandadan', 'Blame', 'Pluto', 'Akira', 'Hellsing'];
  const many = Array.from({ length: 1000 }, (_, i) => ({
    id: `perf-${i}`,
    type: 'Manga' as const,
    names: [`${words[i % 10]} ${Math.floor(i / 10)}`],
    creator: `Author ${i % 25}`,
    volume: (i % 30) + 1,
    status: i % 5 ? ('Owned' as const) : ('Wishlist' as const),
  }));
  await seedCollection(page, many);
  const field = page.getByRole('searchbox', { name: /Search everything/ });
  await field.click();
  const ms = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const input = document.querySelector<HTMLInputElement>('input[type="search"]')!;
        const start = performance.now();
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
        setter.call(input, 'ber');
        input.dispatchEvent(new Event('input', { bubbles: true }));
        const check = () => (document.querySelector('.ph-big') ? resolve(performance.now() - start) : requestAnimationFrame(check));
        check();
      }),
  );
  expect(ms).toBeLessThan(150);
  const opened = Date.now();
  await page.getByRole('navigation', { name: 'Pages' }).getByRole('button', { name: 'Books' }).click();
  await expect(page.getByText('1028 · you have 824 · 204 missing')).toBeVisible(); // the 1,000 and the 28 books of the shared sample
  expect(Date.now() - opened).toBeLessThan(1500);
});

test('no accessibility problems axe can find, on every page, an item, the sheet and Settings', async ({ page }) => {
  const problems = async (screen: string) =>
    (await new AxeBuilder({ page }).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${screen}: [${v.impact}] ${v.id}: ${n.target.join(' ')}`));
  const found: string[] = [];
  await page.keyboard.type('jujutsu');
  found.push(...(await problems('search')));
  for (const name of ['Books', 'CDs', 'Figures']) {
    await goTo(page, name);
    found.push(...(await problems(name)));
  }
  await page.locator('.ph-row').first().click();
  found.push(...(await problems('item')));
  await page.getByRole('button', { name: '← Back' }).click();
  await page.getByRole('button', { name: /^(Group|Sort):/ }).click();
  found.push(...(await problems('sheet')));
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  found.push(...(await problems('settings')));
  expect(found).toEqual([]);
});

test('widening the window switches to the laptop app, narrowing brings the phone back', async ({ page }) => {
  await expect(page.locator('.phone')).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator('.phone')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add item' })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.phone')).toBeVisible();
});
