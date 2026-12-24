import { expect, test } from '@playwright/test'

test('a missed card makes its topic weak on the map and on the home page', async ({ page }) => {
  await page.goto('/#/review/sample-cs-note-4')
  await page.getByRole('button', { name: 'Show answer' }).click()
  await page.getByRole('button', { name: /^Again/ }).click()
  await page.getByRole('button', { name: /^Didn't know/ }).click()

  await page.goto('/#/map/sample-cs')
  const weakest = page.getByRole('region', { name: 'Topics, weakest first' }).getByRole('listitem').first()
  await expect(weakest).toContainText('0% weak')
  const fitsSideways = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
  expect(fitsSideways).toBe(true)
  await expect(page.getByRole('link', { name: 'Review these' })).toHaveAttribute('href', '#/review/sample-cs-note-4')

  await page.goto('/#/')
  await expect(page.getByRole('region', { name: 'Weakest topics' })).toContainText('0% weak')

  await page.goto('/#/map/sample-cs')
  await page.locator('.bubble').first().click()
  await expect(page).toHaveURL(/#\/note\//)
})
