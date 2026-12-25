import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

test('correct a paragraph and its card, and export the corrected text', async ({ page }) => {
  await page.goto('/#/note/sample-cs-note-4')
  await page.getByRole('button', { name: 'Edit this paragraph' }).first().click()
  await page.getByRole('textbox', { name: 'Paragraph' }).fill('My corrected paragraph about [[Queues]].')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('My corrected paragraph about Queues.')).toBeVisible()

  await page.getByRole('button', { name: 'See all 5 cards' }).click()
  const card = page.getByRole('region', { name: 'Cards', exact: true }).getByRole('listitem').first()
  await card.getByRole('button', { name: 'Edit card' }).click()
  await card.getByRole('textbox', { name: 'Answer' }).fill('My corrected answer')
  await card.getByRole('button', { name: 'Save' }).click()
  await expect(card.getByText('My corrected answer')).toBeVisible()

  await page.reload()
  await expect(page.getByText('My corrected paragraph about Queues.')).toBeVisible()
  await page.goto('/#/export')
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download deck' }).click()])
  expect(await readFile(await file.path(), 'utf8')).toContain('My corrected answer')
})

test('every editor fits the screen', async ({ page }) => {
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
  await page.goto('/#/note/sample-cs-note-4')
  await page.getByRole('button', { name: 'Edit summary' }).click()
  await page.getByRole('button', { name: 'Edit key terms' }).click()
  await page.getByRole('button', { name: 'Edit this paragraph' }).first().click()
  expect(await fits()).toBe(true)

  await page.goto('/#/review/sample-nursing-note-4')
  await page.getByRole('button', { name: 'Turn the monitor off' }).click()
  await page.getByRole('button', { name: 'Edit card' }).click()
  await expect(page.getByRole('radio')).toHaveCount(4)
  expect(await fits()).toBe(true)
})
