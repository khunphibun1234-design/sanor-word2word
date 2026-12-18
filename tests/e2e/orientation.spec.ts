import { FAKE_TTS } from './fakes';
import { expect, test } from './fixtures';
import { newLearner, waitForHeadingFocus } from './helpers';
import { axe } from './seed';

/**
 * Landscape-only play (owner decision, 2026-12-17). These tests hold an
 * emulated phone upright and then turn it, so they run once (desktop project
 * slot) with their own phone-sized context.
 */
test.use({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true });

test.describe('Landscape-only play', () => {
  test.beforeEach(async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop-chromium', 'own phone context; once is enough');
    await page.addInitScript(FAKE_TTS);
  });

  test('upright phone: the game asks to turn; behind it nothing can be used; turning sideways continues', async ({ page }) => {
    await page.goto('/');
    const notice = page.getByTestId('rotate-notice');
    await expect(notice).toBeVisible();
    await expect(notice).toContainText('Turn your phone sideways');
    await expect(notice).toContainText('หมุนโทรศัพท์เป็นแนวนอน');
    await expect(page.locator('#rotate-title')).toBeFocused();
    // The game behind is inert and hidden from screen readers.
    await expect(page.locator('.frame')).toHaveAttribute('inert', '');
    await expect(page.getByRole('button', { name: 'Start' })).toHaveCount(0);
    await axe(page, 'rotate notice');

    await page.setViewportSize({ width: 667, height: 375 });
    await expect(notice).toHaveCount(0);
    await expect(page.locator('.frame')).not.toHaveAttribute('inert', '');
    await page.getByRole('button', { name: 'Start' }).click();
    await waitForHeadingFocus(page);

    // Turning back upright mid-game covers the game again; progress is kept.
    await page.getByLabel(/Nickname/).fill('Ploy');
    await page.setViewportSize({ width: 375, height: 667 });
    await expect(notice).toBeVisible();
    await page.setViewportSize({ width: 667, height: 375 });
    await expect(page.getByLabel(/Nickname/)).toHaveValue('Ploy');
  });

  test('there is no portrait escape: no button on the notice, no switch in Accessibility (owner decision)', async ({ page }) => {
    await page.goto('/');
    const notice = page.getByTestId('rotate-notice');
    await expect(notice).toBeVisible();
    await expect(notice.getByRole('button')).toHaveCount(0);
    await page.reload();
    await expect(notice).toBeVisible();
    await page.setViewportSize({ width: 667, height: 375 });
    await newLearner(page);
    await page.getByRole('button', { name: 'Accessibility settings' }).click();
    await expect(page.getByTestId('a11y-dialog')).toBeVisible();
    await expect(page.getByTestId('a11y-dialog')).not.toContainText(/portrait|upright/i);
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 375, height: 667 });
    await expect(notice).toBeVisible();
  });

  test('the Teacher Dashboard works upright; the installed app asks for landscape', async ({ page, request }) => {
    await page.goto('/#teacher');
    await expect(page.getByTestId('teacher-gate')).toBeVisible();
    await expect(page.getByTestId('rotate-notice')).toHaveCount(0);
    const manifest = await (await request.get('/manifest.webmanifest')).json();
    expect(manifest.orientation).toBe('landscape');
  });

  test('a desktop browser is never blocked, even in a tall narrow window', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 500, height: 900 }, isMobile: false, hasTouch: false, baseURL: test.info().project.use.baseURL });
    const page = await ctx.newPage();
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
    await expect(page.getByTestId('rotate-notice')).toHaveCount(0);
    await ctx.close();
  });
});
