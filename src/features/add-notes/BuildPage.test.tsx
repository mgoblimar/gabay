import 'fake-indexeddb/auto'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, vi } from 'vitest'
import { db, finishTopic, saveNewBuild } from '../../data/db'
import type { Note, PendingTopic } from '../../lib/types'
import { newCard } from '../../lib/schedule'
import { renderAt } from '../../test/renderAt'
import { BuildPage } from './BuildPage'
import { setBuildState } from './buildState'
import { runPending } from './buildVault'
import { setCardMaking } from './cardMaking'

vi.mock('./buildVault', () => ({ runPending: vi.fn(async () => {}) }))

const subject = { id: 's1', name: 'Networks', mode: 'cs' as const, examFormat: '' }
const pending = (title: string, more: Partial<PendingTopic> = {}): PendingTopic => ({
  id: title, subjectId: 's1', topic: { title, summary: 's', priority: 2, chunks: [1] }, chunks: [], status: 'waiting', ...more,
})
const note: Note = { id: 'n1', subjectId: 's1', title: 'DNS', summary: 's', priority: 2, paragraphs: [], keyTerms: [] }
const open = () => renderAt('/build/s1', '/build/:subjectId', <BuildPage />)

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  vi.mocked(runPending).mockClear()
  setBuildState('s1', { isRunning: false })
})

test('progress names finished topics and announces them politely', async () => {
  setBuildState('s1', { isRunning: true })
  await saveNewBuild({ subject, sources: [], pending: [pending('DNS'), pending('UDP')] })
  open()
  const status = await screen.findByRole('status')
  await waitFor(() => expect(status).toHaveTextContent('0 of 2 notes ready'))
  await act(() => finishTopic('DNS', note))
  expect(await screen.findByRole('link', { name: 'DNS' })).toHaveAttribute('href', '/note/n1')
  expect(status).toHaveTextContent('1 of 2 notes ready')
  expect(status).toHaveAttribute('aria-live', 'polite')
})

test('a failed topic shows why and has a Retry button', async () => {
  await saveNewBuild({ subject, sources: [], pending: [pending('UDP', { status: 'failed', error: 'The AI took too long.' })] })
  open()
  const row = (await screen.findByText('UDP')).closest('li')!
  expect(within(row).getByText('The AI took too long.')).toBeInTheDocument()
  await userEvent.click(within(row).getByRole('button', { name: 'Retry UDP' }))
  expect(runPending).toHaveBeenCalledWith('s1')
})

test('topics left by a closed tab can be finished', async () => {
  await saveNewBuild({ subject, sources: [], pending: [pending('DNS'), pending('UDP')] })
  open()
  await userEvent.click(await screen.findByRole('button', { name: 'Finish 2 topics' }))
  expect(runPending).toHaveBeenCalledWith('s1')
})

test('a finished build leads to the first topic', async () => {
  await db.subjects.put(subject)
  await db.notes.put(note)
  open()
  expect(await screen.findByRole('heading', { name: 'Your notes are ready' })).toBeInTheDocument()
  expect(await screen.findByRole('link', { name: 'Start with DNS' })).toHaveAttribute('href', '/note/n1')
})

test('a storage problem is shown', async () => {
  await saveNewBuild({ subject, sources: [], pending: [pending('DNS')] })
  setBuildState('s1', { isRunning: false, error: 'Your browser could not save this vault.' })
  open()
  expect(await screen.findByRole('alert')).toHaveTextContent('could not save')
})

test('a finished note says how many cards it has, or that they are being made', async () => {
  await db.subjects.put(subject)
  await db.notes.put(note)
  setBuildState('s1', { isRunning: true })
  setCardMaking('n1', { isMaking: true })
  open()
  expect(await screen.findByText('Making cards')).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('Making the last cards.')
  const content = { subjectId: 's1', noteId: 'n1', paragraphId: 'p', kind: 'definition' as const, question: 'q', answer: 'a' }
  await act(() => db.cards.bulkPut([newCard({ ...content, id: 'a' }, '2026-12-28'), newCard({ ...content, id: 'b' }, '2026-12-28')]))
  expect(await screen.findByText('2 cards')).toBeInTheDocument()
})

test('a note whose cards failed does not claim to be complete', async () => {
  await db.subjects.put(subject)
  await db.notes.put(note)
  setCardMaking('n1', { isMaking: false, error: 'The AI took too long.' })
  open()
  expect(await screen.findByText('No cards yet. Open the note to make them.')).toBeInTheDocument()
  expect(screen.queryByText('Ready')).toBeNull()
})
