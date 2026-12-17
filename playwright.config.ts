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
    // Landscape-only game (owner decision, 2026-12-17): every touch project is held sideways.
    // The upright "Turn your phone sideways" notice has its own spec (orientation.spec.ts).
    phone('iphone-se-land', 667, 375, 'ios'),
    phone('iphone-15-land', 852, 393, 'ios'),
    phone('small-land', 568, 320, 'ios'),
    phone('pixel-7-land', 915, 412, 'android'),
    phone('tablet-land', 1024, 768, 'ios'),
  ],
});
