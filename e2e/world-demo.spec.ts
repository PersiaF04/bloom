import { test, expect, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { worldSessions, worldAttempts, FIXTURE_NOW } from '../src/world/fixtures'

/** Real-app capture: screenshots + canvas frames of the 60-session time-lapse. Run: npm run test:e2e -- e2e/world-demo.spec.ts */
const OUT = 'docs/architecture/demo'
export const FRAMES = 'test-results/demo-frames'
const FRAME_COUNT = 24

async function open(page: Page) {
  await page.clock.setFixedTime(FIXTURE_NOW)
  await page.addInitScript(([s, a]) => {
    localStorage.setItem('bloom:sessions', JSON.stringify({ version: 1, sessions: s }))
    localStorage.setItem('bloom:abandoned', JSON.stringify({ version: 1, attempts: a }))
    localStorage.setItem('bloom:tour-dismissed', 'true')
  }, [worldSessions(60), worldAttempts(60)] as const)
  await page.goto('/')
  await expect(page.getByTestId('world')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
  await page.waitForTimeout(1500) // let grow animations settle
}

test('desktop screenshots and time-lapse frames from the real canvas', async ({ page }) => {
  test.setTimeout(180_000)
  await mkdir(FRAMES, { recursive: true })
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page)
  await page.screenshot({ path: `${OUT}/world-desktop.png` })

  const world = page.getByTestId('world')
  const box = (await world.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.wheel(0, -600)
  await page.waitForTimeout(1200)
  await page.screenshot({ path: `${OUT}/world-zoomed.png` })
  await page.getByTestId('world-home').click()
  await page.waitForTimeout(1200)

  // Time-lapse: start replay, then grab the actual canvas pixels on a fixed cadence.
  const replay = page.getByTestId('world-replay')
  await replay.getByRole('button', { name: /play|replay/i }).first().click()
  for (let i = 0; i < FRAME_COUNT; i++) {
    await world.screenshot({ path: `${FRAMES}/frame-${String(i).padStart(3, '0')}.png` })
    await page.waitForTimeout(250)
  }
  await page.screenshot({ path: `${OUT}/world-timelapse.png` })
})

test('mobile screenshot from the real app', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
  const page = await ctx.newPage()
  await open(page)
  await page.screenshot({ path: `${OUT}/world-mobile.png` })
  await ctx.close()
})
