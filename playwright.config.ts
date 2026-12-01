import 'dotenv/config' // local convenience only; never overrides real env vars (the evaluator's win)
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  globalSetup: './tests/global-setup.ts', // checks EVAL_* vars and API /health/; starts nothing
  fullyParallel: false,
  workers: 1, // tests share one warehouse; run them one at a time
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [
    ['list'],
    // Full report (passes too), path overridable by the evaluator.
    ['json', { outputFile: process.env.PLAYWRIGHT_JSON_OUTPUT_FILE || 'test-results/results.json' }],
  ],
  use: {
    baseURL: process.env.UI_BASE_URL || process.env.BASE_URL || 'http://127.0.0.1:5173',
    trace: 'off', // traces record typed passwords
    video: 'off',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // No webServer block: the evaluator starts the UI and API itself.
})
