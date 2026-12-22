import 'fake-indexeddb/auto'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach } from 'vitest'
import { addSamplesOnce, db, reviewCard, saveNewBuild } from '../../data/db'
import { renderAt } from '../../test/renderAt'
import { HomePage } from './HomePage'

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
})

const open = () => renderAt('/', '/', <HomePage />)

test('lists topics by priority, highest first', async () => {
  await addSamplesOnce()
  open()
  const subject = await screen.findByRole('region', { name: 'Data Structures (sample)' })
  await within(subject).findByRole('link', { name: 'Stacks' })
  expect(within(within(subject).getByRole('list')).getAllByRole('link').map((link) => link.textContent)).toEqual([
    'Big-O Notation', 'Stacks', 'Arrays', 'Linked Lists', 'Queues',
  ])
  expect(within(subject).getAllByText('Study first')).toHaveLength(2)
})

test('deleting asks first and names the subject', async () => {
  await addSamplesOnce()
  open()
  const subject = await screen.findByRole('region', { name: 'Data Structures (sample)' })
  await userEvent.click(within(subject).getByRole('button', { name: 'Delete subject' }))
  expect(within(subject).getByText(/Delete Data Structures \(sample\) and its 5 notes\?/)).toBeInTheDocument()
  await userEvent.click(within(subject).getByRole('button', { name: 'Keep it' }))
  expect(await db.subjects.count()).toBe(2)

  await userEvent.click(within(subject).getByRole('button', { name: 'Delete subject' }))
  await userEvent.click(within(subject).getByRole('button', { name: 'Yes, delete' }))
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Data Structures (sample)' })).toBeNull())
  expect(await db.subjects.count()).toBe(1)
})

test('an empty vault points to Add notes', async () => {
  open()
  expect(await screen.findByRole('link', { name: 'Add your first notes' })).toHaveAttribute('href', '/add')
})

test('each subject offers its most important topic as the place to start', async () => {
  await addSamplesOnce()
  open()
  const start = await screen.findByRole('link', { name: 'Start with Big-O Notation' })
  expect(start).toHaveAttribute('href', '/note/sample-cs-note-1')
})

test('adding notes is one click from home', async () => {
  await addSamplesOnce()
  open()
  expect(await screen.findByRole('link', { name: 'Add notes' })).toHaveAttribute('href', '/add')
})

test('home offers "Finish 2 topics" when topics are left over', async () => {
  const subject = { id: 's1', name: 'Networks', mode: 'cs' as const, examFormat: '' }
  const topic = { title: 'DNS', summary: 's', priority: 2 as const, chunks: [1] }
  const left = (id: string) => ({ id, subjectId: 's1', topic, chunks: [], status: 'waiting' as const })
  await saveNewBuild({ subject, sources: [], pending: [left('a'), left('b')] })
  open()
  expect(await screen.findByRole('link', { name: 'Finish 2 topics' })).toHaveAttribute('href', '/build/s1')
})

test('reviewing is the main button when cards are due, with Add notes second', async () => {
  await addSamplesOnce()
  const [first, ...rest] = await db.cards.toArray()
  await db.cards.bulkDelete(rest.slice(2).map((card) => card.id))
  open()
  const review = await screen.findByRole('link', { name: 'Review 3 cards' })
  expect(review).toHaveAttribute('href', '/review')
  expect(review).not.toHaveClass('button-quiet')
  expect(screen.getByRole('link', { name: 'Add notes' })).toHaveClass('button-quiet')
  await reviewCard(first!, 'good', new Date())
  expect(await screen.findByRole('link', { name: 'Review 2 cards' })).toBeInTheDocument()
})

test('with nothing due, Add notes is the main button', async () => {
  await addSamplesOnce()
  await db.cards.clear()
  open()
  expect(await screen.findByRole('link', { name: 'Add notes' })).not.toHaveClass('button-quiet')
  expect(screen.queryByRole('link', { name: /^Review/ })).toBeNull()
})
