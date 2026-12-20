import { errors, type Page } from '@playwright/test'

const PAIR_KINDS = ['crab', 'boat', 'fish']

/** 線上測試驗的是對局流程，關掉動畫縮短整局時間 */
export async function disableAnimations(page: Page): Promise<void> {
  await page.getByTestId('anim-toggle').locator('input').uncheck()
}

export async function clickIfEnabled(page: Page, testId: string): Promise<boolean> {
  const button = page.getByTestId(testId).first()
  if ((await button.count()) === 0 || !(await button.isEnabled())) return false
  await button.click()
  return true
}

async function setSelected(page: Page, id: string, selected: boolean): Promise<void> {
  const card = page.locator(`[data-testid="hand-card"][data-card-id="${id}"]`)
  if ((await card.getAttribute('aria-pressed')) !== String(selected)) await card.click()
}

async function handIds(page: Page): Promise<string[]> {
  const cards = await page.getByTestId('hand-card').all()
  return Promise.all(cards.map(async (c) => (await c.getAttribute('data-card-id')) ?? ''))
}

/** 棄牌堆頂能和手牌湊成一對時拿那張 */
async function takePairingDiscard(page: Page): Promise<boolean> {
  const ids = await handIds(page)
  for (const pile of [0, 1]) {
    const top = page.getByTestId(`discard-top-${pile}`)
    if ((await top.count()) === 0) continue
    const kind = ((await top.getAttribute('data-card-id')) ?? '').split('-')[0]
    if (PAIR_KINDS.includes(kind) && ids.some((id) => id.startsWith(`${kind}-`)) && (await clickIfEnabled(page, `action-take-${pile}`))) return true
  }
  return false
}

async function playPair(page: Page): Promise<boolean> {
  const ids = await handIds(page)
  for (const kind of PAIR_KINDS) {
    const pair = ids.filter((id) => id.startsWith(`${kind}-`)).slice(0, 2)
    if (pair.length < 2) continue
    for (const id of pair) await setSelected(page, id, true)
    if (await clickIfEnabled(page, 'duo-crab-0')) return true
    if (await clickIfEnabled(page, 'duo-crab-1')) return true
    if (await clickIfEnabled(page, 'play-duo')) return true
    for (const id of pair) await setSelected(page, id, false)
  }
  return false
}

/** 動作逾時回傳 false，由主迴圈重新讀取畫面 */
export async function attempt(action: () => Promise<boolean>): Promise<boolean> {
  try {
    return await action()
  } catch (e) {
    if (e instanceof errors.TimeoutError) return false
    throw e
  }
}

/** 輪到這個頁面時做一個動作；沒有可做的動作回傳 false */
export async function act(page: Page): Promise<boolean> {
  if ((await page.getByTestId('drawn-choice').count()) > 0) {
    await page.getByTestId('drawn-card').first().click()
    return (await clickIfEnabled(page, 'discard-to-0')) || (await clickIfEnabled(page, 'discard-to-1'))
  }
  if ((await page.getByTestId('crab-pick').count()) > 0) {
    await page.getByTestId('crab-card').last().click()
    return true
  }
  if (await takePairingDiscard(page)) return true
  if (await clickIfEnabled(page, 'action-draw')) return true
  if ((await clickIfEnabled(page, 'action-take-0')) || (await clickIfEnabled(page, 'action-take-1'))) return true
  if (await clickIfEnabled(page, 'declare-stop')) return true
  if (await playPair(page)) return true
  return clickIfEnabled(page, 'end-turn')
}

/**
 * 輪流替輪到的頁面做動作，直到第一頁出現 game-over。
 * 第一頁負責按「開始下一局」；回傳打過的局數（next-round 按過的次數 + 1）。
 */
export async function playToGameOver(pages: Page[], deadlineMs: number): Promise<number> {
  const deadline = Date.now() + deadlineMs
  let rounds = 1
  while ((await pages[0].getByTestId('game-over').count()) === 0) {
    if (Date.now() > deadline) throw new Error('對局在時限內沒有結束')
    let acted = await attempt(() => clickIfEnabled(pages[0], 'next-round'))
    if (acted) rounds += 1
    for (const page of pages) {
      if (acted) break
      if (/^輪到你/.test((await page.getByTestId('turn-text').textContent()) ?? '')) acted = await attempt(() => act(page))
    }
    await pages[0].waitForTimeout(acted ? 150 : 400)
  }
  return rounds
}
