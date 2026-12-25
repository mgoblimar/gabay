import 'fake-indexeddb/auto'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, vi } from 'vitest'
import { db, setExamDay } from '../../data/db'
import { formatDay } from '../../lib/formatDay'
import { addDays, localDay, newCard } from '../../lib/schedule'
import type { Card, Note, Rating, Review } from '../../lib/types'
import { MapPage } from './MapPage'

const today = localDay(new Date())
const note = (id: string, title: string, text = 'Text', subjectId = 's1'): Note => ({
  id, subjectId, title, summary: 's', priority: 2, keyTerms: [], paragraphs: [{ id: `${id}-p`, text, isCode: false, sourceId: 'src', page: 1 }],
})
const card = (id: string, noteId: string, more: Partial<Card> = {}): Card => ({
  ...newCard({ id, subjectId: 's1', noteId, paragraphId: `${noteId}-p`, kind: 'definition', question: 'Q?', answer: 'A' }, today), ...more,
})
let clock = 0
function reviews(noteId: string, ratings: Rating[], subjectId = 's1'): Review[] {
  return ratings.map((rating) => ({ id: `r${++clock}`, cardId: 'c', noteId, subjectId, rating, reviewedAt: clock }))
}

/** jsdom has no layout, so the test says how wide the map is. */
class FakeResizeObserver {
  constructor(private report: (entries: { contentRect: { width: number } }[]) => void) {}
  observe() {
    this.report([{ contentRect: { width: 640 } }])
  }
  disconnect() {}
}
vi.stubGlobal('ResizeObserver', FakeResizeObserver)

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  await db.subjects.bulkPut([
    { id: 's1', name: 'Networks', mode: 'cs', examFormat: '' },
    { id: 's2', name: 'Anatomy', mode: 'nursing', examFormat: '' },
  ])
  await db.notes.bulkPut([note('n1', 'Routing', 'See [[Switching]].'), note('n2', 'Switching'), note('n3', 'Subnets'), note('n4', 'Bones', 'Text', 's2')])
})

function open(address = '/map/s1') {
  return render(
    <MemoryRouter initialEntries={[address]}>
      <Routes>
        <Route path="/map" element={<MapPage />} />
        <Route path="/map/:subjectId" element={<MapPage />} />
        <Route path="/note/:noteId" element={<h1>The note</h1>} />
      </Routes>
    </MemoryRouter>,
  )
}
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const rows = () => within(screen.getByRole('region', { name: 'Topics, weakest first' })).getAllByRole('listitem')

test('the list shows topics weakest first, with the percentage and level in words', async () => {
  await db.reviews.bulkPut([...reviews('n1', ['good', 'good', 'good']), ...reviews('n2', ['again', 'again', 'good']), ...reviews('n3', ['good'])])
  open()
  await heading('Map of Networks')
  expect(rows().map((row) => within(row).getAllByRole('link')[0]!.textContent)).toEqual(['Switching', 'Routing', 'Subnets'])
  expect(rows()[0]).toHaveTextContent('Weak: 33% Good')
  expect(rows()[1]).toHaveTextContent('Strong: 100% Good')
  expect(rows()[2]).toHaveTextContent('Score after 2 more answers')
  expect(rows()[1]).toHaveTextContent('Linked with Switching')
})

test('Review these opens the weakest topic that has cards today', async () => {
  await db.reviews.bulkPut([...reviews('n1', ['again', 'again', 'again']), ...reviews('n2', ['good', 'again', 'again'])])
  await db.cards.bulkPut([
    card('a', 'n1', { startedOn: '2026-01-01', dueDate: addDays(today, 1) }),
    card('b', 'n2'),
    card('c', 'n2'),
  ])
  open()
  expect(await screen.findByRole('link', { name: 'Review these' })).toHaveAttribute('href', '/review/n2')
  expect(rows()[0]).toHaveTextContent('Cards come back tomorrow')
  expect(within(rows()[1]!).getByRole('link', { name: 'Review 2 cards of Switching' })).toHaveAttribute('href', '/review/n2')
})

test('when no weak topic has cards today, the button offers the note instead of an empty review', async () => {
  await db.reviews.bulkPut(reviews('n1', ['again', 'again', 'again']))
  await db.cards.put(card('a', 'n1', { startedOn: '2026-01-01', dueDate: addDays(today, 3) }))
  open()
  expect(await screen.findByRole('link', { name: 'Read Routing' })).toHaveAttribute('href', '/note/n1')
  expect(screen.queryByRole('link', { name: 'Review these' })).toBeNull()
})

