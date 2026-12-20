import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { disableAnimations, playToGameOver } from './play'

// 正式站驗收：兩個既有大廳帳號從 game.yanchen.app 登入、點海鹽與紙卡片進場。
// 用法：LIVE_ACCOUNTS_FILE=<帳號檔> npx playwright test --config playwright.prod.config.ts
const LOBBY = 'https://game.yanchen.app'
const GAME = 'https://salt.yanchen.app/'
const OUT = process.env.LIVE_SHOTS_DIR ?? 'node_modules/.tmp/prod'
const GAME_DEADLINE = 45 * 60_000

interface Account {
  email: string
  password: string
  name?: string
}

interface ErrorLog {
  consoleErrors: string[]
  pageErrors: string[]
  failedRequests: string[]
  abortedRequests: string[]
}

interface Player {
  label: 'A' | 'B'
  size: '1440' | '390'
  context: BrowserContext
  game: Page
  log: ErrorLog
}

function accounts(): Account[] {
  const file = process.env.LIVE_ACCOUNTS_FILE
  if (!file) throw new Error('需要環境變數 LIVE_ACCOUNTS_FILE')
  return Object.values(JSON.parse(readFileSync(file, 'utf8')) as Record<string, Account>).slice(0, 2)
}

/** 帳號名稱換成「玩家 A／B」，登入欄位模糊；在每個頁面載入前注入 */
function maskScript(aliases: Array<[string, string]>): void {
  const pairs = aliases.filter(([name]) => name)
  const swap = (text: string): string => pairs.reduce((s, [name, alias]) => s.split(name).join(alias), text)
  const fix = (node: Node): void => {
    if (node.nodeType === Node.TEXT_NODE) {
      const next = swap(node.nodeValue ?? '')
      if (next !== node.nodeValue) node.nodeValue = next
      return
    }
    if (node instanceof HTMLInputElement && pairs.some(([name]) => node.value.includes(name))) node.style.filter = 'blur(7px)'
    if (node.nodeType !== Node.ELEMENT_NODE) return
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) fix(n)
  }
  const start = (): void => {
    fix(document.documentElement)
    new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === 'characterData') fix(r.target)
        else r.addedNodes.forEach(fix)
      }
    }).observe(document.documentElement, { subtree: true, childList: true, characterData: true })
    const style = document.createElement('style')
    style.textContent = 'input[type=email],input[name=email],input[type=password],input[name=password]{filter:blur(6px)!important}'
    document.head.appendChild(style)
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start)
  else start()
}

function watch(page: Page, log: ErrorLog): void {
  const host = (): string => {
    try {
      return new URL(page.url()).host
    } catch {
      return '?'
    }
  }
  page.on('console', (m) => {
    if (m.type() === 'error') log.consoleErrors.push(`[${host()}] ${m.text().slice(0, 300)}`)
  })
  page.on('pageerror', (e) => log.pageErrors.push(`[${host()}] ${String(e).slice(0, 300)}`))
  // 換頁時瀏覽器取消還在載的請求（ERR_ABORTED／NS_BINDING_ABORTED／cancelled）分開記
  page.on('requestfailed', (r) => {
    const reason = r.failure()?.errorText ?? ''
    const bucket = /ABORTED|cancelled/i.test(reason) ? log.abortedRequests : log.failedRequests
    bucket.push(`${reason} ${r.url().split('?')[0]}`)
  })
  page.on('response', (r) => {
    if (r.status() >= 400) log.failedRequests.push(`${r.status()} ${r.url().split('?')[0]}`)
  })
}

/** 大廳登入 → 點海鹽與紙卡片 → 回到遊戲首頁（上一輪若留在房間就先離開） */
async function enter(browser: Browser, browserName: string, label: 'A' | 'B', all: Account[]): Promise<Player> {
  const size = label === 'A' ? '1440' : '390'
  const viewport = size === '1440' ? { width: 1440, height: 900 } : { width: 390, height: 844 }
  const mobile = size === '390' ? (browserName === 'firefox' ? { hasTouch: true } : { isMobile: true, hasTouch: true, deviceScaleFactor: 2 }) : {}
  const context = await browser.newContext({ viewport, ...mobile, locale: 'zh-TW' })
  await context.addInitScript(maskScript, all.map((a, i): [string, string] => [a.name ?? '', `玩家 ${i === 0 ? 'A' : 'B'}`]))
  const log: ErrorLog = { consoleErrors: [], pageErrors: [], failedRequests: [], abortedRequests: [] }
  const lobby = await context.newPage()
  watch(lobby, log)
  const account = all[label === 'A' ? 0 : 1]

  await lobby.goto(`${LOBBY}/`)
  await lobby.locator('a[href^="/login"]:visible').first().click()
  const form = lobby.locator('#form-login')
  await form.locator('input[name=email]').fill(account.email)
  await form.locator('input[name=password]').fill(account.password)
  await form.locator('button[type=submit]').click()
  await lobby.waitForURL((u) => !u.pathname.startsWith('/login'))

  const card = lobby.locator(`a[href="${GAME}"]:visible`).first()
  await expect(card).toBeVisible()
  const popup = context.waitForEvent('page', { timeout: 10_000 }).catch(() => null)
  await card.click()
  const game = (await popup) ?? lobby
  if (game !== lobby) watch(game, log)
  game.on('dialog', (d) => void d.accept().catch(() => undefined))
  await game.waitForURL((u) => u.origin === new URL(GAME).origin)

  const home = game.getByTestId('nickname')
  const leave = game.getByRole('button', { name: /^(離開房間|離開)$/ })
  await home.or(leave.first()).first().waitFor({ timeout: 30_000 })
  for (let i = 0; i < 5 && !(await home.isVisible()); i += 1) {
    await leave.first().click({ timeout: 5_000 }).catch(() => undefined)
    await home.waitFor({ timeout: 5_000 }).catch(() => undefined)
  }
  await expect(home).toBeVisible()
  await disableAnimations(game)
  return { label, size, context, game, log }
}

