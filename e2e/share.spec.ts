import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const PREVIEW = 'Preview of your garden card'

const sessions = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `fx-${i}`, minutes: 25, startedAt: 1_700_000_000_000 + i * 3_600_000,
    finishedAt: 1_700_000_000_000 + i * 3_600_000 + 1_500_000, seed: 1000 + i * 37,
  }))

async function seed(page: Page, n: number) {
  await page.addInitScript((list) => {
    if (!localStorage.getItem('bloom:sessions'))
      localStorage.setItem('bloom:sessions', JSON.stringify({ version: 1, sessions: list }))
  }, sessions(n))
}

async function openShare(page: Page) {
  await page.getByRole('link', { name: 'Garden' }).click()
  await page.getByRole('button', { name: 'Share my garden' }).click()
  await expect(page.getByRole('img', { name: PREVIEW })).toBeVisible({ timeout: 15_000 })
}

/** Checks the PNG signature and decodes it in the browser; compares with the IHDR size. */
async function inspect(page: Page, bytes: number[]) {
  const dv = new DataView(new Uint8Array(bytes).buffer)
  const decoded = await page.evaluate(async (b) => {
    const bmp = await createImageBitmap(new Blob([new Uint8Array(b)], { type: 'image/png' }))
    return { w: bmp.width, h: bmp.height }
  }, bytes)
  return { sig: SIG.every((b, i) => bytes[i] === b), ihdr: { w: dv.getUint32(16), h: dv.getUint32(20) }, decoded }
}

async function download(page: Page, path: string) {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download PNG' }).click()])
  expect(dl.suggestedFilename()).toBe('bloom-garden.png')
  await dl.saveAs(path)
  return [...(await readFile(path))]
}

test('real export: earns a debug plant, previews and downloads a decodable PNG', async ({ page }, info) => {
  await page.goto('/?debug=1')
  await page.getByLabel('1 min (debug)').check()
  await page.getByRole('button', { name: 'Start focusing' }).click()
  await expect(page.getByRole('listitem', { name: /Plant, .* · 1 min/ })).toHaveCount(1, { timeout: 15_000 })
  await openShare(page)
  await expect(page.getByLabel('Garden card').getByText('Total focus: 1 min')).toHaveCount(1)

  const path = info.outputPath('bloom-garden.png')
  const bytes = await download(page, path)
  await info.attach('bloom-garden.png', { path, contentType: 'image/png' })
  const r = await inspect(page, bytes)
  console.log(`downloaded PNG: ${bytes.length} bytes, ${r.decoded.w}x${r.decoded.h}`)
  expect(r.sig).toBe(true)
  expect(r.decoded.w).toBeGreaterThan(0)
  expect(r.decoded.h).toBeGreaterThan(0)
  expect(r.decoded).toEqual(r.ihdr)
})

test('real export: card holds every plant of a larger garden', async ({ page }, info) => {
  await seed(page, 12)
  await page.goto('/garden')
  await openShare(page)
  const card = page.getByLabel('Garden card')
  await expect(card.getByRole('listitem')).toHaveCount(12)
  await expect(card.getByText('Total focus: 300 min')).toHaveCount(1)
  const box = await card.evaluate((node) => {
    const el = node as HTMLElement
    return {
      w: Math.max(el.scrollWidth, el.offsetWidth), h: Math.max(el.scrollHeight, el.offsetHeight),
      lastBottom: Math.max(...[...el.querySelectorAll('li')].map((li) => li.getBoundingClientRect().bottom)) - el.getBoundingClientRect().top,
    }
  })
  expect(box.h).toBeGreaterThanOrEqual(box.lastBottom)

  const r = await inspect(page, await download(page, info.outputPath('full-garden.png')))
  console.log(`full garden PNG: 12 plants, card ${box.w}x${box.h}, PNG ${r.decoded.w}x${r.decoded.h}`)
  expect(r.sig).toBe(true)
  expect(r.decoded.w).toBeGreaterThanOrEqual(box.w)
  expect(r.decoded.h).toBeGreaterThanOrEqual(box.h)
})

test('real clipboard copy writes the rendered PNG (chromium permissions)', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'clipboard permissions are chromium-only')
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await seed(page, 3)
  await page.goto('/share')
  await expect(page.getByRole('img', { name: PREVIEW })).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: 'Copy image' }).click()
  await expect(page.getByText('Copied to clipboard.')).toBeVisible()
  const bytes = await page.evaluate(async () => {
    const [item] = await navigator.clipboard.read()
    return [...new Uint8Array(await (await item.getType('image/png')).arrayBuffer())]
  })
  const r = await inspect(page, bytes)
  expect(r.sig).toBe(true)
  expect(r.decoded.w).toBeGreaterThan(0)
})

test('clipboard boundary (stubbed ClipboardItem; the PNG itself is really rendered)', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>
    w.ClipboardItem = class { constructor(public items: Record<string, Blob>) {} }
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { write: async (items: { items: Record<string, Blob> }[]) => { w.__clip = items[0].items['image/png'] } },
    })
  })
  await seed(page, 2)
  await page.goto('/share')
  await expect(page.getByRole('img', { name: PREVIEW })).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: 'Copy image' }).click()
  await expect(page.getByText('Copied to clipboard.')).toBeVisible()
  const head = await page.evaluate(async () => {
    const b = (window as unknown as { __clip: Blob }).__clip
    return { type: b.type, size: b.size, bytes: [...new Uint8Array(await b.arrayBuffer()).slice(0, 8)] }
  })
  expect(head.type).toBe('image/png')
  expect(head.size).toBeGreaterThan(0)
  expect(head.bytes).toEqual(SIG)
})

test('unavailable clipboard shows download-instead feedback', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'ClipboardItem', { configurable: true, value: undefined })
  })
  await seed(page, 1)
  await page.goto('/share')
  await expect(page.getByRole('img', { name: PREVIEW })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByText('Copying is not available in this browser. Use Download instead.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copy image' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Download PNG' })).toBeEnabled()
})