test('before any review, the page says what will appear and points to the review', async () => {
  await db.cards.put(card('a', 'n1'))
  open()
  await heading('Map of Networks')
  expect(screen.getByText(/Review some cards first/)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Start reviewing' })).toHaveAttribute('href', '/review/n1')
})

test('when every reviewed topic is strong, the page says so', async () => {
  await db.reviews.bulkPut(reviews('n1', ['good', 'good', 'good']))
  open()
  expect(await screen.findByText(/No weak topics so far. 1 of 3 topics has a score, and it is Strong./)).toBeInTheDocument()
})

test('one answer is too early for a verdict, and the page says what is needed', async () => {
  await db.reviews.bulkPut(reviews('n1', ['good']))
  await db.cards.put(card('a', 'n2'))
  open()
  await heading('Map of Networks')
  expect(screen.queryByText(/No weak topics/)).toBeNull()
  expect(screen.getByText(/After 3 answers in a topic, you see if it is weak/)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Start reviewing' })).toHaveAttribute('href', '/review/n2')
})

test('tapping a bubble opens its note, and the drawing adds nothing to the tab order', async () => {
  const { container } = open()
  await heading('Map of Networks')
  const svg = await waitFor(() => container.querySelector('svg') ?? Promise.reject(new Error('no map yet')))
  expect(svg).toHaveAttribute('aria-hidden', 'true')
  expect(svg.querySelectorAll('line')).toHaveLength(1)
  expect(svg.querySelectorAll('a')).toHaveLength(3)
  for (const bubble of svg.querySelectorAll('a')) expect(bubble).toHaveAttribute('tabindex', '-1')
  await userEvent.click(within(svg as unknown as HTMLElement).getByText('Subnets', { selector: 'text' }))
  await heading('The note')
})

test('switching subjects changes the address and never mixes topics', async () => {
  open()
  await heading('Map of Networks')
  expect(screen.getByRole('link', { name: 'Networks' })).toHaveAttribute('aria-current', 'page')
  await userEvent.click(screen.getByRole('link', { name: 'Anatomy' }))
  await heading('Map of Anatomy')
  expect(rows()).toHaveLength(1)
})

test('without a subject in the address, the map opens the one reviewed last', async () => {
  await db.reviews.bulkPut([...reviews('n1', ['good']), ...reviews('n4', ['good'], 's2')])
  open('/map')
  await heading('Map of Anatomy')
  expect(screen.getByRole('link', { name: 'Anatomy' })).toHaveAttribute('aria-current', 'page')
})

test('a deleted subject, a subject without notes and an empty vault each say what to do', async () => {
  const { unmount } = open('/map/gone')
  await heading("This subject isn't here")
  expect(screen.getByRole('link', { name: 'Networks' })).toBeInTheDocument()
  unmount()

  await db.notes.clear()
  const second = open()
  expect(await screen.findByText(/no finished topics yet/)).toBeInTheDocument()
  second.unmount()

  await db.subjects.clear()
  open('/map')
  await heading('No topics to map yet')
  expect(screen.getByRole('link', { name: 'Add notes' })).toHaveAttribute('href', '/add')
})

test('with nothing reviewed, the button opens cards of this subject, or a note when no cards are left today', async () => {
  await db.cards.put(card('b', 'n4', { subjectId: 's2' }))
  const { unmount } = open('/map/s2')
  expect(await screen.findByRole('link', { name: 'Start reviewing' })).toHaveAttribute('href', '/review/n4')
  unmount()
  await db.cards.clear()
  open('/map/s2')
  expect(await screen.findByRole('link', { name: 'Read Bones' })).toHaveAttribute('href', '/note/n4')
})

test('a careless miss gives no score, and the page says why', async () => {
  await db.reviews.bulkPut(reviews('n1', ['again']).map((review) => ({ ...review, reason: 'careless' as const })))
  open()
  await heading('Map of Networks')
  expect(rows()[0]).toHaveTextContent('No score yet')
  expect(screen.getByText(/Misread and careless misses don't count/)).toBeInTheDocument()
})

test('the whole subject can be reviewed from its map, if it has cards today', async () => {
  await db.cards.bulkPut([card('a', 'n1'), card('b', 'n2')])
  open()
  expect(await screen.findByRole('link', { name: 'Review this subject (2 cards)' })).toHaveAttribute('href', '/review/subject/s1')
  await userEvent.click(screen.getByRole('link', { name: 'Anatomy' }))
  await heading('Map of Anatomy')
  expect(screen.queryByRole('link', { name: /Review this subject/ })).toBeNull()
})

test('the map says the day a card comes back before the exam', async () => {
  await setExamDay('s1', addDays(today, 2))
  await db.reviews.bulkPut(reviews('n1', ['again', 'again', 'again']))
  await db.cards.put(card('a', 'n1', { startedOn: '2026-01-01', gapDays: 8, reviewedAt: Date.now(), dueDate: addDays(today, 8) }))
  open()
  // Seen inside the last 3 days, so it is finished and no later date is promised.
  await heading('Map of Networks')
  expect(screen.queryByText(/Cards come back/)).toBeNull()
  await setExamDay('s1', addDays(today, 6))
  expect(await screen.findByText(/Cards come back/)).not.toHaveTextContent(formatDay(addDays(today, 8), today))
})
