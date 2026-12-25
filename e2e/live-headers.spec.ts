import { expect, test } from '@playwright/test'
import { makePdf, makePptx } from '../src/lib/extract/fixtures/makeFiles.js'

/** Opens the production build with the headers from vercel.json. A security
    rule that is too strict would break the live site but not `npm run dev`. */
test.use({ baseURL: 'http://localhost:5197' })

const asUpload = async (file: File) => ({ name: file.name, mimeType: file.type, buffer: Buffer.from(await file.arrayBuffer()) })

test('the browser model can start here, with more than one thread', async ({ page }) => {
  const problems: string[] = []
  page.on('console', (message) => void (message.type() === 'error' && problems.push(message.text())))
  await page.goto('/#/settings')
  await expect(page.getByRole('button', { name: /^Download Qwen3.5 2B/ })).toBeEnabled()
  expect(await page.evaluate(() => window.crossOriginIsolated)).toBe(true)
  // The smallest valid WebAssembly file: a rule that blocks it would block the model.
  await page.evaluate(() => WebAssembly.compile(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])).then(() => undefined))
  expect(problems).toEqual([])
})

test('the live build reads files and breaks no security rule', async ({ page }) => {
  const problems: string[] = []
  page.on('console', (message) => void (message.type() === 'error' && problems.push(message.text())))
  page.on('pageerror', (error) => void problems.push(error.message))

  const response = await page.goto('/')
  expect(response?.headers()['content-security-policy']).toContain("default-src 'self'")
  await page.getByRole('link', { name: 'Start with Big-O Notation' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Big-O Notation' })).toBeVisible()
  expect(await page.evaluate(async () => (await document.fonts.ready).size)).toBeGreaterThan(0)

  await page.goto('/#/add')
  const files = [makePdf('lecture.pdf', ['Stacks']), await makePptx('slides.pptx', { 1: [['Queues']] })]
  await page.getByLabel(/Choose files/).setInputFiles(await Promise.all(files.map(asUpload)))
  await expect(page.getByText('lecture.pdf')).toBeVisible()
  await expect(page.getByText('slides.pptx')).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(problems).toEqual([])
})

test('the live build reads printed text from a page that is a picture', async ({ page, browser }) => {
  const problems: string[] = []
  page.on('console', (message) => void (message.type() === 'error' && problems.push(message.text())))
  const maker = await browser.newPage({ viewport: { width: 900, height: 500 } })
  await maker.setContent('<h1 style="font:48px Arial;padding:40px">A queue serves the oldest item first</h1>')
  const picture = (await maker.screenshot()).toString('base64')
  await maker.setContent(`<img style="width:100%" src="data:image/png;base64,${picture}">`)
  const scan = await maker.pdf()
  await maker.close()

  await page.goto('/#/add')
  await page.getByLabel(/Choose files/).setInputFiles({ name: 'scan.pdf', mimeType: 'application/pdf', buffer: scan })
  await expect(page.getByText('1 of 1 page has no text Gabay can read')).toBeVisible()
  await page.getByRole('button', { name: 'Read the pictures in scan.pdf' }).click()
  await page.getByText('See the text').click({ timeout: 30_000 })
  await expect(page.getByText('A queue serves the oldest item first')).toBeVisible()
  expect(problems).toEqual([])
})
