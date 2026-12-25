import { expect, test, type Page } from '@playwright/test'

const fitsSideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)

test('read a note aloud, step through it and stop', async ({ page }) => {
  await page.goto('/#/note/sample-cs-note-4')
  await page.getByRole('button', { name: 'Read to me' }).click()
  const bar = page.getByRole('region', { name: 'Read to me' })
  await expect(bar).toBeInViewport({ ratio: 1 })
  await bar.getByRole('button', { name: 'Next sentence' }).click()
  await expect(page.locator('[data-reading]').first()).toBeVisible()
  await bar.getByRole('button', { name: 'Stop' }).click()
  await expect(bar).toBeHidden()
  await expect(page.locator('[data-reading]')).toHaveCount(0)
})

test('the easier display is kept after a reload, and nothing gets cut off', async ({ page }, info) => {
  await page.goto('/#/note/sample-nursing-note-4')
  if (info.project.name === 'phone') await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByText('Display', { exact: true }).click()
  await page.getByRole('switch', { name: 'Easier to read' }).check()
  await page.getByRole('radio', { name: 'Largest' }).check()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-easier-to-read', 'true')
  const pages = {
    '': 'Your vault',
    'note/sample-nursing-note-4': 'Vital Signs',
    'map/sample-nursing': 'Map of Nursing Basics (sample)',
    export: 'Backup and export',
    add: 'Add notes',
    review: undefined, // its heading is the first question
  }
  for (const [path, name] of Object.entries(pages)) {
    await page.goto(`/#/${path}`)
    await page.reload() // so the page before can't be measured by mistake
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    expect(await fitsSideways(page), `/${path} fits`).toBe(true)
  }
})

test('explain a paragraph more simply, and find it again after a reload', async ({ page }) => {
  await page.goto('/#/note/sample-cs-note-4')
  const explain = page.getByRole('button', { name: 'Explain simpler' }).first()
  const panel = page.getByRole('region', { name: 'Explain simpler' })
  await explain.click()
  await panel.getByRole('button', { name: 'Taglish' }).click()
  await expect(panel.getByText(/stands in for the paragraph in Taglish/)).toBeVisible()

  await page.reload()
  await page.route('**/api/simplify', (route) => route.abort()) // it must not be asked for twice
  await explain.click()
  await panel.getByRole('button', { name: 'Taglish' }).click()
  await expect(panel.getByText(/stands in for the paragraph in Taglish/)).toBeVisible()
})
