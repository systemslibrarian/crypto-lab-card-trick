import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end suites, both run against the production build served by
 * `vite preview`, so what passes here is what ships:
 *   - a11y.spec.ts  — the axe WCAG 2.1 A/AA gate, both themes.
 *   - flows.spec.ts — functional flows, across Chromium desktop, a mobile viewport,
 *     Firefox and WebKit.
 *
 * `npm run test:a11y` runs the axe gate plus the Chromium flows, which is what
 * `deploy.yml`'s gate step invokes — so a functional regression blocks the deploy just
 * as an accessibility one does. Firefox and WebKit run in a separate workflow.
 *
 * Port 4613 is unique to this lab across the fleet (never the Vite default 4173,
 * which every sibling lab would otherwise share).
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  timeout: 120_000, // the axe driver walks every exhibit and every attack preset
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4613/crypto-lab-card-trick/',
  },
  /**
   * Two tiers, because the Pages deploy and cross-browser coverage have different
   * constraints:
   *
   *   - `npm run test:a11y` (what deploy.yml's gate step runs) selects only the
   *     Chromium projects, because that workflow installs only Chromium.
   *   - deploy.yml's separate `e2e` job installs all three engines and runs
   *     everything (`npm run test:e2e:all`), so Firefox and WebKit regressions are
   *     still caught in CI.
   */
  projects: [
    {
      name: 'a11y',
      testMatch: /a11y\.spec\.ts/,
      // Scan the real dark default; the bar's toggle deterministically reaches light.
      use: { ...devices['Desktop Chrome'], colorScheme: 'dark' },
    },
    {
      name: 'flows-desktop',
      testMatch: /flows\.spec\.ts/,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'flows-mobile',
      testMatch: /flows\.spec\.ts/,
      use: { ...devices['Pixel 5'] },
    },
    {
      name: 'challenge',
      testMatch: /(student-challenge|reading)\.spec\.ts/,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'flows-firefox',
      testMatch: /flows\.spec\.ts/,
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'flows-webkit',
      testMatch: /flows\.spec\.ts/,
      use: { ...devices['Desktop Safari'] },
    },
  ],
  webServer: {
    // Build first: `vite preview` only serves whatever is already in `dist/`.
    // Without the build, a source change that fails to compile leaves the last
    // good bundle in place and the suite passes green against code that no
    // longer builds — which silently invalidates mutation checks.
    command: 'npm run build && npm run preview -- --port 4613 --strictPort',
    url: 'http://localhost:4613/crypto-lab-card-trick/',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
