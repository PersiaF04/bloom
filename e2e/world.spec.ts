import { test, expect, type Page } from '@playwright/test'

/** Decodes a screenshot of the world canvas in the page and measures it: distinct colours and the share of
 *  grass-green pixels (green clearly above red and blue), so a blank or single-colour canvas fails. */
async function pixels(page: Page) {
  // Measure the free band the camera frames the island into (#93/#95): the canvas minus what the floating HUD
  // covers (top bar, seed tray, and an open side log column), so HUD layout changes can't dilute the check.
  const band = await page.evaluate(() => {
    const c = document.querySelector('[data-testid="world"] canvas')!.getBoundingClientRect()
    const r = (s: string) => { const e = document.querySelector(s); const b = e?.getBoundingClientRect(); return b && b.width > 1 && b.height > 1 ? b : null }
    const top = r('.ws-top'), tray = r('.ws-tray'), side = r('.ws-side')
    const y0 = Math.max(c.top, top ? top.bottom : c.top), y1 = Math.min(c.bottom, tray ? tray.top : c.bottom)
    const column = side && side.height > c.height * 0.4 && side.left > c.left + c.width / 2
    const x1 = Math.min(c.right, column ? side!.left : c.right)
    return { x: c.left, y: y0, width: Math.max(1, x1 - c.left), height: Math.max(1, y1 - y0) }
  })
  const png = [...(await page.screenshot({ clip: band }))]
  return page.evaluate(async (bytes) => {
    const bmp = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/png' }))
    const c = new OffscreenCanvas(bmp.width, bmp.height), ctx = c.getContext('2d')!
    ctx.drawImage(bmp, 0, 0)
    const d = ctx.getImageData(0, 0, bmp.width, bmp.height).data
    const colours = new Set<number>()
    let green = 0
    for (let i = 0; i < d.length; i += 16) { // every 4th pixel is plenty
      colours.add((d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | (d[i + 2] >> 4))
      if (d[i + 1] > d[i] + 20 && d[i + 1] > d[i + 2] + 20) green++
    }
    return { w: bmp.width, h: bmp.height, colours: colours.size, green: green / (d.length / 16) }
  }, png)
}

const ready = (page: Page) => expect(page.locator('[data-testid="world"][data-ready="true"]')).toHaveCount(1, { timeout: 30_000 })

test.describe('3D world on /', () => {
  test('renders the island into a canvas with real, non-blank pixels', async ({ page }, info) => {
    // The atmosphere follows the local hour, so night lighting turns the grass olive; pin midday for a stable green check.
    await page.addInitScript(() => { Date.prototype.getHours = () => 12; Date.prototype.getMinutes = () => 0 })
    await page.goto('/')
    await ready(page)
    await expect(page.locator('canvas')).toHaveCount(1)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByRole('list', { name: 'Garden stats' })).toContainText('Sample garden')
    const p = await pixels(page)
    console.log(`world canvas ${p.w}x${p.h}: ${p.colours} colours, ${(p.green * 100).toFixed(1)}% grass`)
    expect(p.w).toBeGreaterThan(300)
    expect(p.colours).toBeGreaterThan(40)
    expect(p.green).toBeGreaterThan(0.1)
    await page.screenshot({ path: info.outputPath('world.png') })
  })

  test('a 1-min debug session started from the seed tray grows a plant in the world', async ({ page }, info) => {
    const errors: string[] = [] // the main flow must not throw (e.g. a drei <Html> portal torn down mid-commit)
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
    await page.goto('/?debug=1')
    await ready(page)
    await page.getByLabel('What are you working on?').fill('Write the intro')
    await page.getByRole('radio', { name: /^1 min/ }).check()
    await page.getByRole('button', { name: 'Start focusing' }).click()
    await expect(page.getByRole('status')).toContainText('Well done', { timeout: 15_000 })
    await expect(page.getByTestId('world-screen')).toHaveAttribute('data-status', 'done')
    const stats = page.getByRole('list', { name: 'Garden stats' })
    await expect(stats).toContainText('1 plant')
    await expect(stats).toContainText('1 min focused')
    await expect(stats).not.toContainText('Sample garden')
    await expect(page.getByRole('listitem', { name: /^Plant, .* · 1 min$/ })).toHaveCount(1)
    await expect(page.locator('canvas')).toHaveCount(1) // still the 3D world, not the fallback
    await page.screenshot({ path: info.outputPath('after-session.png') })
    await page.getByRole('link', { name: 'Garden' }).click()
    await page.goBack()
    await page.reload()
    await ready(page)
    await expect(stats).toContainText('1 plant')
    expect(errors).toEqual([])
  })

  for (const [name, viewport] of [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]] as const) {
    test(`keeps the island clear of the top bar on ${name} after a session`, async ({ page }, info) => {
      await page.setViewportSize(viewport)
      await page.goto('/?debug=1')
      await ready(page)
      await page.getByRole('radio', { name: /^1 min/ }).check()
      await page.getByRole('button', { name: 'Start focusing' }).click()
      await expect(page.getByTestId('world-screen')).toHaveAttribute('data-status', 'done', { timeout: 15_000 })
      await page.waitForTimeout(3500) // the camera glides home after the bloom
      await page.screenshot({ path: info.outputPath(`${name}.png`) })
      // The band the top bar covers: from the top of the page to the bottom of the header row.
      const bottoms = await page.locator('.ws-top').evaluateAll((els) =>
        els.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 1 && r.height > 1).map((r) => r.bottom))
      await page.addStyleTag({ content: '.ws-top { visibility: hidden !important }' })
      const png = [...(await page.screenshot({ clip: { x: 0, y: 0, width: viewport.width, height: Math.max(...bottoms) } }))]
      const green = await page.evaluate(async (bytes) => {
        const bmp = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/png' }))
        const c = new OffscreenCanvas(bmp.width, bmp.height), ctx = c.getContext('2d')!
        ctx.drawImage(bmp, 0, 0)
        const d = ctx.getImageData(0, 0, bmp.width, bmp.height).data
        let n = 0
        for (let i = 0; i < d.length; i += 4) if (d[i + 1] > d[i] + 20 && d[i + 1] > d[i + 2] + 20) n++
        return n / (d.length / 4)
      }, png)
      expect(green, 'share of island grass under the HUD').toBeLessThan(0.01)
    })
  }
})
