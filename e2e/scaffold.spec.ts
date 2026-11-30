import { test, expect } from '@playwright/test'

test('scaffold renders', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Bloom' })).toBeVisible()
})
