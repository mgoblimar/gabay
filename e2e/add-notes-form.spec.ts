import { expect, test } from '@playwright/test'
import { makePdf } from '../src/lib/extract/fixtures/makeFiles.js'

test('the form is still filled in after a visit to Settings', async ({ page }, { project }) => {
  const goTo = async (name: string) => {
    if (project.name === 'phone') await page.getByRole('button', { name: /Menu/ }).click()
    await page.getByRole('link', { name, exact: true }).first().click()
  }
  await page.goto('/#/add')
  const pdf = makePdf('lecture.pdf', ['Stacks'])
  await page.getByLabel(/Choose files/).setInputFiles({ name: pdf.name, mimeType: pdf.type, buffer: Buffer.from(await pdf.arrayBuffer()) })
  await expect(page.getByText('lecture.pdf')).toBeVisible({ timeout: 20_000 }) // the dev server is slow to send the PDF reader when busy
  await page.getByLabel('Subject name').fill('Networks')
  await page.getByLabel('Computer Science').check()
  await page.getByRole('checkbox').check()

  await goTo('Settings')
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible()
  await goTo('Add notes')
  await expect(page.getByText('lecture.pdf')).toBeVisible()
  await expect(page.getByLabel('Subject name')).toHaveValue('Networks')
  await page.getByRole('button', { name: 'Build my vault' }).click()
  await expect(page.getByRole('heading', { name: 'Your notes are ready' })).toBeVisible({ timeout: 20_000 })

  await goTo('Add notes')
  await expect(page.getByLabel('Subject name')).toHaveValue('')
  await expect(page.getByText('lecture.pdf')).toHaveCount(0)
})

test('a student of another course gets notes and cards to review', async ({ page }) => {
  await page.goto('/#/add')
  const pdf = makePdf('biology.pdf', ['Mitosis'])
  await page.getByLabel(/Choose files/).setInputFiles({ name: pdf.name, mimeType: pdf.type, buffer: Buffer.from(await pdf.arrayBuffer()) })
  await page.getByLabel('Subject name').fill('Biology')
  await page.getByLabel('Other course').check()
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Build my vault' }).click()
  await expect(page.getByRole('heading', { name: 'Your notes are ready' })).toBeVisible({ timeout: 20_000 })
  await page.goto('/#/')
  const subject = page.getByRole('region', { name: 'Biology' })
  await subject.getByRole('link', { name: /Review this subject/ }).click()
  await expect(page.getByText(/What does the note "Sample topic 1" stand in for/)).toBeVisible()
})
