import 'fake-indexeddb/auto'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, vi } from 'vitest'
import { db } from '../../data/db'
import { requestRewrite } from '../../lib/api'
import type { Note } from '../../lib/types'
import { Simplify } from './Simplify'

vi.mock('../../lib/api')
const rewriteMock = vi.mocked(requestRewrite)
const paragraph = { id: 'p1', text: 'A stack is LIFO.', isCode: false, sourceId: 'src', page: 1 }
const note: Note = { id: 'n1', subjectId: 's1', title: 'Stacks', summary: 's', priority: 2, paragraphs: [paragraph], keyTerms: [] }

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  await db.subjects.put({ id: 's1', name: 'DS', mode: 'cs', examFormat: '' })
  await db.notes.put(note)
  rewriteMock.mockReset().mockResolvedValue({ text: 'Parang patong ng plato.' })
})
afterEach(() => {
  vi.restoreAllMocks()
})

const show = () => render(<Simplify note={note} paragraph={paragraph} onClose={() => {}} />)
const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))

test('nothing is asked of the AI until a language is chosen', async () => {
  show()
  expect(rewriteMock).not.toHaveBeenCalled()
  await click('Taglish')
  expect(await screen.findByText('Parang patong ng plato.')).toBeInTheDocument()
  expect(rewriteMock).toHaveBeenCalledWith({ mode: 'cs', language: 'taglish', title: 'Stacks', text: 'A stack is LIFO.' })
  expect(screen.getByRole('button', { name: 'Taglish' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByText(/written by AI/i)).toBeInTheDocument()
})

test('a version made before is shown again without asking the AI', async () => {
  await db.rewrites.put({ paragraphId: 'p1', language: 'english', subjectId: 's1', noteId: 'n1', text: 'Last in, first out.' })
  show()
  await click('Simple English')
  expect(await screen.findByText('Last in, first out.')).toBeInTheDocument()
  expect(rewriteMock).not.toHaveBeenCalled()
})

test('a failure says why and can be tried again', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  rewriteMock.mockRejectedValueOnce(new Error('The AI took too long.'))
  show()
  await click('Bisaya')
  expect(await screen.findByRole('alert')).toHaveTextContent('The AI took too long.')
  await click('Try again')
  expect(await screen.findByText('Parang patong ng plato.')).toBeInTheDocument()
  expect(screen.queryByRole('alert')).toBeNull()
})

test('changing language while waiting shows only the language chosen last', async () => {
  let answerFirst = (_: { text: string }) => {}
  rewriteMock.mockImplementationOnce(() => new Promise((resolve) => (answerFirst = resolve)))
  show()
  await click('Bisaya')
  expect(screen.getByRole('status')).toHaveTextContent('Rewriting')
  await click('Taglish')
  await screen.findByText('Parang patong ng plato.')
  answerFirst({ text: 'Sama sa plato.' })
  await waitFor(async () => expect(await db.rewrites.count()).toBe(2)) // kept for later
  expect(screen.queryByText('Sama sa plato.')).toBeNull()
})

test('code in the answer looks like code, and the language is marked for screen readers', async () => {
  rewriteMock.mockResolvedValue({ text: 'Ang `push` magdugang.' })
  show()
  await click('Bisaya')
  const code = await screen.findByText('push')
  expect(code.tagName).toBe('CODE')
  expect(code.closest('[lang]')).toHaveAttribute('lang', 'ceb')
})

test('closing and opening it again while waiting does not ask twice', async () => {
  let answer = (_: { text: string }) => {}
  rewriteMock.mockImplementation(() => new Promise((resolve) => (answer = resolve)))
  const { unmount } = show()
  await click('Taglish')
  unmount()
  show()
  await click('Taglish')
  expect(await screen.findByText(/Rewriting/)).toBeInTheDocument()
  expect(rewriteMock).toHaveBeenCalledTimes(1)
  answer({ text: 'Tapos na.' })
  expect(await screen.findByText('Tapos na.')).toBeInTheDocument()
})
