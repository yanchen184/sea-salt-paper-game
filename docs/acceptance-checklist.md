# 驗收清單

「完美」的可驗收定義。每條寫明怎麼驗、證據在哪；沒有證據的不打 ✅。

## 1. 邏輯：規則矩陣

規則以 [00-rules.md](spec/00-rules.md) 為準，測試 ID 對照 [01-flow.md](spec/01-flow.md)。`npm test` 全綠才算過。

| 規則 | 內容 | 測試 ID |
|---|---|---|
| §1 | 58 張、各種類與各色張數、id 唯一 | G0-1、G0-2、G0-3 |
| §2 | 開局 56 張牌庫＋兩棄牌堆；起始玩家（seed、宣告者下一位、作廢時起始玩家下一位）；目標分 | G1-1～G1-3、G9-1 |
| §3.1 | 抽牌庫 2 留 1、空棄牌堆強制、剩 1 張、0 張不可抽；拿棄牌堆；牌庫已空不再開新回合 | G2-3、G3a-1～G3a-4、G3b-1、G3b-2 |
| §3.2 | 合法組合、移到場上、可多對、效果無法執行仍可打；crab 看堆、boat 不疊加、fish、shark 偷牌與受保護 | G4-1～G4-4、G4a、G4b-1、G4b-2、G4c、G4d |
| §3.3 | 卡牌分 ≥7 才能宣告；STOP、LAST CHANCE；宣告後額外回合作廢 | G5-1～G5-3、G4b-3、G6-2 |
| §3.4 | 4 美人魚立即獲勝；牌庫 0 作廢（含 LAST CHANCE 期間）；輪替 | G9-3、G6-1、G6-3 |
| §4 | STOP 計分；LAST CHANCE 宣告者贏（含平手）／輸 | G7-2～G7-4 |
| §5 | duo（含手上對子）、collector、multiplier、mermaid | G7-1 |
| §6 | 顏色加分（含 white） | G7-4 |
| §7 | 達目標結束、最高分勝、平手後手勝、未達標開新局重洗 | G8-1、G8-2、G9-1、G9-2 |
| §8 | 踢出玩家：人數與目標分、牌移出且守恆、輪到被踢者、作廢、LAST CHANCE 宣告者被踢 | G10-1～G10-7 |
| 全規則 | 隨機合法動作打完整場，逐步驗決定性、合法動作一致、分數單調、隱藏資訊不被無故改動 | G12-1～G12-4 |

與官方規則書的出入，尊上已決定（2026-12-09）：

1. **作廢局的下一局起始玩家**：維持 §2-4「上一局起始玩家的下一位」。
2. **LAST CHANCE 期間牌庫耗盡**：改照官方規則書，本局立即作廢、不計分（§3.4 第 2 項、G6-1）。

## 2. 遊戲性：無頭自對打

`npm run selfplay` 產出 [metrics/self-play.json](metrics/self-play.json)（每組 400 場）；`selfplay.test.ts` 以 200 場守合格區間（G13）。

| 指標 | 合格區間 | 400 場實測 |
|---|---|---|
| AI 對隨機合法動作勝率 | ≥ 0.7 | 0.983 |
| 2 人座位 0 勝率 | 0.5 ± 0.07 | 0.545 |
| 3 人各座位勝率 | 1/3 ± 0.08 | 0.36／0.32／0.32 |
| 4 人各座位勝率 | 0.25 ± 0.07 | 0.26／0.235／0.238／0.268 |
| 每場局數中位數（2/3/4 人） | 4–9 | 6／6／5 |
| 每局回合數中位數（2/3/4 人） | 10–20／14–28／18–34 | 15／21／27 |
| 作廢局比例 | ≤ 5% | 0 |
| 四種 Duo 效果正規化熵 | ≥ 0.9 | 0.996 |
| STOP／LAST CHANCE 各占宣告 | 各 ≥ 1% | 1.9%／98.1% |

數值調整與理由：

