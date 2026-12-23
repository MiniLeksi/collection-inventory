// How quickly the unpacking box answers (package P9, spec U8): with 2,000 books, half of them waiting in the box, from
// the press to the drawn frame that shows it: opening the box, one place later, putting one on a shelf, deleting one
// and undoing that. The budget is a step's (decision 138). The numbers are written to the test's log.
import { expect, test, type Page } from '@playwright/test';
import { openWithManyBooks } from './helpers/manyBooks';
import { addStopwatch, inWords, judged } from './helpers/stopwatch';

test.skip(({ isMobile }) => isMobile, 'The phone never shows the Library (spec L1)');

const STEP_MS = 300;
const BOOKS = 2000;
const WAITING = 1000;
const TRIES = 5;

async function open(page: Page): Promise<void> {
  test.setTimeout(180_000);
  await openWithManyBooks(page, { n: BOOKS, saved: true, waiting: WAITING });
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(page.locator('[data-unpack]')).toHaveText(`Unpack ${WAITING}`);
  await expect(page.getByRole('region', { name: 'The Library' }).locator('[data-book]')).toHaveCount(BOOKS - WAITING);
  await addStopwatch(page);
}

async function openBox(page: Page): Promise<void> {
  await page.locator('[data-unpack]').click();
  await expect(page.locator('.boxlist [data-box]')).toHaveCount(WAITING);
  await addStopwatch(page);
}

function report(name: string, times: readonly number[]): void {
  const words = `first ${Math.round(times[0]!)} ms; all ${inWords(times)} ms`;
  test.info().annotations.push({ type: 'U8', description: `${name}: ${words}` });
  console.log(`U8 ${BOOKS} books, ${WAITING} waiting, ${name}: ${words}`);
  expect(judged(times)).toBeLessThan(STEP_MS);
}

test(`U8: with ${BOOKS} books, ${WAITING} waiting, the box opens quickly`, { tag: '@speed' }, async ({ page }) => {
  await open(page);
  const times = await page.evaluate(async (tries) => {
    const unpack = () => document.querySelector<HTMLButtonElement>('[data-unpack]')!;
    const out: number[] = [];
    for (let i = 0; i < tries; i++) {
      out.push(await window.stopwatch.time(() => unpack().click(), () => !!document.querySelector('.boxlist [data-box] .boxed__thing')));
      await window.stopwatch.time(() => unpack().click(), () => !document.querySelector('.boxpanel'));
    }
    return out;
  }, TRIES);
  report('opening the box', times);
});

test(`U8: with ${BOOKS} books, ${WAITING} waiting, → in the box shows quickly`, { tag: '@speed' }, async ({ page }) => {
  await open(page);
  await openBox(page);
  const times = await page.evaluate(async (tries) => {
    const at = (id: string) => [...document.querySelectorAll<HTMLElement>('.boxlist [data-box]')].findIndex((b) => b.dataset.box === id);
    const first = () => document.querySelector<HTMLElement>('.boxlist [data-box]')!;
    const id = first().dataset.box!;
    const out: number[] = [];
    for (let i = 0; i < tries; i++) {
      const thing = document.querySelector<HTMLElement>(`.boxlist [data-box="${id}"]`)!;
      thing.focus();
      const press = () => thing.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      out.push(await window.stopwatch.time(press, () => at(id) === i + 1));
    }
    return out;
  }, TRIES);
  report('one place later', times);
});

test(`U8: with ${BOOKS} books, ${WAITING} waiting, one put on a shelf shows quickly`, { tag: '@speed' }, async ({ page }) => {
  await open(page);
  await openBox(page);
  const times: number[] = [];
  for (let i = 0; i < TRIES; i++) {
    await page.locator('.boxlist [data-box]').first().click();
    const shelf = page.locator('.boxcard').getByRole('combobox', { name: 'Put it on' });
    // The last bookcase's bottom shelf is empty, with room for all the tries (the sill, chest and floor end the list).
    await shelf.selectOption({ index: (await shelf.locator('option').count()) - 4 });
    await addStopwatch(page);
    times.push(
      await page.evaluate(async () => {
        const books = () => document.querySelectorAll('.room [data-book]').length;
        const was = books();
        const press = () => [...document.querySelectorAll<HTMLButtonElement>('.boxcard button')].find((b) => b.textContent === 'Put it there')!.click();
        return window.stopwatch.time(press, () => books() === was + 1);
      }),
    );
  }
  report('one put on a shelf', times);
});

