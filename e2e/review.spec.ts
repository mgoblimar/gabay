import { expect, test } from '@playwright/test'

test('miss a card, see the paragraph that answers it, and carry on', async ({ page }) => {
  await page.goto('/#/note/sample-cs-note-4')
  await page.getByRole('link', { name: 'Review these 5 cards' }).click()
  const question = page.getByRole('heading', { level: 1 })
  await page.getByRole('button', { name: 'Show answer' }).click()
  const missed = await question.textContent()
  await page.getByRole('button', { name: /^Again/ }).click()
  await page.getByRole('button', { name: /^Misread/ }).click()
  await page.getByRole('link', { name: 'Show me where' }).click()

  const answer = page.getByRole('region', { name: 'The paragraph that answers your card' })
  await expect(answer).toBeInViewport({ ratio: 0.9 })
  await expect(answer).toContainText(`This answers: ${missed}`)
  await expect(answer).toBeFocused()
  await answer.getByRole('link', { name: 'Back to review' }).click()
  await expect(question).toBeVisible()
  await expect(question).not.toHaveText(missed!)
  await expect(page.getByText('5 left')).toBeVisible() // the missed card still counts
})

test('review one nursing note to the end, and find it done after a reload', async ({ page }) => {
  await page.goto('/#/note/sample-nursing-note-4')
  await page.getByRole('link', { name: 'Review these 4 cards' }).click()
  await page.getByRole('button', { name: 'Turn the monitor off' }).click()
  await expect(page.getByText('Not quite')).toBeVisible()
  await page.getByRole('button', { name: 'Next card' }).click()

  const rightAnswers = /^(Count while still|As a possible|Assessment$|Check the patient, then)/
  for (let left = 4; left > 0; left--) {
    await expect(page.getByText(`${left} left`)).toBeVisible()
    await page.getByRole('button', { name: rightAnswers }).click()
    await page.getByRole('button', { name: /^Good/ }).click()
  }
  await expect(page.getByRole('heading', { name: 'Done with Vital Signs' })).toBeVisible()
  await page.reload()
  await expect(page.getByText('4 cards, 1 missed')).toBeVisible()
  await expect(page.getByText('These cards come back tomorrow.')).toBeVisible()
})

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`a double tap never rates a card or shows the next answer (motion: ${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion })
    await page.goto('/#/review/sample-cs-note-4')
    await page.getByRole('button', { name: 'Show answer' }).dblclick()
    await expect(page.getByRole('button', { name: /^Hard/ })).toBeVisible()
    await page.waitForTimeout(300) // time for a wrong rating to be saved
    await expect(page.getByText('5 left')).toBeVisible()
    await page.getByRole('button', { name: /^Hard/ }).dblclick()
    await expect(page.getByText('4 left')).toBeVisible()
    await page.waitForTimeout(300)
    await expect(page.getByRole('button', { name: 'Show answer' })).toBeVisible()
  })
}
