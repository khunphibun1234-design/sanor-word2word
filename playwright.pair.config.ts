import { defineConfig } from '@playwright/test';

/**
 * Two-device pairing E2E (Phase 09). Two browser contexts are two phones.
 * They talk to a local test server that runs the same room rules as the
 * deployed Edge Function, because this test machine cannot reach the real
 * backend. A build made with VITE_PAIR_TEST_SERVER is used only here.
 */
const SERVER = 'http://localhost:4180';
export default defineConfig({
  testDir: 'tests/e2e-pair',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4174', trace: 'off' },
  webServer: [
    { command: 'node scripts/pair-test-server.mjs', url: `${SERVER}/health`, reuseExistingServer: false, timeout: 60_000 },
    {
      command: 'npx vite build --outDir dist-pairtest && npx vite preview --outDir dist-pairtest --port 4174 --strictPort',
      url: 'http://localhost:4174',
      reuseExistingServer: false,
      timeout: 180_000,
      env: { VITE_PAIR_TEST_SERVER: SERVER },
    },
  ],
  projects: [
    { name: 'two-phones-emu', use: { browserName: 'chromium', viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } },
  ],
});
