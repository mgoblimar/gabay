import 'fake-indexeddb/auto'
import { screen, waitFor } from '@testing-library/react'
import { beforeEach } from 'vitest'
import { db } from '../../data/db'
import type { Note, Rating, Review } from '../../lib/types'
import { renderAt } from '../../test/renderAt'
import { WeakTopics } from './WeakTopics'

const note = (id: string, subjectId = 's1'): Note => ({ id, subjectId, title: `Topic ${id}`, summary: '', priority: 2, paragraphs: [], keyTerms: [] })
const review = (noteId: string, rating: Rating, n = 0): Review => ({ id: `${noteId}${n}`, cardId: 'c', noteId, subjectId: 's1', rating, reviewedAt: n })
const page = (
  <>
    <WeakTopics />
    <p>Rest of the page</p>
  </>
)

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  await db.subjects.bulkPut([
    { id: 's1', name: 'Networks', mode: 'cs', examFormat: '' },
    { id: 's2', name: 'Anatomy', mode: 'nursing', examFormat: '' },
  ])
  await db.notes.bulkPut([note('a'), note('b', 's2'), note('c'), note('d'), note('e')])
})

test('shows the three weakest topics of all subjects, with percentage and subject', async () => {
  await db.reviews.bulkPut([
    review('a', 'good'), review('a', 'again', 1), review('a', 'good', 2), review('a', 'again', 3), // 50%
    review('b', 'again'), review('b', 'again', 1), review('b', 'again', 2), // 0%
    review('c', 'good'), review('c', 'good', 1), review('c', 'again', 2), // 67%
    review('d', 'good'), review('d', 'good', 1), review('d', 'good', 2), review('d', 'again', 3), // 75%
    review('e', 'again'), review('e', 'again', 1), // too few answers to say
  ])
  renderAt('/', '/', page)
  await screen.findByRole('heading', { level: 2, name: 'Weakest topics' })
  const rows = screen.getAllByRole('listitem')
  expect(rows).toHaveLength(3)
  expect(rows[0]).toHaveTextContent('Topic bWeak: 0% GoodAnatomy')
  expect(rows[1]).toHaveTextContent('Topic aOkay: 50% GoodNetworks')
  expect(rows[2]).toHaveTextContent('Topic cOkay: 67% Good')
  expect(screen.getByRole('link', { name: 'Topic b' })).toHaveAttribute('href', '/note/b')
})

test('shows nothing when no topic is weak', async () => {
  await db.reviews.put(review('e', 'good'))
  renderAt('/', '/', page)
  await waitFor(() => expect(screen.getByText('Rest of the page')).toBeInTheDocument())
  await new Promise((done) => setTimeout(done, 50)) // time for storage to answer
  expect(screen.queryByRole('heading')).toBeNull()
})
