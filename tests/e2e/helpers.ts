import { expect, type Page } from '@playwright/test';

/** Collects console errors and page errors so every test can assert there were none. */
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

export async function newLearner(page: Page, name = 'Ploy') {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start' }).click();
  await waitForHeadingFocus(page);
  await page.getByLabel(/Nickname/).fill(name);
  await page.getByRole('button', { name: 'Create my learner card' }).click();
  await page.getByRole('button', { name: 'Enter the canteen' }).click();
  await expect(page.getByTestId('mission-sheet')).toBeVisible();
  await waitForHeadingFocus(page);
}
