import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import JSZip from 'jszip'

test('download one subject as an Obsidian vault and everything as an Anki deck', async ({ page }) => {
  await page.goto('/#/export')
  await expect(page.getByRole('heading', { name: 'Backup and export', level: 1 })).toBeVisible()
  const fitsSideways = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
  expect(fitsSideways).toBe(true)

  const [deck] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download deck' }).click()])
  expect(deck.suggestedFilename()).toMatch(/^Gabay vault .*\.txt$/)
  expect(await readFile(await deck.path(), 'utf8')).toContain('Gabay::Nursing Basics (sample)')

  await page.getByLabel('What to export').selectOption({ label: 'Data Structures (sample)' })
  const [vault] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download vault' }).click()])
  const zip = await JSZip.loadAsync(await readFile(await vault.path()))
  expect(await zip.file('Home.md')!.async('string')).toContain('[[Stacks]]')
  expect(Object.keys(zip.files).some((path) => path.startsWith('Nursing'))).toBe(false)
  await expect(page.getByText(/^Done\. Look in your downloads/)).toBeVisible()
})
