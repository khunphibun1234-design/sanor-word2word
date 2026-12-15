import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { newLearner, waitForHeadingFocus } from './helpers';

async function axe(page: Page, label: string) {
  // @axe-core/playwright is typed against its own playwright-core copy; the runtime API is identical.
  const r = await new AxeBuilder({ page: page as never }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const summary = r.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.length} node(s) ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(summary, `axe violations on ${label}`).toEqual([]);
}

test.describe('accessibility', () => {
  test('axe: splash, welcome, briefing, canteen, dialogs', async ({ page }) => {
    test.skip(!['desktop-chromium', 'iphone-se-emu', 'small-320-emu'].includes(test.info().project.name), 'axe runs on three viewports');
    await page.goto('/');
    await axe(page, 'splash');
    await page.getByRole('button', { name: 'Start' }).click();
    await waitForHeadingFocus(page);
    await axe(page, 'welcome');
    await page.getByRole('button', { name: 'Create my learner card' }).click();
    await waitForHeadingFocus(page);
    await axe(page, 'briefing');
    await page.getByRole('button', { name: 'Enter the canteen' }).click();
    await expect(page.getByTestId('tutorial')).toBeVisible();
    await axe(page, 'tutorial');
    await page.getByTestId('tutorial').getByRole('button', { name: 'Skip' }).click();
    await expect.poll(() => page.evaluate(() => (window.__w2wDebug?.markers.length ?? 0) > 0)).toBe(true);
    await axe(page, 'canteen with 3D markers');
    await page.getByRole('button', { name: 'Object list' }).click();
    await axe(page, 'object list dialog');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Pause and menu' }).click();
    await axe(page, 'menu dialog');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Accessibility settings' }).click();
    await axe(page, 'accessibility dialog');
    await page.getByRole('switch', { name: 'High contrast' }).check();
    await axe(page, 'high contrast');
  });

  test('high contrast mode keeps every screen free of axe contrast failures', async ({ page }) => {
    test.skip(test.info().project.name !== 'iphone-se-emu', 'one viewport is enough');
    await page.goto('/');
    await page.evaluate(() => {
      const s = { schemaVersion: 1, appVersion: '0.2.0', contentVersion: 'map01-c0.1', learner: null, session: null, briefingAcknowledged: false,
        cycle: { current: 'encounter', completed: {}, mapCompleted: false }, rewards: { xp: 0, stars: 0, badges: [] },
        settings: { audioMuted: false, reducedMotion: 'system', highContrast: true, textSize: 'large', tutorialSeen: false } };
      localStorage.setItem('sanor-word2world:state', JSON.stringify(s));
    });
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
    await axe(page, 'splash (high contrast, large text)');
    await page.getByRole('button', { name: 'Start' }).click();
    await waitForHeadingFocus(page);
    await axe(page, 'welcome (high contrast, large text)');
    await page.getByRole('button', { name: 'Create my learner card' }).click();
    await waitForHeadingFocus(page);
    await axe(page, 'briefing (high contrast, large text)');
    await page.getByRole('button', { name: 'Enter the canteen' }).click();
    await page.getByTestId('tutorial').getByRole('button', { name: 'Skip' }).click();
    await axe(page, 'canteen (high contrast, large text)');
  });

  test('keyboard only: complete the Phase 02 journey with visible focus', async ({ page }) => {
    await page.goto('/');
    await waitForHeadingFocus(page);
    await page.keyboard.press('Tab');
    const focused = page.locator(':focus');
    await expect(focused).toHaveText('Start');
    const ring = await focused.evaluate((el) => getComputedStyle(el).boxShadow);
    expect(ring).not.toBe('none');
    await page.keyboard.press('Enter');
    await waitForHeadingFocus(page);
    await page.keyboard.press('Tab');
    await page.keyboard.type('Mint');
    await expect(page.getByLabel(/Nickname/)).toHaveValue('Mint');
    // Submit the form with Enter from the text field.
    await page.keyboard.press('Enter');
    await waitForHeadingFocus(page);
    await expect(page.getByRole('heading', { name: 'Lunch Mission' })).toBeVisible();
  });

  test('Escape closes a dialog and returns focus to its button', async ({ page }) => {
    await newLearner(page);
    const menu = page.getByRole('button', { name: 'Pause and menu' });
    await menu.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('menu-dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('menu-dialog')).toBeHidden();
    await expect(menu).toBeFocused();
  });

  test('reduced motion: follows the device setting and the in-app switch', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const dur = () => page.getByRole('button', { name: 'Start' }).evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(parseFloat(await dur())).toBeLessThan(0.001);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    expect(parseFloat(await dur())).toBeGreaterThan(0.1);
    await newLearner(page);
    await page.getByRole('button', { name: 'Accessibility settings' }).click();
    await page.getByLabel('Reduce motion').check();
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduce');
  });
});
