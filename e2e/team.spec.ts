import { test, expect, type Page } from '@playwright/test'

/** The team API, mocked: one new island with two teammates who already grew a few plants. */
async function mockTeamApi(page: Page) {
  const at = Date.now() - 5 * 864e5 // five days ago, so the plants have grown
  const members = [{ id: 'm-me', displayName: 'Persia', joinedAt: at }, { id: 'm-sam', displayName: 'Sam', joinedAt: at }, { id: 'm-ana', displayName: 'Ana', joinedAt: at }]
  const plants = [['m-sam', 'Sam', 50], ['m-sam', 'Sam', 25], ['m-ana', 'Ana', 25], ['m-ana', 'Ana', 15], ['m-ana', 'Ana', 50]]
    .map(([memberId, displayName, minutes], i) => ({ memberId, displayName, sessionId: `s${i}`, minutes, species: 'bush', hue: 40 * i, at: at + i * 60_000 }))
  await page.route('**/api/team', (r) => r.fulfill({ json: { code: 'fern42' } }))
  await page.route('**/api/team/fern42/join', (r) => r.fulfill({ json: { memberId: 'm-me', secret: 'test-secret' } }))
  await page.route('**/api/team/fern42/plants?*', (r) => r.fulfill({ json: { members, plants, cursor: plants.length, more: false } }))
}

test('create a team island, share the code, and switch the world to the team view', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.addInitScript(() => { localStorage.setItem('bloom:tour-dismissed', '1'); Date.prototype.getHours = () => 12; Date.prototype.getMinutes = () => 0 })
  await mockTeamApi(page)
  await page.goto('/')
  await expect(page.locator('[data-testid="world"][data-ready="true"]')).toHaveCount(1, { timeout: 30_000 })
  await page.getByRole('button', { name: 'Team island' }).click()
  const dialog = page.getByRole('dialog', { name: 'Team island' })
  await dialog.getByLabel('Your name').fill('Persia')
  await dialog.getByRole('button', { name: 'Create a team island' }).click()
  await expect(dialog).toContainText('fern42')
  await expect(dialog.getByRole('listitem').filter({ hasText: 'Sam' })).toHaveCount(1)
  await page.screenshot({ path: info.outputPath('team-dialog.png') })
  await dialog.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Team', exact: true }).click()
  await expect(page.getByTestId('world-screen')).toHaveAttribute('data-team', '')
  await expect(page.getByRole('button', { name: 'Team', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.waitForTimeout(1500) // let the plants drop in before the picture
  await expect(page.getByRole('status', { name: 'Team updates' }).getByRole('listitem')).toHaveCount(0) // history never toasts
  await page.screenshot({ path: info.outputPath('team-island.png') })
})
