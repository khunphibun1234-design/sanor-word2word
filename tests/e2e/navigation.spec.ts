import { expect, test } from './fixtures';
import { newLearner, waitForHeadingFocus, watchErrors } from './helpers';

test.describe('shell navigation and stage locks', () => {
  test('new learner reaches the canteen with only Encounter open', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/');
    await expect(page).toHaveTitle('Welcome · SANOR WORD2WORD');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('WORD2WORD');
    // The subtitle is painted in the owner's splash art; the heading carries it for screen readers.
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Pair & Speak Adventure');
    await expect(page.locator('.splash-img')).toBeVisible();
    await newLearner(page);
    await expect(page).toHaveTitle('School Canteen · SANOR WORD2WORD');
    await expect(page.getByTestId('stage-caption')).toHaveText('Stage 1 of 7 · Encounter · SANOR: Stimulate');
    for (const [n, label] of [[2, 'Notice'], [3, 'Retrieve'], [4, 'Build'], [5, 'Personalise'], [6, 'Interact'], [7, 'Transfer']] as const) {
      await expect(page.getByRole('button', { name: `Stage ${n}, ${label}, locked` })).toBeVisible();
    }
    await expect(page.getByTestId('xp')).toContainText('0');
    expect(errors).toEqual([]);
  });

  test('tapping a locked stage does not open it', async ({ page }) => {
    await newLearner(page);
    await page.getByRole('button', { name: 'Stage 7, Transfer, locked' }).click();
    await expect(page.getByTestId('toast')).toContainText('Transfer is locked');
    await expect(page.locator('.frame[data-screen="explore"]')).toBeVisible();
  });

  test('a typed URL cannot unlock a later stage (on load)', async ({ page }) => {
    await newLearner(page);
    for (const hash of ['#transferChallenge', '#/stage/transfer', '#interaction']) {
      await page.goto('about:blank');
      await page.goto('/' + hash);
      await expect(page.getByTestId('toast')).toContainText('cannot open a stage');
      await expect(page.locator('.frame[data-screen="splash"]')).toBeVisible();
      expect(new URL(page.url()).hash).toBe('');
    }
  });

  test('a typed URL cannot unlock a later stage (while playing)', async ({ page }) => {
    await newLearner(page);
    for (const hash of ['#transferChallenge', '#retrieval']) {
      await page.evaluate((h) => (window.location.hash = h), hash);
      await expect(page.getByTestId('toast')).toContainText('cannot open a stage');
      await expect(page.locator('.frame[data-screen="explore"]')).toBeVisible();
      await expect.poll(() => new URL(page.url()).hash).toBe('');
    }
  });

  test('#teacher opens the teacher dashboard behind a teacher PIN', async ({ page }) => {
    await page.goto('/#teacher');
    await expect(page.getByRole('heading', { name: 'Teacher Dashboard' })).toBeVisible();
    await expect(page.getByTestId('teacher-gate')).toHaveAttribute('data-mode', 'setup');
  });

  test('progress survives a reload', async ({ page }) => {
    await newLearner(page, 'Ton');
    await page.reload();
    await page.getByRole('button', { name: 'Continue, Ton' }).click();
    await expect(page.getByTestId('mission-sheet')).toBeVisible();
  });

  test('unreadable saved data offers a safe reset instead of a blank screen', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.setItem('sanor-word2world:state', '{broken'));
    await page.reload();
    await expect(page.getByTestId('reset-offered')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Download the old data' })).toBeVisible();
    await page.getByRole('button', { name: 'Start fresh' }).click();
    await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  });

  test('menu: pause and erase my data', async ({ page }) => {
    await newLearner(page);
    await page.getByRole('button', { name: 'Pause and menu' }).click();
    await expect(page.getByTestId('menu-dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Erase my data on this device' }).click();
    await page.getByRole('button', { name: 'Yes, erase everything' }).click();
    await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('sanor-word2world:state'))).toBeNull();
  });

  test('mission panel can be hidden and shown', async ({ page }) => {
    await newLearner(page);
    const toggle = page.getByRole('button', { name: 'Hide panel' });
    await toggle.click();
    await expect(page.getByRole('button', { name: 'Show panel' })).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByTestId('objective')).toBeVisible();
  });

  test('works offline after the first visit', async ({ page, context }) => {
    await page.goto('/');
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload(); // let the SW take control
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
    await page.getByRole('button', { name: 'Start' }).click();
    await waitForHeadingFocus(page);
    await expect(page.getByRole('heading', { name: 'Welcome to the canteen!' })).toBeVisible();
    await context.setOffline(false);
  });
});
