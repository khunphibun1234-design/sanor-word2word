import { defineConfig, devices } from '@playwright/test';

/**
 * E2E runs against the production build (`vite preview`) so the service
 * worker and offline shell are real. All projects use the preinstalled
 * Chromium. Phone projects are *emulation* (viewport, touch, mobile UA):
 * they are not a substitute for testing on a real iPhone or Android phone.
 */
const phone = (name: string, width: number, height: number, ua: 'ios' | 'android') => ({
  name,
  use: {
    browserName: 'chromium' as const,
    viewport: { width, height },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    userAgent: ua === 'ios' ? devices['iPhone 15'].userAgent : devices['Pixel 7'].userAgent,
  },
});

const LIVE = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  retries: 0,
  reporter: [['list']],
  // E2E_BASE_URL runs the specs against a deployed site (for example the live journey check) instead of the local build.
  use: { baseURL: LIVE ?? 'http://localhost:4173', trace: 'off' },
  webServer: LIVE
    ? undefined
    : {
        command: 'npm run preview',
        url: 'http://localhost:4173',
        reuseExistingServer: true,
        timeout: 60_000,
      },
  projects: [
    { name: 'desktop-chromium', use: { browserName: 'chromium', viewport: { width: 1280, height: 800 } } },
    phone('iphone-se-emu', 375, 667, 'ios'),
    phone('iphone-15-emu', 393, 852, 'ios'),
    phone('small-320-emu', 320, 568, 'ios'),
    phone('pixel-7-emu', 412, 915, 'android'),
    phone('landscape-phone-emu', 667, 375, 'ios'),
  ],
});
