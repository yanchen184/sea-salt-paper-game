import { defineConfig, devices } from '@playwright/test'
import { GAME_SERVER, LOBBY_ORIGIN, WEB_PORT } from './tests/e2e/ports'

const GAME_PORT = new URL(GAME_SERVER).port
const LOBBY_PORT = new URL(LOBBY_ORIGIN).port

/** 本機三個服務：測試大廳（簽票證）、對局伺服器（wrangler dev，含 /__test 管理端點）、前端（vite，/api 轉給對局伺服器） */
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['json', { outputFile: 'node_modules/.tmp/playwright-results.json' }]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}/sea-salt-paper-game/`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: `node tests/lobby/fakeLobby.mjs --public tests/lobby/public --db node_modules/.tmp/fake-lobby.db --port ${LOBBY_PORT} --reset`,
      url: `${LOBBY_ORIGIN}/sdk/yc-game-auth.js`,
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: `npx wrangler dev -c tests/server/wrangler.ui.toml --port ${GAME_PORT} --ip localhost --persist-to node_modules/.tmp/wrangler-e2e`,
      port: Number(GAME_PORT),
      reuseExistingServer: false,
      timeout: 180_000,
    },
    {
      command: `npx vite --host localhost --port ${WEB_PORT} --strictPort`,
      url: `http://localhost:${WEB_PORT}/sea-salt-paper-game/`,
      env: { VITE_LOBBY_ORIGIN: LOBBY_ORIGIN, GAME_SERVER },
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
})
