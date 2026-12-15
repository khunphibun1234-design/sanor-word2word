import { test as base, expect } from '@playwright/test';

/**
 * Every E2E test fails if the page logs a console error, throws, or gets an HTTP error.
 * (Spec §21: no critical console errors.)
 */
export const test = base.extend<{ consoleGuard: void }>({
  consoleGuard: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('console', (m) => {
        // Only the deliberate offline test may produce "internet disconnected" errors.
        if (m.type() === 'error' && !/net::ERR_INTERNET_DISCONNECTED/.test(m.text())) errors.push(m.text());
      });
      // No broken links or assets (spec §21): any 4xx/5xx response fails the test.
      page.on('response', (r) => {
        if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`);
      });
      page.on('pageerror', (e) => errors.push(e.message));
      await use();
      expect(errors, 'console errors').toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };
