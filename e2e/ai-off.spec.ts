import { expect, test } from '@playwright/test'

/** The demo must survive a dead AI: this turns every AI off and blocks the server. */
test('the sample vaults work with no AI at all', async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort())
  await page.goto('/#/settings')
  await page.getByRole('radio', { name: /^None/ }).check()

  await page.goto('/#/note/sample-cs-note-4')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.getByRole('link', { name: 'Review these 5 cards' }).click()
  await page.getByRole('button', { name: 'Show answer' }).click()
  await page.getByRole('button', { name: /^Again/ }).click()
  await expect(page.getByText('Why did you miss it?')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Explain my mistake' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Next card' }).click()
  await expect(page.getByText('5 left')).toBeVisible()

  await page.goto('/#/map')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.goto('/#/export')
  await expect(page.getByRole('button', { name: 'Download vault' })).toBeEnabled()
  await page.goto('/#/add')
  await expect(page.getByText(/needs a bigger AI/)).toBeVisible()
})
