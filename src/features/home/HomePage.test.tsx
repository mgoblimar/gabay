import 'fake-indexeddb/auto'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach } from 'vitest'
import { addSamplesOnce, db, reviewCard, saveNewBuild, setExamDay } from '../../data/db'
import { dayName, formatDay } from '../../lib/formatDay'
import { addDays, localDay, newCard } from '../../lib/schedule'
import type { Card } from '../../lib/types'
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

test('a subject shows its course, unless it is another course', async () => {
  await db.subjects.bulkPut([
    { id: 's1', name: 'Networks', mode: 'cs', examFormat: '' },
    { id: 's2', name: 'Biology', mode: 'other', examFormat: '' },
  ])
  open()
  const head = async (name: string) => (await screen.findByRole('heading', { name })).parentElement
  expect(await head('Networks')).toHaveTextContent('Computer Science')
  expect((await head('Biology'))!.querySelector('p')).toBeNull()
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

describe('the exam date', () => {
  const today = localDay(new Date())
  const inDays = (count: number) => addDays(today, count)
  const card = (id: string): Card =>
    newCard({ id, subjectId: 's1', noteId: 'n1', paragraphId: 'p', kind: 'definition', question: 'Q?', answer: 'A' }, today)

  beforeEach(async () => {
    await db.subjects.put({ id: 's1', name: 'Networks', mode: 'cs', examFormat: '' })
    await db.cards.bulkPut(Array.from({ length: 24 }, (_, i) => card(`c${i}`)))
  })

  test('can be added, and then shows the days left and the plan', async () => {
    open()
    await userEvent.click(await screen.findByRole('button', { name: 'Add exam date' }))
    const field = screen.getByLabelText('When is the exam?')
    expect(field).toHaveFocus()
    fireEvent.change(field, { target: { value: inDays(13) } })
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText(`Exam ${formatDay(inDays(13), today)}`)).toBeInTheDocument()
    expect(screen.getByText('13 days left')).toBeInTheDocument()
    expect(screen.getByText(`24 new cards left: about 2 a day until ${dayName(inDays(11))}.`)).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Review 2 cards' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Change exam date' })).toHaveFocus()
  })

  test('a past or missing date is refused with a reason', async () => {
    open()
    await userEvent.click(await screen.findByRole('button', { name: 'Add exam date' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose a date.')
    fireEvent.change(screen.getByLabelText('When is the exam?'), { target: { value: inDays(-1) } })
    expect(await screen.findByRole('alert')).toHaveTextContent('That day is over. Choose today or later.')
    expect(await db.subjects.get('s1')).not.toHaveProperty('examDay')
  })

  test('can be removed', async () => {
    await setExamDay('s1', inDays(5))
    open()
    await userEvent.click(await screen.findByRole('button', { name: 'Change exam date' }))
    await userEvent.click(screen.getByRole('button', { name: 'Remove date' }))
    expect(await screen.findByRole('button', { name: 'Add exam date' })).toHaveFocus()
    expect(await db.subjects.get('s1')).not.toHaveProperty('examDay')
  })

  test('the last days say so in plain words', async () => {
    await setExamDay('s1', inDays(1))
    open()
    expect(await screen.findByText('Exam tomorrow')).toBeInTheDocument()
    expect(screen.getByText('24 new cards left, all for today.')).toBeInTheDocument()
    await setExamDay('s1', today)
    expect(await screen.findByText('Exam today')).toBeInTheDocument()
    expect(screen.queryByText(/new cards left/)).toBeNull()
  })

  test('after the exam it asks for the next one, and the cards leave the daily review', async () => {
    await setExamDay('s1', inDays(-1))
    open()
    expect(await screen.findByText('Exam done')).toBeInTheDocument()
    expect(screen.getByText('Its cards left your daily review. Add the next exam date to bring them back.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add next exam date' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^Review \d/ })).toBeNull()
    expect(screen.getByRole('link', { name: 'Review this subject (24 cards)' })).toHaveAttribute('href', '/review/subject/s1')
  })
})

describe('the backup reminder', () => {
  const daysAgo = (count: number) => Date.now() - count * 24 * 60 * 60 * 1000
  const own = { id: 's1', name: 'Networks', mode: 'cs' as const, examFormat: '' }

  test('says how old the last backup is and leads to a new one', async () => {
    await db.subjects.put(own)
    await db.settings.put({ key: 'lastBackup', value: { at: daysAgo(9), mark: 1 } })
    open()
    expect(await screen.findByText('Your last backup was 9 days ago.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Download a new one' })).toHaveAttribute('href', '/export')
  })

  test('says so when there never was a backup, but not in the first week', async () => {
    await db.subjects.put(own)
    await db.settings.put({ key: 'lastBackup', value: { at: daysAgo(3) } })
    open()
    await screen.findByRole('region', { name: 'Networks' })
    expect(screen.queryByRole('link', { name: /^Download a/ })).toBeNull()
    await db.settings.put({ key: 'lastBackup', value: { at: daysAgo(8) } })
    expect(await screen.findByText('Your notes are only in this browser.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Download a backup' })).toBeInTheDocument()
  })
})
