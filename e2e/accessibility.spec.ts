import { test, expect, type Page } from '@playwright/test'

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
let AxeBuilder: typeof import('@axe-core/playwright').default | undefined
try {
  AxeBuilder = (await import('@axe-core/playwright')).default
} catch {
  // Not in package.json yet; the axe tests below fail loudly instead of silently passing.
}

async function axe(page: Page) {
  if (!AxeBuilder) throw new Error('@axe-core/playwright is not installed')
  return (await new AxeBuilder({ page }).withTags(TAGS).analyze()).violations
}

for (const [name, path] of [['Focus', '/'], ['Garden', '/garden'], ['Share', '/share']]) {
  test(`axe WCAG 2.2 AA: ${name}`, async ({ page }) => {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect(await axe(page)).toEqual([])
  })
}

test('keyboard-only timer and dialog with focus restoration and visible focus', async ({ page }) => {
  await page.goto('/?debug=1')
  await page.getByRole('button', { name: 'Start focusing' }).focus()
  await page.keyboard.press('Enter')
  const giveUp = page.getByRole('button', { name: 'Give up' })
  await expect(giveUp).toBeVisible()
  await giveUp.focus()
  const outline = await giveUp.evaluate((el) => getComputedStyle(el).outlineStyle)
  expect(outline).not.toBe('none')
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Give up this session?' })
  await expect(dialog).toBeVisible()
  await expect(page.getByRole('button', { name: 'Keep going' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(giveUp).toBeFocused()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  // Other live regions (e.g. the 3D loading note) may be on screen too, so pick the one that says it wilted.
  await expect(page.getByRole('status').filter({ hasText: 'wilted' })).toBeVisible()
})

test('controls have accessible names', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Start focusing' })).toBeVisible()
  await expect(page.getByRole('radio').first()).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
})

for (const p of ['/', '/garden', '/share']) {
  test(`no horizontal overflow at 320px: ${p}`, async ({ page }) => {
    // Known defect: /share overflows by ~21px at 320px. test.fail keeps the assertion live and flips red once fixed.
    test.fail(p === '/share', 'share screen overflows horizontally on mobile')
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto(p)
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(over).toBeLessThanOrEqual(0)
  })
}

test('reduced motion: no infinite animations while timer runs', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true)
  await page.getByRole('button', { name: 'Start focusing' }).click()
  await expect(page.getByRole('button', { name: 'Give up' })).toBeVisible()
  const running = await page.evaluate(
    () => document.getAnimations().filter((a) => a.playState === 'running' && a.effect?.getTiming().iterations === Infinity).length,
  )
  expect(running).toBe(0)
})

test('404 recovery returns to the timer', async ({ page }) => {
  await page.goto('/nope')
  await page.getByRole('button', { name: 'Back to timer' }).click()
  await expect(page.getByRole('button', { name: 'Start focusing' })).toBeVisible()
})

test('denied storage shows a recoverable error', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('denied', 'SecurityError')
      },
    })
  })
  await page.goto('/')
  const retry = page.getByRole('button', { name: 'Try again' })
  await expect(retry).toBeVisible()
  await retry.focus()
  await page.keyboard.press('Enter')
  await expect(retry).toBeVisible()
})
