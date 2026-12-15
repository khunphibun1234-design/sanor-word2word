import { test as base, expect } from '@playwright/test';

/**
 * Every E2E test fails if the page logs a console error, throws, or gets an
 * HTTP error (spec §21: no critical console errors, no broken assets).
 * A test that deliberately causes a specific error lists it in `allowConsole`
 * (a RegExp source string: an array value would be read by Playwright as a
 * `[value, options]` fixture tuple).
 */
export const test = base.extend<{ allowConsole: string; consoleGuard: void }>({
  allowConsole: ['', { option: true }],
  consoleGuard: [
    async ({ page, allowConsole }, use) => {
      const errors: string[] = [];
      const extra = allowConsole ? new RegExp(allowConsole) : null;
      const allowed = (t: string) => /net::ERR_INTERNET_DISCONNECTED/.test(t) || (extra?.test(t) ?? false);
      page.on('console', (m) => {
        if (m.type() === 'error' && !allowed(m.text())) errors.push(m.text());
      });
      page.on('pageerror', (e) => {
        if (!allowed(e.message)) errors.push(e.message);
      });
      page.on('response', (r) => {
        if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`);
      });
      await use();
      expect(errors, 'console errors').toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };
