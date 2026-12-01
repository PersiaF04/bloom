import { test, expect } from '@playwright/test'

test.describe('focus flow', () => {
  test('first run shows sample garden and default length', async ({ page }) => {
    await page.goto('/garden')
    await expect(page.getByRole('note')).toContainText('Demo garden')
    await expect(page.getByRole('listitem')).toHaveCount(3)
    await expect(page.getByLabel('Garden stats')).toContainText('Sessions0')
    await page.getByRole('link', { name: 'Timer' }).click()
    await expect(page.getByRole('radio', { name: /^25 min/ })).toBeChecked()
  })

  test('completed session earns a plant that survives reload', async ({ page }, info) => {
    await page.goto('/?debug=1')
    await page.getByRole('radio', { name: /^1 min/ }).check()
    await page.getByRole('button', { name: 'Start focusing' }).click()
    // The lazy 3D garden's loading note is also role=status while it streams in; target the timer's.
    const timerStatus = page.getByRole('status').filter({ hasNotText: 'Growing your 3D garden' })
    await expect(timerStatus).toContainText('left')
    await expect(timerStatus).toContainText('Well done', { timeout: 15_000 })
    await page.screenshot({ path: info.outputPath('completion.png') })

    await page.getByRole('link', { name: 'Garden' }).click()
    await expect(page.getByRole('note')).toHaveCount(0)
    await expect(page.getByRole('listitem')).toHaveCount(1)
    await expect(page.getByLabel('Garden stats')).toContainText('Sessions1')
    await expect(page.getByLabel('Garden stats')).toContainText('Total focus1 min')

    await page.reload()
    await expect(page.getByRole('listitem')).toHaveCount(1)
    await expect(page.getByLabel('Garden stats')).toContainText('Sessions1')
    await expect(page.getByLabel('Garden stats')).toContainText('Total focus1 min')
    await page.screenshot({ path: info.outputPath('reload-persistence.png') })
  })

  test('confirmed give-up wilts the seedling and earns nothing', async ({ page }, info) => {
    await page.goto('/?debug=1')
    // 15 debug-minutes (15 s): the give-up/keep-going round trip must not race a 1 s session under software WebGL.
    await page.getByRole('radio', { name: /^15 min/ }).check()
    await page.getByRole('button', { name: 'Start focusing' }).click()
    await page.getByRole('button', { name: 'Give up' }).click()
    await page.getByRole('button', { name: 'Keep going' }).click()
    await expect(page.getByRole('status')).toContainText('left')
    await page.getByRole('button', { name: 'Give up' }).click()
    await page.getByRole('button', { name: 'Yes, give up' }).click()
    await expect(page.getByRole('status')).toContainText('wilted')
    await page.screenshot({ path: info.outputPath('wilt.png') })

    await page.getByRole('link', { name: 'Garden' }).click()
    await expect(page.getByRole('note')).toBeVisible()
    await expect(page.getByLabel('Garden stats')).toContainText('Sessions0')
  })
})