- **AI 偷牌對象**：手牌數平手時原本固定偷最小號座位。1819 次偷牌有 760 次平手，3 人座位勝率因此是 0.24／0.34／0.43，房主（多坐 0 號）最常被偷。改為平手偷總分最高者，再平手偷自己下一位起最近的人。
- **AI 宣告**：原本只宣告 STOP。改為自己卡牌分 ≥ 每位對手「場上卡牌分 + 手牌張數」時宣告 LAST CHANCE（手牌每張估 1 分，只用公開資訊）。對舊 AI 各 600 場勝率：2 人 0.762、3 人 0.492、4 人 0.400。試過的門檻：每張手牌估 1.5～2 分或要求領先 2～3 分時，勝率回到接近公平值，代表太保守。

## 3. UIUX

桌機 1440 與手機 390 各走完一局：大廳登入 → 開局 → 結算 → 再來一局／回大廳，逐張截圖。逐項檢查資訊層級、可點區 ≥ 44px、回饋與動畫、載入與錯誤狀態、遮擋與溢出；以 /pixel-match 目標圖對齊。

2026-12-08 結果：

| 項目 | 結果 |
|---|---|
| 1440／390 走完一局截圖（`npm run manual:screens`） | 13/13 |
| 可點區 ≥ 44px（small-targets.json，1440／390） | 皆為 `[]` |
| 頁面不捲動、牌桌不蓋到自己與對手區（S10-1～S10-5） | 通過 |
| 停用按鈕都有原因說明（同一列重複的原因只給螢幕閱讀器） | 通過 |
| 手機 390 動作列三欄等寬、每顆 ≥ 44px（S10-6，2026-12-09） | 通過 |
| /pixel-match 目標圖對齊 | 桌機 1440 已對齊（[docs/pixel-match](pixel-match/README.md)，PR #4–#7）；手機 390 目標稿與首頁、結算背景插畫要 Codex 產圖，12/14 前不可用，未做 |

## 4. 正式站

合併後部署，從 https://game.yanchen.app 用兩組既有帳號進同一房完成一局 round-trip。

執行方式（帳號檔不進 repo，只用路徑指過去）：

```powershell
$env:LIVE_LOBBY_ORIGIN='https://game.yanchen.app'
$env:LIVE_ACCOUNTS_FILE='<帳號檔路徑>'   # { a: {email,password}, b: {...} }
$env:LIVE_SHOTS_DIR='<截圖資料夾>'
npx playwright test --config playwright.live.config.ts -g "S4-1|S4-2"
```

2026-12-08 結果：S4-1、S4-2 通過（3.0 分鐘）。兩組既有帳號從大廳登入後進同一房，打 7 局，客人 46 分、房主 32 分，客人獲勝。

從大廳卡片進場、三個瀏覽器引擎（S4-4 線上同房、S4-5 單人配 1 個 AI）：

```powershell
$env:LIVE_ACCOUNTS_FILE='<帳號檔路徑>'
$env:LIVE_SHOTS_DIR='<截圖資料夾>'   # 截圖把帳號名換成玩家 A／B、輸入框模糊
npx playwright test --config playwright.prod.config.ts
```

2026-12-21 結果（正式站 commit 02fe211，與 main 一致）：房主 1440×900、客人 390×844。

| 引擎 | S4-4 線上（局數） | S4-5 單人 1440／390（局數） | 遊戲端 console 錯誤／頁面錯誤／失敗請求 |
|---|---|---|---|
| chromium | 通過（7） | 通過（5／2） | 0／0／0 |
| firefox | 通過（7） | 通過（5／4） | 0／0／0 |
| webkit | 通過（7） | 通過（6／5） | 0／0／0 |

- firefox 在大廳 game.yanchen.app 記到 `Image corrupt or truncated`：離開大廳時遊戲卡片圖片載入被中斷（`NS_BINDING_ABORTED`），同一批 webp 用 curl 下載是完整的 960×640。
- webkit 開 trace 時每個 Playwright 呼叫平均約 370ms，線上局 20 分鐘只打到第 3 局；`playwright.prod.config.ts` 對 webkit 關掉 trace 後 4.3 分鐘打完。

