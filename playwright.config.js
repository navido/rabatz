import { defineConfig } from '@playwright/test';

const PORT = process.env.E2E_PORT || '8099'; // another port allows two runs at the same time

export default defineConfig({
  outputDir: `test-results/${PORT}`,
  testDir: 'tests/e2e',
  fullyParallel: true,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  workers: process.env.CI ? 2 : 3,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  webServer: { command: 'node build.mjs --serve', url: `http://localhost:${PORT}`, env: { PORT }, reuseExistingServer: false },
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: 'de-DE',
    serviceWorkers: 'block',
    permissions: ['camera'],
    launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
  },
});
