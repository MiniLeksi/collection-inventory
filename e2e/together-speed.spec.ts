// How quick it is to choose many books and carry them all (spec MT9): with 2,000 books in a saved room, the last 30 are
// chosen and carried along the shelves in small mouse steps, while every drawn frame is timed; then letting go.
import { expect, test } from '@playwright/test';
import { frameClock } from './helpers/frames';
import { openWithManyBooks } from './helpers/manyBooks';
import { addStopwatch, inWords, judged } from './helpers/stopwatch';

test.skip(({ isMobile }) => isMobile, 'The phone never shows the Library (spec L1)');

const [BOOKS, CHOSEN] = [2000, 30];

test(`MT9: with ${BOOKS} books, ${CHOSEN} chosen ones follow the mouse smoothly and land quickly`, { tag: '@speed' }, async ({ page }) => {
  test.setTimeout(120_000);
  await openWithManyBooks(page, { n: BOOKS, saved: true });
  await addStopwatch(page);
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  const room = page.getByRole('region', { name: 'The Library' });
  await expect(room.locator('[data-book]')).toHaveCount(BOOKS);
  await room.evaluate((el) => (el.scrollLeft = el.scrollWidth));
  const last = room.locator('[data-book]').last();
  await expect(last.locator('.book__body')).toHaveCount(1);
  const id = (await last.getAttribute('data-book'))!;
  await page.evaluate(() => window.stopwatch.quiet());
  const presses: number[] = [];
  const lands: number[] = [];
  const frames: number[] = [];
  for (let i = 0; i < 3; i++) {
    presses.push(
      ...(await page.evaluate(async (count) => {
        const took: number[] = [];
        const press = (b: HTMLElement) => {
          for (const type of ['pointerdown', 'pointerup']) b.dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType: 'mouse', bubbles: true }));
          b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
        };
        for (const b of [...document.querySelectorAll<HTMLElement>('[data-book]')].slice(-count)) took.push(await window.stopwatch.time(() => press(b), () => b.classList.contains('book--picked')));
        return took;
      }, CHOSEN)),
    );
    const r = (await last.boundingBox())!;
    const at = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    const stop = await frameClock(page);
    await page.mouse.move(at.x - 260, at.y - 30, { steps: 60 });
    await page.mouse.move(at.x - 260, at.y - r.height * 1.5, { steps: 40 });
    await page.mouse.move(at.x - 60, at.y, { steps: 60 });
    frames.push(...(await stop()));
    expect(await page.locator('.drag__outline').count()).toBeGreaterThan(5);
    lands.push(
      await page.evaluate(
        () =>
          window.stopwatch.time(
            () => window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, pointerType: 'mouse', bubbles: true })),
            () => !document.querySelector('.drag') && !document.querySelector('.book--picked'),
          ),
      ),
    );
    await page.mouse.up();
    await page.keyboard.press('Control+z');
    await expect(room.locator('[data-book]')).toHaveCount(BOOKS);
    await expect(page.locator(`[data-book="${id}"] .book__body`)).toHaveCount(1);
  }
  const seconds = frames.reduce((a, b) => a + b, 0) / 1000;
  const [longest, next] = frames.toSorted((a, b) => b - a);
  const words = `carrying ${Math.round(frames.length / seconds)} frames a second over ${frames.length} frames, longest ${Math.round(longest!)} and ${Math.round(next!)} ms; landing ${inWords(lands)} ms; a press ${Math.round(judged(presses))} ms`;
  console.log(`MT9 ${BOOKS} books, ${CHOSEN} chosen: ${words}`);
  expect(frames.length / seconds).toBeGreaterThanOrEqual(45);
  expect(judged(lands)).toBeLessThan(300);
  expect(judged(presses)).toBeLessThan(100);
});