## 5. VDD（影片驗收）

正式站真實操作錄影，不改遊戲規則。播放頁：https://html.yanchen.app/sea-salt-videos/ 。mp4 放 [GitHub Release vdd-2026-12-21](https://github.com/yanchen184/sea-salt-paper-game/releases/tag/vdd-2026-12-21)（目前播放頁用這版）與 [vdd-2026-12-08](https://github.com/yanchen184/sea-salt-paper-game/releases/tag/vdd-2026-12-08)。

製作方式（帳號檔同 §4，不進 repo）：

```powershell
$env:LIVE_ACCOUNTS_FILE='<帳號檔路徑>'
node vdd/record.mjs <素材資料夾>          # 雙 context 錄房主與客人，輸出 host.webm、guest.webm、timeline.json
node vdd/compose.mjs <素材資料夾>         # 驗收片：左右並排＋步驟字幕，第 2 局起快轉
node vdd/promo.mjs <素材資料夾>           # 宣傳片：標題卡＋真實片段＋結尾卡
```

| 影片 | 長度 | 解析度 | 判定 |
|---|---|---|---|
| [sea-salt-acceptance.mp4](https://github.com/yanchen184/sea-salt-paper-game/releases/download/vdd-2026-12-21/sea-salt-acceptance.mp4)（12-21） | 1:48 | 1920×1080 | pass |
| [sea-salt-promo.mp4](https://github.com/yanchen184/sea-salt-paper-game/releases/download/vdd-2026-12-21/sea-salt-promo.mp4)（12-21） | 0:56 | 1920×1080 | pass |
| [sea-salt-acceptance.mp4](https://github.com/yanchen184/sea-salt-paper-game/releases/download/vdd-2026-12-08/sea-salt-acceptance.mp4)（12-08 第 2 次錄） | 1:46 | 1920×1080 | pass |
| [sea-salt-promo.mp4](https://github.com/yanchen184/sea-salt-paper-game/releases/download/vdd-2026-12-08/sea-salt-promo.mp4)（12-08 第 2 次錄） | 0:56 | 1920×1080 | pass |
| [sea-salt-acceptance-take1.mp4](https://github.com/yanchen184/sea-salt-paper-game/releases/download/vdd-2026-12-08/sea-salt-acceptance-take1.mp4) | 1:44 | 1920×1080 | pass |
| [sea-salt-promo-take1.mp4](https://github.com/yanchen184/sea-salt-paper-game/releases/download/vdd-2026-12-08/sea-salt-promo-take1.mp4) | 0:56 | 1920×1080 | pass（有一格換頁過渡畫面） |

逐格檢查（contact sheet 每秒一格）：

- 開頭雙方大廳正常，帳號名稱已模糊；從大廳進遊戲、開房、用房號加入。
- 第一局字幕與畫面動作一致（例：打出兩條魚 → 從牌庫多抽 1 張）。
- 結尾雙方畫面同一位贏家與同一比分：第 2 次錄玩家甲 42：30，第 1 次錄玩家乙 42：30。
- 12-21 版開頭在大廳點「海鹽與紙」卡片的開始遊戲；共 6 局，結尾雙方同為玩家乙 40：26。

2026-12-21 發布驗證：播放頁兩個網域（html.yanchen.app、html-yanchen-app.pages.dev）讀回與本機檔逐位元相同；Playwright 開播放頁，兩支影片都載入 vdd-2026-12-21 並播放 4 秒（長度 107.5 秒、56.5 秒，寬 1920）。

2026-12-08 發布驗證：播放頁 HTTP 200；兩支 mp4 的 Content-Length 與本機檔案大小一致；Playwright 開播放頁，兩支影片都能載入並播放約 4 秒、未停住。

待修清單：本輪錄影未發現遊戲缺陷。

未驗：聽覺（影片無音軌）、手機實機播放。
