import { defineConfig, devices } from '@playwright/test';

/** Feature 005 smoke test: the static GitHub Pages build in out/ (run `npm run build:pages`
 *  first), served under the Pages base path by scripts/serve-pages.mjs. */
const base = '/Monster-Hunter-Loadout-Manager';

export default defineConfig({
  testDir: './tests/pages',
  timeout: 30_000,
  fullyParallel: true,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:3200${base}/`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'node scripts/serve-pages.mjs',
    url: `http://127.0.0.1:3200${base}/`,
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
