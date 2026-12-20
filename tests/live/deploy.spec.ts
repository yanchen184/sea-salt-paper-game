import { execSync } from 'node:child_process'
import { expect, test, createRoom, joinRoom, openHome } from '../e2e/helpers'
import { act, attempt, clickIfEnabled, disableAnimations } from './play'

function expectedSha(): string {
  return process.env.EXPECTED_SHA ?? execSync('git ls-remote origin refs/heads/main', { encoding: 'utf8' }).split(/\s/)[0]
}

test('[S4-1] 線上版本就是 main 的最新 commit，對局伺服器有回應', async ({ page, request }) => {
  await page.goto('./')
  await expect(page.locator('meta[name="commit"]')).toHaveAttribute('content', expectedSha())
  expect((await request.get('api/ws')).status()).toBe(426)
})

test('[S4-2] 兩個獨立瀏覽器 context 在線上網址完成一整局', async ({ browser }) => {
  const host = await openHome(browser)
  await disableAnimations(host)
  const code = await createRoom(host, '線上房主')
  const guest = await openHome(browser)
  await disableAnimations(guest)
  await joinRoom(guest, '線上客人', code)
  await expect(guest.getByTestId('lobby-code')).toHaveText(code)
  await host.getByTestId('start-game').click()
  for (const page of [host, guest]) await expect(page.getByTestId('game-status')).toHaveText('遊戲進行中')

  const deadline = Date.now() + 24 * 60_000
  while ((await host.getByTestId('game-over').count()) === 0) {
    expect(Date.now(), '對局在時限內沒有結束').toBeLessThan(deadline)
    let acted = await attempt(() => clickIfEnabled(host, 'next-round'))
    for (const page of [host, guest]) {
      if (acted) break
      if (/^輪到你/.test((await page.getByTestId('turn-text').textContent()) ?? '')) acted = await attempt(() => act(page))
    }
    await host.waitForTimeout(acted ? 150 : 400)
  }

  for (const page of [host, guest]) {
    await expect(page.getByTestId('game-status')).toHaveText('遊戲已結束')
    await expect(page.getByTestId('winner')).toHaveText(/獲勝/)
  }
  const shots = process.env.LIVE_SHOTS_DIR
  if (shots) {
    await host.screenshot({ path: `${shots}/s4-2-host-game-over.png` })
    await guest.screenshot({ path: `${shots}/s4-2-guest-game-over.png` })
  }
})

test('[S4-3] 一個瀏覽器在線上網址開單人遊戲配 1 個 AI，打完一整場', async ({ browser }) => {
  const page = await openHome(browser)
  await disableAnimations(page)
  await page.getByTestId('nickname').fill('線上單人')
  await page.getByTestId('solo-1').click()
  await expect(page.getByTestId('game-status')).toHaveText('遊戲進行中')

  const deadline = Date.now() + 24 * 60_000
  while ((await page.getByTestId('game-over').count()) === 0) {
    expect(Date.now(), '對局在時限內沒有結束').toBeLessThan(deadline)
    let acted = await attempt(() => clickIfEnabled(page, 'next-round'))
    if (!acted && /^輪到你/.test((await page.getByTestId('turn-text').textContent()) ?? '')) acted = await attempt(() => act(page))
    await page.waitForTimeout(acted ? 150 : 400)
  }

  await expect(page.getByTestId('game-status')).toHaveText('遊戲已結束')
  await expect(page.getByTestId('winner')).toHaveText(/獲勝/)
})
