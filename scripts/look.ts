/** Builds the app, clicks through the main flow in headless Chrome at laptop and
    phone size, and saves a screenshot of each step in look/. Uses no AI.
    Run: npm run look. Fails if a step breaks, an error is printed, or a page
    is wider than the screen. */
import { mkdir, rm } from 'node:fs/promises'
import { chromium, type Browser, type Page } from '@playwright/test'
import { build, preview } from 'vite'
import { addDays, localDay } from '../src/lib/schedule.js'

const PORT = 5195
const OUT = 'look'
const STEP_TIMEOUT_MS = 10_000
const EXAM_DAY = addDays(localDay(new Date()), 10)
const SCREENS = {
  laptop: { width: 1440, height: 900 },
  phone: { width: 375, height: 812 },
}

interface Step {
  name: string
  run: (page: Page) => Promise<unknown>
}

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name }).click()
const link = (page: Page, name: string | RegExp) => page.getByRole('link', { name }).first().click()
const heading = (page: Page, name: string | RegExp) => page.getByRole('heading', { level: 1, name }).waitFor()

/** Opens a page from the sidebar, which a phone hides behind the Menu button. */
async function openFromMenu(page: Page, name: string | RegExp): Promise<void> {
  const menu = page.getByRole('button', { name: 'Menu' })
  if (await menu.isVisible()) await menu.click()
  await page.getByRole('navigation', { name: 'Vault' }).getByRole('link', { name }).first().click()
}

const STEPS: Step[] = [
  { name: 'home', run: (page) => heading(page, 'Your vault') },
  {
    name: 'exam-date-form',
    run: async (page) => {
      await page.getByRole('button', { name: 'Add exam date' }).first().click()
      await page.getByLabel('When is the exam?').fill(EXAM_DAY)
    },
  },
  {
    name: 'exam-date',
    run: async (page) => {
      await button(page, 'Save')
      await page.getByText('10 days left').waitFor()
    },
  },
  {
    name: 'note',
    run: async (page) => {
      await link(page, 'Start with Big-O Notation')
      await heading(page, 'Big-O Notation')
    },
  },
  {
    name: 'review-question',
    run: async (page) => {
      await link(page, /^Review (these|this)/)
      await page.getByRole('button', { name: 'Show answer' }).waitFor()
    },
  },
  {
    name: 'review-answer',
    run: async (page) => {
      await button(page, 'Show answer')
      await page.getByRole('button', { name: /^Again/ }).waitFor()
    },
  },
  {
    name: 'review-why-missed',
    run: async (page) => {
      await button(page, /^Again/)
      await button(page, /^Didn't know/)
      await page.getByRole('link', { name: 'Show me where' }).waitFor()
    },
  },
  {
    name: 'show-me-where',
    run: async (page) => {
      await link(page, 'Show me where')
      await page.getByRole('region', { name: 'The paragraph that answers your card' }).waitFor()
    },
  },
  {
    name: 'map',
    run: async (page) => {
      await openFromMenu(page, 'Map')
      await heading(page, /^Map of/)
    },
  },
  {
    name: 'export',
    run: async (page) => {
      await openFromMenu(page, 'Backup and export')
      await heading(page, 'Backup and export')
    },
  },
  {
    name: 'restore',
    run: async (page) => {
      const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Download backup')])
      await openFromMenu(page, 'Your vault')
      await button(page, 'Change exam date')
      await button(page, 'Remove date')
      await openFromMenu(page, 'Backup and export')
      await page.getByLabel('Choose a backup file').setInputFiles(await file.path())
      await page.getByRole('radio', { name: /^Use the backup/ }).check()
    },
  },
  {
    name: 'add-notes',
    run: async (page) => {
      await openFromMenu(page, 'Add notes')
      await heading(page, 'Add notes')
    },
  },
  {
    name: 'settings',
    run: async (page) => {
      await openFromMenu(page, 'Settings')
      await heading(page, 'Settings')
    },
  },
]

async function lookAt(browser: Browser, screen: keyof typeof SCREENS): Promise<string[]> {
  const page = await browser.newPage({ viewport: SCREENS[screen], reducedMotion: 'reduce' })
  page.setDefaultTimeout(STEP_TIMEOUT_MS)
  const problems: string[] = []
  let current = ''
  const report = (problem: string) => void problems.push(`${screen} ${current}: ${problem}`)
  page.on('console', (message) => void (message.type() === 'error' && report(message.text())))
  page.on('pageerror', (error) => report(error.message))
  await page.route('**/api/**', (route) => {
    report(`asked the AI server for ${route.request().url()}`)
    return route.abort()
  })

  await page.goto(`http://localhost:${PORT}/`)
  for (const [index, step] of STEPS.entries()) {
    current = `${String(index + 1).padStart(2, '0')}-${step.name}`
    try {
      await step.run(page)
    } catch (cause) {
      report(cause instanceof Error ? cause.message : String(cause))
      await page.screenshot({ path: `${OUT}/${screen}-${current}-FAILED.png` })
      break // later steps start from this one
    }
    if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) report('wider than the screen')
    await page.screenshot({ path: `${OUT}/${screen}-${current}.png` })
  }
  await page.close()
  return problems
}

await rm(OUT, { recursive: true, force: true })
await mkdir(OUT)
await build({ logLevel: 'error' })
const server = await preview({ preview: { port: PORT, strictPort: true }, logLevel: 'error' })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const problems = (await Promise.all([lookAt(browser, 'laptop'), lookAt(browser, 'phone')])).flat()
  console.log(problems.length === 0 ? `PASS  ${STEPS.length} steps at 2 sizes. Look at the pictures in ${OUT}/` : `FAIL\n${problems.join('\n')}`)
  process.exitCode = problems.length === 0 ? 0 : 1
} finally {
  await browser.close()
  await server.close()
}
