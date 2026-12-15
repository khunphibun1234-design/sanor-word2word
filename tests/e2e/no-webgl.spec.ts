import { expect, test } from './fixtures';
import { newLearner } from './helpers';

// Chromium with WebGL switched off: the learner must get the accessible list, never a blank screen.
test.use({ launchOptions: { args: ['--disable-webgl', '--disable-3d-apis'] } });

test('without WebGL the accessible object list replaces the 3D view and works by keyboard', async ({ page }) => {
  await newLearner(page);
  await expect(page.getByTestId('list-mode')).toBeVisible();
  await expect(page.locator('.object-item')).toHaveCount(11);
  await page.locator('[data-object="water-fridge"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('selected-object')).toContainText('Drinks fridge');
  await expect(page.locator('canvas')).toHaveCount(0);
});
