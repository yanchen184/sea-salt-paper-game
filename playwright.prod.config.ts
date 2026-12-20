import { defineConfig, devices } from '@playwright/test'

// 正式站三引擎驗收：從 game.yanchen.app 大廳卡片進場（tests/live/lobby-card.spec.ts）
export default defineConfig({
  testDir: 'tests/live',
  testMatch: 'lobby-card.spec.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 50 * 60_000,
  expect: { timeout: 20_000 },
  reporter: [['list'], ['json', { outputFile: 'node_modules/.tmp/playwright-prod-results.json' }]],
  use: { trace: 'retain-on-failure', actionTimeout: 8_000 },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    // Windows 上的 WebKit 錄 trace 時，每個 Playwright 呼叫平均約 370ms，一局線上對局超過 20 分鐘
    { name: 'webkit', use: { ...devices['Desktop Safari'], trace: 'off' } },
  ],
})
