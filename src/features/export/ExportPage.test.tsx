import 'fake-indexeddb/auto'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, vi } from 'vitest'
import { readCopies } from '../../data/backup'
import { addSamplesOnce, db } from '../../data/db'
import { readBackup } from '../../lib/backup'
import * as obsidian from '../../lib/export/obsidian'
import { localDay } from '../../lib/schedule'
import { renderAt } from '../../test/renderAt'
import { exportName } from './download'
import { ExportPage } from './ExportPage'

let saved: { name: string; file: Blob }[]

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  await addSamplesOnce()
  saved = []
  let file: Blob
  // jsdom can't make addresses for files or download them.
  URL.createObjectURL = vi.fn((blob: Blob) => {
    file = blob
    return 'blob:test'
  }) as typeof URL.createObjectURL
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    saved.push({ name: this.download, file })
  })
})
afterEach(() => vi.restoreAllMocks())

const open = () => renderAt('/export', '/export', <ExportPage />)
const button = (name: string) => screen.findByRole('button', { name })
const choose = async (name: string) => userEvent.selectOptions(await screen.findByRole('combobox', { name: 'What to export' }), name)
const today = localDay(new Date())

test('downloads the whole vault under a dated name and says so', async () => {
  open()
  expect(await screen.findByText(`Included: 10 notes and ${await db.cards.count()} cards.`)).toBeInTheDocument()
  await userEvent.click(await button('Download vault'))
  expect(await screen.findByText(`Done. Look in your downloads for Gabay vault ${today}.zip`)).toBeInTheDocument()
  expect(saved.map(({ name }) => name)).toEqual([`Gabay vault ${today}.zip`])
  expect(saved[0]!.file.size).toBeGreaterThan(0)
})

test('one subject gives a deck with only its cards', async () => {
  open()
  await choose('Data Structures (sample)')
  const count = await db.cards.where({ subjectId: 'sample-cs' }).count()
  expect(await screen.findByText(`Included: 5 notes and ${count} cards.`)).toBeInTheDocument()
  await userEvent.click(await button('Download deck'))
  await waitFor(() => expect(saved).toHaveLength(1))
  expect(saved[0]!.name).toBe(`Gabay Data Structures (sample) ${today}.txt`)
  const text = await saved[0]!.file.text()
  expect(text).toContain('sample-cs-note-1-card-1\t')
  expect(text).not.toContain('sample-nursing')
})

test('without cards only the deck is off, with the reason', async () => {
  await db.cards.clear()
  open()
  expect(await button('Download deck')).toBeDisabled()
  expect(await button('Download deck')).toHaveAccessibleDescription(/no cards yet/)
  expect(await button('Download vault')).toBeEnabled()
})

test('without notes both are off and the page leads to adding some', async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  open()
  expect(await button('Download vault')).toBeDisabled()
  expect(await button('Download deck')).toHaveAccessibleDescription('There are no notes to export yet.')
  expect(screen.getByRole('link', { name: 'Add notes' })).toHaveAttribute('href', '/add')
})

test('says which topics are left out because they are not written yet', async () => {
  const topic = { title: 'Heaps', summary: 's', priority: 1 as const, chunks: [] }
  await db.pending.put({ id: 'p', subjectId: 'sample-cs', topic, chunks: [], status: 'waiting' })
  open()
  expect(await screen.findByText(/Not included: 1 topic in Data Structures \(sample\) isn't written yet/)).toBeInTheDocument()
  await choose('Nursing Basics (sample)')
  await waitFor(() => expect(screen.queryByText(/Not included/)).toBeNull())
})

test('a failure says what to do, and trying again works', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(obsidian, 'zipVault').mockRejectedValueOnce(new Error('out of memory'))
  open()
  const vault = await screen.findByRole('region', { name: 'Obsidian vault (.zip)' })
  await userEvent.click(within(vault).getByRole('button'))
  expect(await within(vault).findByRole('alert')).toHaveTextContent('Try again')
  expect(saved).toEqual([])
  await userEvent.click(within(vault).getByRole('button'))
  expect(await within(vault).findByText(/^Done\./)).toBeInTheDocument()
  expect(within(vault).queryByRole('alert')).toBeNull()
})

test('a file name keeps only safe characters', () => {
  expect(exportName('A/B: "C"?', 'txt', new Date(2027, 0, 9))).toBe('Gabay A-B - C 2027-01-09.txt')
})

test('a backup holds everything, and is remembered for the reminder', async () => {
  open()
  await userEvent.click(await button('Download backup'))
  expect(await screen.findByText(`Done. Look in your downloads for Gabay backup ${today}.json`)).toBeInTheDocument()
  expect(readBackup(await saved[0]!.file.text()).copies).toEqual(await readCopies())
  expect(await db.settings.get('lastBackup')).toMatchObject({ value: { mark: expect.any(Number) } })
})

test('with nothing here, only restoring is possible', async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  open()
  expect(await button('Download backup')).toHaveAccessibleDescription('There is nothing to back up yet.')
  expect(screen.getByLabelText('Choose a backup file')).toBeEnabled()
})
