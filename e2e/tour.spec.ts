import { test, expect, type Page } from '@playwright/test'

/** Every visible floating HUD panel the coach card must stay clear of. */
const PANELS = ['.ws-top', '.ws-side', '.ws-tray', '.ws-replay', '.ws-toast', '.ws-stage .gv-toggle', '.ws-field > .ws-sample']

async function overlaps(page: Page) {
  return page.evaluate((sels) => {
    const coach = document.querySelector('[data-testid="coach-mark"]')!.getBoundingClientRect()
    const hits: string[] = []
    for (const s of sels) for (const el of document.querySelectorAll(s)) {
      const r = el.getBoundingClientRect()
      if (r.width < 1 || r.height < 1 || getComputedStyle(el).visibility === 'hidden') continue
      const x = Math.min(coach.right, r.right) - Math.max(coach.left, r.left), y = Math.min(coach.bottom, r.bottom) - Math.max(coach.top, r.top)
      if (x > 0.5 && y > 0.5) hits.push(`${s} (${Math.round(x)}x${Math.round(y)} px)`)
    }
    return hits
  }, PANELS)
}

for (const [name, viewport] of [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]] as const) {
  test(`the tour's coach card never covers another HUD panel on ${name}`, async ({ page }, info) => {
    await page.setViewportSize(viewport)
    await page.addInitScript(() => { Date.prototype.getHours = () => 12; Date.prototype.getMinutes = () => 0 })
    await page.goto('/')
    await expect(page.locator('[data-testid="world"][data-ready="true"]')).toHaveCount(1, { timeout: 30_000 })
    const coach = page.getByTestId('coach-mark')
    for (const step of [1, 2, 3]) {
      await expect(coach).toContainText(`Step ${step} of 3`)
      await page.waitForTimeout(300) // let the log settle below the card
      expect(await overlaps(page), `step ${step}`).toEqual([])
      if (step === 1) await page.screenshot({ path: info.outputPath(`${name}.png`) })
      if (step < 3) await coach.getByRole('button', { name: 'Next' }).click()
    }
    await coach.getByRole('button', { name: 'Done' }).click()
    await expect(coach).toHaveCount(0)
  })
}