async function shot(p: Player, browserName: string, name: string): Promise<void> {
  mkdirSync(OUT, { recursive: true })
  await p.game.screenshot({ path: `${OUT}/${browserName}-${p.size}-${name}.png` })
}

/** 結算：每個視角都看到同一位勝利者，沒有人看到「勝利」字樣（標題寫「X 獲勝」） */
async function checkResult(players: Player[]): Promise<string> {
  const winners: string[] = []
  for (const p of players) {
    await expect(p.game.getByTestId('game-status')).toHaveText('遊戲已結束')
    await expect(p.game.getByTestId('winner')).toHaveText(/獲勝|遊戲結束/)
    winners.push(((await p.game.getByTestId('winner').textContent()) ?? '').trim())
  }
  expect(new Set(winners).size, '各視角的勝利者一致').toBe(1)
  return winners[0]
}

const results: Record<string, unknown> = {}

test.afterAll(async ({ browserName }) => {
  mkdirSync(OUT, { recursive: true })
  writeFileSync(`${OUT}/${browserName}-report.json`, JSON.stringify(results, null, 2))
})

test('[S4-4] 兩個大廳帳號從大廳卡片進場（1440＋390），同房打到結算', async ({ browser, browserName }) => {
  const all = accounts()
  const host = await enter(browser, browserName, 'A', all)
  const guest = await enter(browser, browserName, 'B', all)
  await shot(host, browserName, 'online-home')
  await shot(guest, browserName, 'online-home')

  await host.game.getByTestId('nickname').fill('玩家A')
  await host.game.getByTestId('create-room').click()
  const code = (await host.game.getByTestId('lobby-code').textContent()) ?? ''
  expect(code).toMatch(/^[A-Z2-9]{4}$/)
  await guest.game.getByTestId('nickname').fill('玩家B')
  await guest.game.getByTestId('room-code').fill(code)
  await guest.game.getByTestId('join-room').click()
  await expect(guest.game.getByTestId('lobby-code')).toHaveText(code)
  await host.game.getByTestId('start-game').click()
  for (const p of [host, guest]) await expect(p.game.getByTestId('game-status')).toHaveText('遊戲進行中')
  await shot(host, browserName, 'online-game')
  await shot(guest, browserName, 'online-game')

  const rounds = await playToGameOver([host.game, guest.game], GAME_DEADLINE)
  await expect(guest.game.getByTestId('game-over')).toBeVisible()
  const winner = await checkResult([host, guest])
  await shot(host, browserName, 'online-result')
  await shot(guest, browserName, 'online-result')

  const commit = await host.game.locator('meta[name="commit"]').getAttribute('content')
  results.online = { commit, rounds, winner: winner.replace(/玩家.?/, '玩家'), host: host.log, guest: guest.log }
  for (const p of [host, guest]) {
    expect(p.log.pageErrors, `${p.size} pageerror`).toEqual([])
    expect(p.log.consoleErrors.filter((e) => e.includes('salt.yanchen.app')), `${p.size} 遊戲頁 console error`).toEqual([])
    expect(p.log.failedRequests.filter((e) => e.includes('salt.yanchen.app')), `${p.size} 遊戲頁失敗請求`).toEqual([])
  }
})

test('[S4-5] 從大廳卡片進場，1440 與 390 各開單人配 1 個 AI 打到結算', async ({ browser, browserName }) => {
  const all = accounts()
  const players = [await enter(browser, browserName, 'A', all), await enter(browser, browserName, 'B', all)]
  const solo: Record<string, unknown> = {}
  await Promise.all(
    players.map(async (p) => {
      await p.game.getByTestId('nickname').fill(`玩家${p.label}`)
      await p.game.getByTestId('solo-1').click()
      await expect(p.game.getByTestId('game-status')).toHaveText('遊戲進行中')
      await shot(p, browserName, 'solo-game')
      const rounds = await playToGameOver([p.game], GAME_DEADLINE)
      const winner = await checkResult([p])
      await shot(p, browserName, 'solo-result')
      solo[p.size] = { rounds, winner: winner.replace(/玩家.?/, '玩家'), log: p.log }
    }),
  )
  results.solo = solo
  for (const p of players) {
    expect(p.log.pageErrors, `${p.size} pageerror`).toEqual([])
    expect(p.log.consoleErrors.filter((e) => e.includes('salt.yanchen.app')), `${p.size} 遊戲頁 console error`).toEqual([])
    expect(p.log.failedRequests.filter((e) => e.includes('salt.yanchen.app')), `${p.size} 遊戲頁失敗請求`).toEqual([])
  }
})
