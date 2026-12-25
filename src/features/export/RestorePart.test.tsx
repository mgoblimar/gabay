import 'fake-indexeddb/auto'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, vi } from 'vitest'
import { readCopies } from '../../data/backup'
import { addSamplesOnce, db, editNote, reviewCard, setExamDay } from '../../data/db'
import { makeBackup } from '../../lib/backup'
import { renderAt } from '../../test/renderAt'
import { setBuildState } from '../add-notes/buildState'
import { ExportPage } from './ExportPage'

const wipe = () => Promise.all(db.tables.map((table) => table.clear()))
const backupFile = async () => new File([makeBackup(await readCopies(), new Date(2026, 11, 26, 12))], 'Gabay backup 2026-12-26.json', { type: 'application/json' })
const open = () => renderAt('/export', '/export', <ExportPage />)
const choose = async (file: File) => userEvent.upload(await screen.findByLabelText('Choose a backup file'), file)
const group = (name: string) => screen.findByRole('group', { name })
const summaryOf = async (id: string) => (await db.notes.get(id))?.summary

beforeEach(async () => {
  await wipe()
  await addSamplesOnce()
})
afterEach(() => {
  setBuildState('sample-cs', { isRunning: false })
  vi.restoreAllMocks()
})

test('on a new device it shows what will be added, and adds it only after Restore', async () => {
  const cards = await db.cards.count()
  const file = await backupFile()
  await wipe()
  open()
  await choose(file)
  const plan = await screen.findByRole('region', { name: 'Backup from Saturday, December 26' })
  expect(plan).toHaveFocus()
  expect(within(plan).getAllByRole('listitem')).toHaveLength(2)
  expect(within(plan).getAllByText(/^Will be added: 5 notes and \d+ cards\.$/)).toHaveLength(2)
  expect(await db.subjects.count()).toBe(0)
  await userEvent.click(within(plan).getByRole('button', { name: 'Restore 2 subjects' }))
  expect(await screen.findByText('Done. 2 subjects were restored.')).toBeInTheDocument()
  expect(await db.cards.count()).toBe(cards)
})

test('when all of it is already here, there is nothing to restore', async () => {
  open()
  await choose(await backupFile())
  expect(await screen.findAllByText('Already here. Nothing to do.')).toHaveLength(2)
  expect(screen.queryByRole('button', { name: /^Restore/ })).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(screen.getByLabelText('Choose a backup file')).toHaveFocus()
})

test('a subject that differs is kept unless the student picks the backup', async () => {
  const before = await summaryOf('sample-cs-note-1')
  const file = await backupFile()
  await editNote('sample-cs-note-1', { summary: 'edited later' })
  open()
  await choose(file)
  const choice = await group('Data Structures (sample)')
  expect(within(choice).getByRole('radio', { name: /^Keep what's here/ })).toBeChecked()
  expect(screen.queryByRole('button', { name: /^Restore/ })).toBeNull()
  await userEvent.click(within(choice).getByRole('radio', { name: /^Use the backup/ }))
  expect(within(choice).getByText(/What is here now for this subject will be lost/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Restore 1 subject' }))
  expect(await screen.findByText('Done. 1 subject was restored.')).toBeInTheDocument()
  expect(await summaryOf('sample-cs-note-1')).toBe(before)
})

test('the side that was reviewed last is already picked, and both say when', async () => {
  const [card] = await db.cards.where({ subjectId: 'sample-cs' }).toArray()
  await reviewCard(card!, 'good', new Date(2026, 11, 20, 12))
  const file = await backupFile()
  await wipe()
  await addSamplesOnce()
  open()
  await choose(file)
  const choice = await group('Data Structures (sample)')
  expect(within(choice).getByRole('radio', { name: /^Use the backup.*last reviewed on Sunday, December 20/ })).toBeChecked()
  expect(within(choice).getByRole('radio', { name: /^Keep what's here.*never reviewed/ })).not.toBeChecked()
})

test('an exam date that differs can be seen on both sides', async () => {
  await setExamDay('sample-cs', '2027-01-08')
  const file = await backupFile()
  await setExamDay('sample-cs', undefined)
  open()
  await choose(file)
  const choice = await group('Data Structures (sample)')
  expect(within(choice).getByRole('radio', { name: /^Use the backup.*exam on Friday, January 8/ })).toBeInTheDocument()
  expect(within(choice).getByRole('radio', { name: /^Keep what's here/ })).not.toHaveAccessibleName(/exam/)
})

test('a subject whose notes are still being written can not be replaced', async () => {
  const [card] = await db.cards.where({ subjectId: 'sample-cs' }).toArray()
  await reviewCard(card!, 'good', new Date(2026, 11, 20, 12)) // so the backup would be suggested
  const file = await backupFile()
  await wipe()
  await addSamplesOnce()
  setBuildState('sample-cs', { isRunning: true })
  open()
  await choose(file)
  const choice = await group('Data Structures (sample)')
  expect(within(choice).getByRole('radio', { name: /^Use the backup/ })).toBeDisabled()
  expect(within(choice).getByText(/still being written/)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^Restore/ })).toBeNull()
})

test('a wrong file is refused with a reason, and another can be chosen', async () => {
  open()
  await choose(new File(['{"a":1}'], 'other.json', { type: 'application/json' }))
  expect(await screen.findByRole('alert')).toHaveTextContent("This isn't a Gabay backup")
  await choose(await backupFile())
  expect(await screen.findByRole('region', { name: /^Backup from/ })).toBeInTheDocument()
  expect(screen.queryByRole('alert')).toBeNull()
})

test('if saving fails it says that nothing changed', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const file = await backupFile()
  await wipe()
  open()
  await choose(file)
  vi.spyOn(db.cards, 'bulkAdd').mockRejectedValueOnce(new Error('QuotaExceededError'))
  await userEvent.click(await screen.findByRole('button', { name: 'Restore 2 subjects' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Nothing was changed')
  await waitFor(async () => expect(await db.subjects.count()).toBe(0))
})
