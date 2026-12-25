import { expect, test } from '@playwright/test'

test('three missed cards make their topic weak on the map and on the home page', async ({ page }) => {
  await page.goto('/#/review/sample-cs-note-4')
  for (let missed = 0; missed < 3; missed++) {
    await page.getByRole('button', { name: 'Show answer' }).click()
    await page.getByRole('button', { name: /^Again/ }).click()
    await page.getByRole('button', { name: /^Didn't know/ }).click()
    await page.getByRole('button', { name: 'Next card' }).click()
  }

  await page.goto('/#/map/sample-cs')
  const weakest = page.getByRole('region', { name: 'Topics, weakest first' }).getByRole('listitem').first()
  await expect(weakest).toContainText('Weak: 0% Good')
  const fitsSideways = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
  expect(fitsSideways).toBe(true)
  await expect(page.getByRole('link', { name: 'Review these' })).toHaveAttribute('href', '#/review/sample-cs-note-4')

  await page.goto('/#/')
  await expect(page.getByRole('region', { name: 'Weakest topics' })).toContainText('Weak: 0% Good')

  await page.goto('/#/map/sample-cs')
  await page.locator('.bubble').first().click()
  await expect(page).toHaveURL(/#\/note\//)
})
