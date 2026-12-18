import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { newLearner } from './helpers';

async function noHorizontalOverflow(page: Page) {
  const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  expect(scroll, 'page must not scroll sideways').toBeLessThanOrEqual(client);
}

async function inViewportAndTappable(page: Page, name: string | RegExp) {
  const el = page.getByRole('button', { name }).first();
  await expect(el).toBeVisible();
  const box = await el.boundingBox();
  const vp = page.viewportSize();
  if (!box || !vp) throw new Error('no box');
  expect(box.width, `${name} width`).toBeGreaterThanOrEqual(44);
  expect(box.height, `${name} height`).toBeGreaterThanOrEqual(44);
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 0.5);
  expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 0.5);
}

test('no sideways scrolling on any Phase 02 screen', async ({ page }) => {
  await page.goto('/');
  await noHorizontalOverflow(page);
  await page.getByRole('button', { name: 'Start' }).click();
  await noHorizontalOverflow(page);
  await page.getByRole('button', { name: 'Create my learner card' }).click();
  await noHorizontalOverflow(page);
  await page.getByRole('button', { name: 'Enter the canteen' }).click();
  await noHorizontalOverflow(page);
  await page.getByTestId('tutorial').getByRole('button', { name: 'Skip' }).click();
  await noHorizontalOverflow(page);
  await page.getByRole('button', { name: 'Pause and menu' }).click();
  await noHorizontalOverflow(page);
});

test('HUD shows the brand and the full map title without truncation', async ({ page }) => {
  await newLearner(page);
  // Computers show the desktop logo instead of the brand text (the text stays for screen readers).
  const logo = page.locator('.hud-logo');
  const wide = await logo.isVisible();
  if (wide) {
    await expect(page.locator('.hud .mark')).toBeHidden();
    expect((await logo.boundingBox())!.height).toBeGreaterThanOrEqual(36);
  } else {
    await expect(page.locator('.hud .mark')).toBeVisible();
  }
  await expect(page.locator('.hud-titles .brand')).toHaveText('SANOR WORD2WORD');
  for (const sel of wide ? ['.hud-titles .map'] : ['.hud-titles .brand', '.hud-titles .map']) {
    const clipped = await page.locator(sel).evaluate((el) => el.scrollWidth > el.clientWidth + 1);
    expect(clipped, `${sel} is truncated`).toBe(false);
  }
});

test('a notice never covers the HUD or stage rail', async ({ page }) => {
  await newLearner(page);
  await page.getByRole('button', { name: /Stage 5, Personalise, locked/ }).click();
  const toast = await page.getByTestId('toast').boundingBox();
  const rail = await page.locator('.rail').boundingBox();
  if (!toast || !rail) throw new Error('no box');
  expect(toast.y).toBeGreaterThanOrEqual(rail.y + rail.height - 1);
});

test('critical controls are on screen and at least 44×44', async ({ page }) => {
  await newLearner(page);
  for (const name of ['Sound is on. Turn sound off', 'Accessibility settings', 'Pause and menu', 'Hide panel', 'Reset view', 'Object list']) {
    await inViewportAndTappable(page, name);
  }
  for (let n = 1; n <= 7; n++) await inViewportAndTappable(page, new RegExp(`^Stage ${n},`));
});

test('splash and welcome primary actions are reachable', async ({ page }) => {
  await page.goto('/');
  await inViewportAndTappable(page, 'Start');
  await page.getByRole('button', { name: 'Start' }).click();
  const submit = page.getByRole('button', { name: 'Create my learner card' });
  await submit.scrollIntoViewIfNeeded();
  await inViewportAndTappable(page, 'Create my learner card');
});

test('mission panel does not cover the whole stage area', async ({ page }) => {
  await newLearner(page);
  const stage = await page.getByTestId('stage-area').boundingBox();
  const vp = page.viewportSize();
  if (!stage || !vp) throw new Error('no box');
  // The 3D scene keeps at least a third of the screen area.
  expect(stage.width * stage.height).toBeGreaterThanOrEqual(vp.width * vp.height * 0.33);
});
