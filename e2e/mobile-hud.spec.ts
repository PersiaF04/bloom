import { test, expect, type Page } from '@playwright/test'

/** The free band between everything floating at the top (bar, 2D/3D, log toggle, sample chip) and at the bottom
 *  (coach sheet, replay bar, seed tray), as a share of the viewport height. Hidden or empty panels don't count. */
async function band(page: Page) {
  return page.evaluate(() => {
    const boxes = (sels: string[]) => sels.flatMap((s) => [...document.querySelectorAll(s)]).map((e) => e.getBoundingClientRect()).filter((r) => r.width > 1 && r.height > 1)
    const top = Math.max(0, ...boxes(['.ws-top', '.ws-stage .gv-toggle', '.ws-side', '.ws-field > .ws-sample']).map((r) => r.bottom))
    const bottom = Math.min(innerHeight, ...boxes(['.ws-tray', '.ws-replay', '[data-testid="coach-mark"]']).map((r) => r.top))
    return (bottom - top) / innerHeight
  })
}

test('phone HUD leaves the island at least 40% of the screen, with and without the tour', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => { Date.prototype.getHours = () => 12; Date.prototype.getMinutes = () => 0 })
  await page.goto('/')
  await expect(page.locator('[data-testid="world"][data-ready="true"]')).toHaveCount(1, { timeout: 30_000 })
  await expect(page.getByTestId('coach-mark')).toBeVisible()
  await expect(page.getByRole('button', { name: /Session log/ })).toHaveAttribute('aria-expanded', 'false') // log closed by default
  const chips = await page.getByRole('list', { name: 'Garden stats' }).boundingBox()
  expect(chips!.height, 'stats fit one chip row').toBeLessThan(48)
  const withTour = await band(page)
  console.log(`island band with tour: ${(withTour * 100).toFixed(1)}%`)
  expect(withTour).toBeGreaterThanOrEqual(0.4)
  await page.screenshot({ path: info.outputPath('mobile-tour.png') })
  await page.getByTestId('coach-mark').getByRole('button', { name: 'Skip' }).click()
  const without = await band(page)
  console.log(`island band without tour: ${(without * 100).toFixed(1)}%`)
  expect(without).toBeGreaterThanOrEqual(0.4)
  // Tools live in a menu: hidden until opened, closed again once a tool is picked.
  await expect(page.getByRole('button', { name: 'Settings' })).toBeHidden()
  await page.getByRole('button', { name: 'Menu' }).click()
  await expect(page.getByRole('button', { name: 'Home view' })).toBeVisible()
  const home = await page.getByRole('button', { name: 'Home view' }).boundingBox()
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.textContent, { x: home!.x + home!.width / 2, y: home!.y + home!.height / 2 })).toBe('Home view')
  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(page.getByTestId('settings-panel')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Menu' })).toHaveAttribute('aria-expanded', 'false')
})

test('desktop keeps the tools in the top bar, with no menu button', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Settings' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Menu' })).toBeHidden()
})
