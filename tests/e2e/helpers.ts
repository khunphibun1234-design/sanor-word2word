import { expect, type Page } from '@playwright/test';

/** Collects console errors and page errors so a test can assert there were none. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

export async function waitForHeadingFocus(page: Page) {
  await expect.poll(() => page.evaluate(() => document.activeElement?.hasAttribute('data-autofocus') ?? false)).toBe(true);
}

/** Create a learner and enter the canteen. The first-run tutorial is skipped unless `keepTutorial`. */
export async function newLearner(page: Page, name = 'Ploy', { keepTutorial = false, path = '/' } = {}) {
  await page.goto(path);
  await page.getByRole('button', { name: 'Start' }).click();
  await waitForHeadingFocus(page);
  await page.getByLabel(/Nickname/).fill(name);
  await page.getByRole('button', { name: 'Create my learner card' }).click();
  await page.getByRole('button', { name: 'Enter the canteen' }).click();
  await expect(page.getByTestId('mission-sheet')).toBeVisible();
  if (!keepTutorial) {
    await page.getByTestId('tutorial').getByRole('button', { name: 'Skip' }).click();
    await expect(page.getByTestId('tutorial')).toBeHidden();
  }
}

/** Wait until the 3D scene has drawn at least one frame and laid out its markers. */
export async function waitForScene(page: Page) {
  await expect.poll(() => page.evaluate(() => (window.__w2wDebug?.stats?.drawCalls ?? 0) > 0 && (window.__w2wDebug?.markers.length ?? 0) > 0), { timeout: 15_000 }).toBe(true);
}

export const debug = (page: Page) =>
  page.evaluate(() => {
    const d = window.__w2wDebug!;
    return { orbit: d.orbit, stats: d.stats, markers: d.markers, anchors: d.anchors, events: d.events() };
  });

/** A point inside the canvas host where no marker or tool button sits (so the canvas itself receives the pointer). */
export async function freeCanvasPoint(page: Page) {
  return page.evaluate(() => {
    const host = document.querySelector('.canvas-host')!.getBoundingClientRect();
    for (let fy = 0.35; fy <= 0.85; fy += 0.025)
      for (let fx = 0.1; fx <= 0.9; fx += 0.025) {
        const x = host.left + host.width * fx;
        const y = host.top + host.height * fy;
        const el = document.elementFromPoint(x, y);
        // Also stay clear of every anchor's tap radius so a tap does not select something.
        const anchors = window.__w2wDebug?.anchors ?? [];
        const nearAnchor = anchors.some((a) => a.visible && Math.hypot(host.left + a.x - x, host.top + a.y - y) < 52); // tap radius 48 + margin
        if (el?.tagName === 'CANVAS' && !nearAnchor) return { x, y };
      }
    throw new Error('no free canvas point');
  });
}

/** Choose an object through the Object list (works at every viewport and in list mode is not needed). */
export async function pickFromList(page: Page, objectId: string) {
  await page.getByRole('button', { name: 'Object list' }).click();
  await page.getByTestId('object-list-dialog').locator(`[data-object="${objectId}"]`).click();
  await expect(page.getByTestId('clue-dialog')).toBeVisible();
}

/** Close the clue card with Escape (the native dialog's cancel) and wait until it is gone. */
export async function closeClue(page: Page) {
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('clue-dialog')).toBeHidden();
}

