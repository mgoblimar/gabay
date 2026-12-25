import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

test('move everything to another device with a backup, review dates included', async ({ page, browser }, { project }) => {
  // On the first device: review a card, correct a summary and set an exam date.
  await page.goto('/#/review/sample-cs-note-4')
  await page.getByRole('button', { name: 'Show answer' }).click()
  await page.getByRole('button', { name: /^Good/ }).click()
  await expect(page.getByText('4 left')).toBeVisible()
  await page.goto('/#/note/sample-cs-note-4')
  await page.getByRole('button', { name: 'Edit summary' }).click()
  await page.getByRole('textbox', { name: 'Summary' }).fill('My own summary.')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('My own summary.')).toBeVisible()

  await page.goto('/#/')
  const subject = page.getByRole('region', { name: 'Data Structures (sample)' })
  await subject.getByRole('button', { name: 'Add exam date' }).click()
  await subject.getByLabel('When is the exam?').fill('2099-01-08')
  await subject.getByRole('button', { name: 'Save' }).click()
  await expect(subject.getByText(/^Exam on/)).toBeVisible()

  await page.goto('/#/export')
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download backup' }).click()])
  expect(file.suggestedFilename()).toMatch(/^Gabay backup \d{4}-\d{2}-\d{2}\.json$/)
  const backup = { name: file.suggestedFilename(), mimeType: 'application/json', buffer: await readFile(await file.path()) }

  // Another context has its own storage, like another device.
  const context = await browser.newContext({ viewport: project.use.viewport, baseURL: project.use.baseURL })
  const other = await context.newPage()
  await other.goto('/#/export')
  await other.getByLabel('Choose a backup file').setInputFiles({ name: 'broken.json', mimeType: 'application/json', buffer: backup.buffer.subarray(0, 5000) })
  await expect(other.getByRole('alert')).toContainText("isn't a Gabay backup")

  await other.getByLabel('Choose a backup file').setInputFiles(backup)
  const choice = other.getByRole('group', { name: 'Data Structures (sample)' })
  await expect(choice.getByRole('radio', { name: /^Use the backup/ })).toBeChecked()
  await expect(other.getByText('Already here. Nothing to do.')).toBeVisible() // the untouched nursing sample
  const fitsSideways = await other.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
  expect(fitsSideways).toBe(true)
  await other.getByRole('button', { name: 'Restore 1 subject' }).click()
  await expect(other.getByText('Done. 1 subject was restored.')).toBeVisible()

  await other.goto('/#/note/sample-cs-note-4')
  await expect(other.getByText('My own summary.')).toBeVisible()
  await expect(other.getByRole('link', { name: 'Review these 4 cards' })).toBeVisible()
  await other.goto('/#/')
  await expect(other.getByText(/^Exam on .*January 8/)).toBeVisible()
  await context.close()
})
