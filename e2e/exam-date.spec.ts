import { expect, test } from '@playwright/test'

test('set an exam date, follow the plan, and see the subject leave after the exam', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 26, 12))
  await page.goto('/')
  const subject = page.getByRole('region', { name: 'Data Structures (sample)' })
  await subject.getByRole('button', { name: 'Add exam date' }).click()
  await subject.getByLabel('When is the exam?').fill('2027-01-08')
  await subject.getByRole('button', { name: 'Save' }).click()
  await expect(subject.getByText('Exam on Friday, January 8')).toBeVisible()
  await expect(subject.getByText(/new cards left: about \d+ a day until Wednesday, January 6/)).toBeVisible()
  const fitsSideways = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
  expect(fitsSideways).toBe(true)

  await page.reload()
  await expect(subject.getByText('13 days left')).toBeVisible()

  // The day before: a card rated Good is done, because nothing comes after the exam.
  await page.clock.setFixedTime(new Date(2027, 0, 7, 12))
  await page.reload()
  await expect(subject.getByText('Exam tomorrow')).toBeVisible()
  await subject.getByRole('link', { name: /^Review this subject/ }).click()
  await page.getByRole('button', { name: 'Show answer' }).click()
  await expect(page.getByRole('button', { name: /^Good/ })).toContainText('done')
  await page.getByRole('button', { name: /^Again/ }).click()
  await page.getByRole('button', { name: /^Didn't know/ }).click()
  await page.getByRole('link', { name: 'Show me where' }).click()
  await page.getByRole('link', { name: 'Back to review' }).click()
  await expect(page).toHaveURL(/#\/review\/subject\/sample-cs$/)

  await page.clock.setFixedTime(new Date(2027, 0, 9, 12))
  await page.goto('/#/')
  await page.reload()
  await expect(subject.getByText('Exam done')).toBeVisible()
  await expect(subject.getByRole('link', { name: /^Review this subject/ })).toBeVisible()
})
