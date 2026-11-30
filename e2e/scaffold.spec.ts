import { test, expect } from '@playwright/test'

// The first screen a new visitor lands on: one obvious primary action.
test('first screen shows the primary action', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: /start focusing/i })).toBeVisible()
})
