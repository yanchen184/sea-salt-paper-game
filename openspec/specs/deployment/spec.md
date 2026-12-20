## Purpose

描述 `main` 如何自動部署到 Cloudflare Worker（`salt.yanchen.app`），以及公開流程圖頁顯示哪些內容。內容是 Worker 改版後的現況。

## Requirements

### Requirement: main 自動部署
push 到 `main` SHALL 先跑測試，通過後自動部署 Cloudflare Worker 到 `salt.yanchen.app`；線上頁面 SHALL 標示建置的 commit，`/api/ws` 對非 WebSocket 請求 SHALL 回 426。

#### Scenario: 核對線上版本

- **WHEN** 讀取線上網址的 commit 標示並以一般 HTTP 請求 `/api/ws`
- **THEN** commit 等於 `main` 最新 commit，`/api/ws` 回 426

#### Scenario: 線上對局

- **WHEN** 兩個瀏覽器連線，或一個瀏覽器配 1 個 AI，在線上網址開局
- **THEN** 前者能完成一局，後者能打完一整場

### Requirement: 公開流程圖
站台的 `flow/` SHALL 以唯讀方式顯示節點、驗收條件與測試狀態，並標示建置 commit。

#### Scenario: 開啟流程圖

- **WHEN** 訪客開啟 `flow/`
- **THEN** 看不到領取按鈕、領取紀錄與 commit 清單，遊戲路由不受影響

## Evidence and limits

「已驗」表示 2026-12-08 在本分支執行通過；條件編號對應 `docs/spec/01-flow.md`。

| 需求 | 條件 | 測試檔 | 測試名稱 | 狀態 |
|---|---|---|---|---|
| main 自動部署 | S4-1 | `tests/live/deploy.spec.ts` | `[S4-1] 線上版本就是 main 的最新 commit，對局伺服器有回應` | 已驗 |
| main 自動部署 | S4-2 | `tests/live/deploy.spec.ts` | `[S4-2] 兩個獨立瀏覽器 context 在線上網址完成一整局` | 已驗 |
| main 自動部署 | S4-3 | `tests/live/deploy.spec.ts` | `[S4-3] 一個瀏覽器在線上網址開單人遊戲配 1 個 AI，打完一整場` | 未驗 |
| main 自動部署 | S4-4 | `tests/live/lobby-card.spec.ts` | `[S4-4] 兩個大廳帳號從大廳卡片進場（1440＋390），同房打到結算` | 已驗（2026-12-21） |
| main 自動部署 | S4-5 | `tests/live/lobby-card.spec.ts` | `[S4-5] 從大廳卡片進場，1440 與 390 各開單人配 1 個 AI 打到結算` | 已驗（2026-12-21） |
| 公開流程圖 | S7-1 | `tests/e2e/flow-page.spec.ts` | `[S7-1] 匯出頁顯示與本機 Flow Board 相同的節點分欄、驗收條件與測試狀態` | 已驗 |
| 公開流程圖 | S7-2 | `tests/e2e/flow-page.spec.ts` | `[S7-2] 線上版唯讀：沒有領取按鈕、領取紀錄、commit 清單，也不連即時同步` | 已驗 |
| 公開流程圖 | S7-3 | `tests/e2e/flow-page.spec.ts` | `[S7-3] 頁面標示建置時的 commit；CI 用 VITE_COMMIT_SHA／GITHUB_SHA，本機用 HEAD` | 已驗 |
| 公開流程圖 | S7-4 | `tests/e2e/flow-page.spec.ts` | `[S7-4] 匯出只新增 flow/index.html，遊戲本身的檔案不變` | 已驗 |

- S4-1、S4-2 於 2026-12-08 對正式站執行通過：設定 `LIVE_LOBBY_ORIGIN=https://game.yanchen.app` 與 `LIVE_ACCOUNTS_FILE`（帳號檔不進 repo）後，`tests/e2e/helpers.ts` 的 `signInToLobby` 改用既有帳號呼叫大廳 `/api/auth/login`，不註冊新帳號。
- 2026-12-08 GitHub Actions 已停用，`.github/workflows/deploy-salt.yml` 沒有執行；本次以 `npx wrangler deploy` 手動部署。
- S4-3 本次沒有執行。
- S4-4、S4-5 於 2026-12-21 以 `playwright.prod.config.ts` 對正式站（commit 02fe211）在 chromium、firefox、webkit 各跑一次，全部通過；結果表在 `docs/acceptance-checklist.md` §4。
