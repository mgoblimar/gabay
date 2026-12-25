import { expect, test } from '@playwright/test'

/** The development server answers with fixed text: a fact with "wrong" in it does not fit. */
test('a student checks what they remember against the note', async ({ page }) => {
  await page.goto('/#/note/sample-cs-note-4')
  const section = page.getByRole('region', { name: 'Check what you remember' })
  await section.getByRole('textbox').fill('pop takes the top item\nthis one is wrong')
  await section.getByRole('button', { name: 'Check my facts' }).click()
  await expect(section.getByRole('status')).toContainText('Checked 2 facts. 1 may not match your note.', { timeout: 15_000 }) // the first request loads the API
  await expect(section.getByRole('listitem')).toHaveCount(2)
  await expect(section.getByText('This may not match your note')).toBeVisible()
  await expect(section.locator('mark')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('with no bigger AI, it says what it needs and sends nothing', async ({ page }) => {
  const sent: string[] = []
  page.on('request', (request) => request.url().includes('/api/') && !request.url().includes('/src/') && sent.push(request.url()))
  await page.goto('/#/settings')
  await page.getByRole('radio', { name: /^None/ }).check()
  await page.goto('/#/note/sample-cs-note-4')
  await expect(page.getByText(/Checking what you remember needs a bigger AI/)).toBeVisible()
  expect(sent).toEqual([])
})