test(`U8: with ${BOOKS} books, ${WAITING} waiting, Delete and its undo show quickly`, { tag: '@speed' }, async ({ page }) => {
  await open(page);
  await openBox(page);
  const deleted: number[] = [];
  const undone: number[] = [];
  for (let i = 0; i < TRIES; i++) {
    await page.locator('.boxlist [data-box]').first().focus();
    await page.keyboard.press('Delete');
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await addStopwatch(page);
    deleted.push(
      await page.evaluate(async (left) => {
        const press = () => [...document.querySelectorAll<HTMLButtonElement>('.ask button')].find((b) => b.textContent === 'Delete')!.click();
        return window.stopwatch.time(press, () => document.querySelectorAll('.boxlist [data-box]').length === left);
      }, WAITING - 1),
    );
    await addStopwatch(page);
    undone.push(
      await page.evaluate(async (all) => {
        const press = () => [...document.querySelectorAll<HTMLButtonElement>('.library button')].find((b) => b.textContent === 'Undo')!.click();
        return window.stopwatch.time(press, () => document.querySelectorAll('.boxlist [data-box]').length === all);
      }, WAITING),
    );
  }
  report('a delete', deleted);
  report('the undo of a delete', undone);
});

test(`U9, U10: with ${BOOKS} books, ${WAITING} waiting, whole series show quickly, follow the mouse smoothly and land quickly`, { tag: '@speed' }, async ({ page }) => {
  await open(page);
  await openBox(page);
  const shown = await page.evaluate(async (tries) => {
    const press = (name: string) => [...document.querySelectorAll<HTMLButtonElement>('.boxpanel .wood__seg')].find((b) => b.textContent === name)!.click();
    const out: number[] = [];
    for (let i = 0; i < tries; i++) {
      out.push(await window.stopwatch.time(() => press('Whole series'), () => !!document.querySelector('[data-stack] .boxed__thing')));
      await window.stopwatch.time(() => press('One by one'), () => !!document.querySelector('.boxlist [data-box] .boxed__thing'));
    }
    press('Whole series');
    return out;
  }, TRIES);
  report('showing whole series', shown);

  // The end of the wall has the room left on the shelves.
  await page.getByRole('region', { name: 'The Library' }).evaluate((el) => (el.scrollLeft = el.scrollWidth));
  const r = (await page.locator('[data-stack]').first().boundingBox())!;
  const last = (await page.locator('.room [data-book]').last().boundingBox())!;
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await page.mouse.down();
  await page.mouse.move(last.x + 60, last.y + last.height / 2, { steps: 5 });
  await expect(page.locator('.drag__carried')).toHaveCount(1);
  await page.evaluate(() => {
    const w = window as unknown as { frames_: number[]; framesOn: boolean };
    [w.frames_, w.framesOn] = [[], true];
    const tick = (now: number) => {
      w.frames_.push(now);
      if (w.framesOn) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  // Not to the room's edge: there it would walk along the wall (M12), away from the shelf with room.
  await page.mouse.move(last.x + 180, last.y + 150, { steps: 60 });
  await page.mouse.move(last.x + 60, last.y + last.height / 2, { steps: 60 });
  const frames = await page.evaluate(() => {
    const w = window as unknown as { frames_: number[]; framesOn: boolean };
    w.framesOn = false;
    return w.frames_.slice(1).map((t, i) => t - w.frames_[i]!);
  });
  const fps = (1000 * frames.length) / frames.reduce((a, b) => a + b, 0);
  const slow = frames.filter((f) => f > 50).length;
  console.log(`U10 ${BOOKS} books, ${WAITING} waiting, carrying a series: ${fps.toFixed(1)} frames a second, longest ${Math.round(Math.max(...frames))} ms, ${slow} over 50 ms`);
  expect(fps).toBeGreaterThanOrEqual(45); // as one book (M16)
  expect(slow).toBeLessThanOrEqual(1);

  await expect(page.locator('.drag__outline').first()).toBeAttached();
  const landed = await page.evaluate(() => {
    const books = () => document.querySelectorAll('.room [data-book]').length;
    const was = books();
    return window.stopwatch.time(
      () => window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, pointerType: 'mouse', bubbles: true })),
      () => !document.querySelector('.drag') && books() > was + 1,
    );
  });
  report('a series let go on a shelf', [landed]);
  await page.mouse.up();
});
