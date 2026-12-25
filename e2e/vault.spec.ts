import { expect, test, type Locator, type Page } from '@playwright/test'

async function expectNoSidewaysScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
}

/** Presses Tab until the target has focus, like a keyboard-only student. */
async function tabTo(page: Page, target: Locator) {
  for (let i = 0; i < 60; i++) {
    if (await target.evaluate((element) => element === document.activeElement)) return
    await page.keyboard.press('Tab')
  }
  throw new Error('Tab never reached the target')
}

test('open a sample note and follow a link', async ({ page }) => {
  await page.goto('/')
  await expectNoSidewaysScroll(page)
  await page.getByRole('link', { name: 'Start with Big-O Notation' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Big-O Notation' })).toBeVisible()
  await expectNoSidewaysScroll(page)
  await page.getByRole('article').getByRole('link', { name: 'Arrays' }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'Arrays' })).toBeVisible()
})

test('build a vault from pasted text with the keyboard, and keep it after a reload', async ({ page }) => {
  await page.goto('/#/add')
  await tabTo(page, page.getByRole('button', { name: 'Paste text instead' }))
  await page.keyboard.press('Enter')
  await tabTo(page, page.getByLabel('Text', { exact: true }))
  await page.keyboard.type('A stack removes the newest item first.')
  await tabTo(page, page.getByRole('button', { name: 'Add this text' }))
  await page.keyboard.press('Enter')
  await tabTo(page, page.getByLabel('Subject name'))
  await page.keyboard.type('My subject')
  await tabTo(page, page.getByLabel('Computer Science'))
  await page.keyboard.press('Space')
  await tabTo(page, page.getByRole('checkbox'))
  await page.keyboard.press('Space')
  await expectNoSidewaysScroll(page)
  await tabTo(page, page.getByRole('button', { name: 'Build my vault' }))
  await page.keyboard.press('Enter')

  await expect(page.getByRole('heading', { name: 'Your notes are ready' })).toBeVisible()
  await expectNoSidewaysScroll(page)
  await tabTo(page, page.getByRole('link', { name: 'Start with Sample topic 1' }))
  await page.keyboard.press('Enter')
  await expect(page.getByText('This made-up note stands in for')).toBeVisible()

  await page.reload()
  await expect(page.getByText('This made-up note stands in for')).toBeVisible()
  await expect(page.getByText('Pasted notes')).toBeVisible()
})

test('tidy pasted notes, compare them, and put the original back', async ({ page }) => {
  await page.goto('/#/add')
  await page.getByRole('button', { name: 'Paste text instead' }).click()
  const text = page.locator('.paste-box textarea')
  await text.fill('Stack is LIFO. Push adds to the top.')
  await page.getByRole('button', { name: 'Tidy my notes' }).click()
  await expect(text).toHaveValue('Stack is LIFO.\nPush adds to the top.')
  await page.getByText('Compare with what you pasted').click()
  await expect(page.getByText('Stack is LIFO. Push adds to the top.').last()).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.getByRole('button', { name: 'Put my text back' }).click()
  await expect(text).toHaveValue('Stack is LIFO. Push adds to the top.')
})
