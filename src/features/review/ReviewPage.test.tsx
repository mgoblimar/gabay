import 'fake-indexeddb/auto'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, vi } from 'vitest'
import { db, reviewCard, setExamDay } from '../../data/db'
import { formatDay } from '../../lib/formatDay'
import { addDays, localDay, newCard } from '../../lib/schedule'
import type { Card, Note } from '../../lib/types'
import { NotePage } from '../note/NotePage'
import { ReviewPage } from './ReviewPage'

const paragraph = (id: string) => ({ id, text: `Text of ${id}`, isCode: false, sourceId: 'src', page: 1 })
const note = (id: string, title: string): Note => ({
  id, subjectId: 's1', title, summary: 's', priority: 2, paragraphs: [paragraph(`${id}-p1`), paragraph(`${id}-p2`)], keyTerms: [],
})
function card(id: string, more: Partial<Card> = {}): Card {
  const content = { id, subjectId: 's1', noteId: 'n1', paragraphId: 'n1-p2', kind: 'definition' as const, question: `Question ${id}?`, answer: `Answer ${id}` }
  return { ...newCard(content, '2026-01-01'), ...more }
}
const nursing = card('a', { kind: 'situation', choices: ['Wrong one', 'Answer a', 'Wrong two', 'Wrong three'], rationale: 'Because of a.' })

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  await db.subjects.put({ id: 's1', name: 'Networks', mode: 'cs', examFormat: '' })
  await db.notes.bulkPut([note('n1', 'Alpha'), note('n2', 'Beta')])
})

function open(address = '/review') {
  return render(
    <MemoryRouter initialEntries={[address]}>
      <Routes>
        <Route path="/review" element={<ReviewPage />} />
        <Route path="/review/:noteId" element={<ReviewPage />} />
        <Route path="/review/subject/:subjectId" element={<ReviewPage />} />
        <Route path="/note/:noteId" element={<NotePage />} />
      </Routes>
    </MemoryRouter>,
  )
}
const today = localDay(new Date())
const question = (name: string) => screen.findByRole('heading', { level: 1, name })
const click = async (name: string | RegExp) => userEvent.click(await screen.findByRole('button', { name }))

test('the answer stays hidden until asked for, and each rating says when the card returns', async () => {
  await db.cards.put(card('a', { startedOn: '2026-01-01', gapDays: 2, reviewedAt: 1, code: 'print(1)' }))
  open()
  await question('Question a?')
  expect(screen.getByText('print(1)')).toBeInTheDocument()
  expect(screen.queryByText('Answer a')).toBeNull()
  await click('Show answer')
  expect(screen.getByText('Answer a')).toBeInTheDocument()
  const names = within(screen.getByRole('group', { name: 'How well did you know it?' })).getAllByRole('button').map((b) => b.textContent)
  expect(names).toEqual(['Againtoday', 'Hard2 days', 'Good4 days'])
})

test('Good moves on to the next card and counts down', async () => {
  await db.cards.bulkPut([card('a'), card('b')])
  open()
  await question('Question a?')
  expect(screen.getByText('2 left')).toBeInTheDocument()
  await click('Show answer')
  await click(/^Good/)
  await waitFor(async () => expect(await question('Question b?')).toHaveFocus())
  expect(screen.getByText('1 left')).toBeInTheDocument()
  expect(screen.queryByText('Answer b')).toBeNull()
  expect(await db.cards.get('a')).toMatchObject({ gapDays: 2 })
})

test('two quick taps on Good save one review and skip nothing', async () => {
  await db.cards.bulkPut([card('a'), card('b')])
  open()
  await click('Show answer')
  await userEvent.dblClick(screen.getByRole('button', { name: /^Good/ }))
  await question('Question b?')
  expect(await db.reviews.count()).toBe(1)
})

test('a missed card asks why, saves the reason and comes back last', async () => {
  await db.cards.bulkPut([card('a'), card('b')])
  open()
  await click('Show answer')
  await click(/^Again/)
  expect(await screen.findByRole('group', { name: 'Why did you miss it?' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { level: 1, name: 'Question a?' })).toBeInTheDocument()
  await click(/^Misread/)
  expect(screen.getByRole('button', { name: /^Misread/ })).toHaveAttribute('aria-pressed', 'true')
  await waitFor(async () => expect(await db.reviews.toArray()).toMatchObject([{ rating: 'again', reason: 'misread' }]))
  await click('Next card')
  await question('Question b?')
  await click('Show answer')
  await click(/^Good/)
  await question('Question a?')
})

test('a missed card that is the only one left starts over with its answer hidden', async () => {
  await db.cards.put(card('a'))
  open()
  await click('Show answer')
  await click(/^Again/)
  await click('Next card')
  await question('Question a?')
  expect(screen.queryByText('Answer a')).toBeNull()
})

test('Show me where leads after Misread and Didn\'t know, Next card after Careless', async () => {
  await db.cards.put(card('a'))
  open()
  await click('Show answer')
  await click(/^Again/)
  const isMain = (element: HTMLElement) => !element.classList.contains('button-quiet')
  const where = await screen.findByRole('link', { name: 'Show me where' })
  const next = screen.getByRole('button', { name: 'Next card' })
  await click(/^Didn't know/)
  expect([isMain(where), isMain(next)]).toEqual([true, false])
  await click(/^Careless/)
  expect([isMain(where), isMain(next)]).toEqual([false, true])
})

test('Show me where opens the exact paragraph, and Back to review goes on with the next card', async () => {
  const scroll = vi.spyOn(Element.prototype, 'scrollIntoView')
  await db.cards.bulkPut([card('a'), card('b')])
  open()
  await click('Show answer')
  await click(/^Again/)
  await userEvent.click(await screen.findByRole('link', { name: 'Show me where' }))
  const answer = await screen.findByRole('region', { name: 'The paragraph that answers your card' })
  expect(within(answer).getByText('Text of n1-p2')).toBeInTheDocument()
  expect(within(answer).queryByText('Text of n1-p1')).toBeNull()
  expect(answer).toHaveTextContent('This answers: Question a?')
  await waitFor(() => expect(answer).toHaveFocus())
  expect(scroll).toHaveBeenCalled()
  await userEvent.click(within(answer).getByRole('link', { name: 'Back to review' }))
  await question('Question b?')
})

test('reviewing one note stays with that note, also after Show me where', async () => {
  await db.cards.bulkPut([card('a', { noteId: 'n2', paragraphId: 'n2-p1' }), card('b'), card('c')])
  open('/review/n1')
  await question('Question b?')
  expect(screen.getByText('2 left')).toBeInTheDocument()
  await click('Show answer')
  await click(/^Again/)
  await userEvent.click(await screen.findByRole('link', { name: 'Show me where' }))
  expect(await screen.findByRole('link', { name: 'Back to review' })).toHaveAttribute('href', '/review/n1')
})

test('nursing: the right choice shows the rationale and asks how sure you were', async () => {
  await db.cards.put(nursing)
  open()
  await question('Question a?')
  expect(screen.queryByRole('button', { name: 'Show answer' })).toBeNull()
  await click('Answer a')
  expect(await screen.findByText('Right')).toBeInTheDocument()
  expect(screen.getByText('Because of a.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^Again/ })).toBeNull()
  await click(/^Good/)
  await waitFor(async () => expect(await db.cards.get('a')).toMatchObject({ gapDays: 2 }))
})

test('nursing: a wrong choice names the right one and counts as a miss by itself', async () => {
  await db.cards.put(nursing)
  open()
  await click('Wrong two')
  expect(await screen.findByText('Not quite')).toBeInTheDocument()
  expect(screen.getByText('Answer a').closest('li')).toHaveTextContent('Right answer')
  expect(screen.getByText('Wrong two').closest('li')).toHaveTextContent('Your choice')
  expect(screen.getByText('Because of a.')).toBeInTheDocument()
  expect(await screen.findByRole('group', { name: 'Why did you miss it?' })).toBeInTheDocument()
  await waitFor(async () => expect(await db.reviews.toArray()).toMatchObject([{ rating: 'again' }]))
})

test('works with the keyboard alone', async () => {
  await db.cards.bulkPut([nursing, card('b'), card('c')])
  open()
  await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveFocus())
  await userEvent.keyboard('2')
  await screen.findByText('Right')
  await userEvent.keyboard('3')
  await waitFor(async () => expect(await question('Question b?')).toHaveFocus())
  await userEvent.keyboard('3') // no answer shown yet, so nothing to rate
  await userEvent.keyboard(' ')
  await screen.findByText('Answer b')
  await userEvent.keyboard('1')
  expect(await screen.findByRole('group', { name: 'Why did you miss it?' })).toBeInTheDocument()
  expect((await db.reviews.toArray()).map((review) => review.rating).toSorted()).toEqual(['again', 'good'])
})

test('number keys do nothing while focus is outside the card', async () => {
  await db.cards.put(nursing)
  open()
  const heading = await question('Question a?')
  await waitFor(() => expect(heading).toHaveFocus()) // a new card takes the focus a moment after it appears
  screen.getByRole('link', { name: 'Stop' }).focus()
  await userEvent.keyboard('1')
  expect(await db.reviews.count()).toBe(0)
})

test('the last page lists what was reviewed today and what was missed', async () => {
  await db.cards.bulkPut([card('a'), card('b', { noteId: 'n2', paragraphId: 'n2-p1' })])
  const [a, b] = [(await db.cards.get('a'))!, (await db.cards.get('b'))!]
  const now = Date.now()
  await reviewCard(a, 'again', new Date(now - 2))
  await reviewCard((await db.cards.get('a'))!, 'good', new Date(now - 1))
  await reviewCard(b, 'good', new Date(now))
  open()
  expect(await screen.findByRole('heading', { level: 1, name: 'Done for today' })).toBeInTheDocument()
  expect((await screen.findAllByRole('listitem')).map((item) => item.textContent)).toEqual(['Alpha1 card, 1 missed', 'Beta1 card'])
  expect(screen.getByText(`Your next review is ${formatDay(addDays(today, 2), today)}.`)).toBeInTheDocument()
})

test('with nothing due it says when to come back', async () => {
  await db.cards.put(card('a', { startedOn: '2026-01-01', gapDays: 4, dueDate: '2099-01-04', reviewedAt: 1 }))
  open()
  expect(await screen.findByRole('heading', { level: 1, name: 'Nothing to review today' })).toBeInTheDocument()
  expect(screen.getByText('Your next review is on Sunday, January 4.')).toBeInTheDocument()
})

test('without any cards it points to notes', async () => {
  open()
  expect(await screen.findByRole('heading', { level: 1, name: 'No cards yet' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Add notes' })).toHaveAttribute('href', '/add')
})

test('a rating that cannot be saved says so and keeps the card', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  await db.cards.put(card('a'))
  open()
  await click('Show answer')
  vi.spyOn(db.reviews, 'put').mockRejectedValueOnce(new Error('QuotaExceededError'))
  await click(/^Good/)
  expect(await screen.findByRole('alert')).toHaveTextContent('could not be saved')
  expect(screen.getByRole('button', { name: /^Good/ })).toBeInTheDocument()
})

test('finishing one note names it and offers the cards that are left elsewhere', async () => {
  await db.cards.bulkPut([card('a'), card('b', { noteId: 'n2', paragraphId: 'n2-p1' })])
  open('/review/n1')
  await click('Show answer')
  await click(/^Good/)
  expect(await screen.findByRole('heading', { level: 1, name: 'Done with Alpha' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('link', { name: 'Review 1 more card' }))
  await question('Question b?')
})

test('the key hint only names buttons that are there', async () => {
  await db.cards.put(nursing)
  open()
  await click('Answer a')
  expect(await screen.findByText('Keys: 2 Hard, 3 Good')).toBeInTheDocument()
})

test('a reason that cannot be saved says so', async () => {
  await db.cards.put(card('a'))
  open()
  await click('Show answer')
  await click(/^Again/)
  await screen.findByText('Why did you miss it?')
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(db.reviews, 'update').mockRejectedValue(new Error('full'))
  await click(/^Misread/)
  expect(await screen.findByRole('alert')).toHaveTextContent('could not be saved')
  vi.restoreAllMocks()
})

test('after a wrong choice, the text that takes focus also gives the right answer', async () => {
  await db.cards.put(nursing)
  open()
  await click('Wrong one')
  await screen.findByText('Not quite')
  expect(document.activeElement).toHaveTextContent('The right answer is: Answer a')
})

async function retype(name: string, text: string): Promise<void> {
  const box = await screen.findByRole('textbox', { name })
  await userEvent.clear(box)
  await userEvent.type(box, text)
}

test('a wrong card can be corrected after its answer is shown, and still be rated', async () => {
  await db.cards.bulkPut([card('a'), card('b')])
  open()
  await question('Question a?')
  expect(screen.queryByRole('button', { name: 'Edit card' })).toBeNull() // it would show the answer
  await click('Show answer')
  await click('Edit card')
  await retype('Answer', 'Better 123') // the digits are also the keys for rating
  await click('Save')
  await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull())
  expect(await screen.findByText('Better 123')).toBeInTheDocument()
  expect(await db.reviews.count()).toBe(0)
  await click(/^Good/)
  await question('Question b?')
  expect(await db.cards.get('a')).toMatchObject({ answer: 'Better 123', gapDays: 2 })
})

test('a wrong card can be deleted during review', async () => {
  await db.cards.bulkPut([card('a'), card('b')])
  open()
  await click('Show answer')
  await click('Delete card')
  await click('Yes, delete')
  await waitFor(async () => expect(await question('Question b?')).toHaveFocus())
  expect(screen.queryByText('Answer b')).toBeNull()
  expect(screen.getByText('1 left')).toBeInTheDocument()
})

test('correcting the right choice to the one that was picked takes the miss back', async () => {
  await db.cards.put(nursing)
  open()
  await click('Wrong one')
  await screen.findByText('Not quite')
  await waitFor(async () => expect(await db.reviews.count()).toBe(1))
  await click('Edit card')
  await userEvent.click(screen.getByRole('radio', { name: 'Choice 1 is right' }))
  await click('Save')
  expect(await screen.findByText('Right')).toBeInTheDocument()
  await waitFor(async () => expect(await db.reviews.count()).toBe(0))
  expect(screen.queryByText('Why did you miss it?')).toBeNull()
  await click('Next card')
  await question('Question a?')
  expect(screen.getByRole('button', { name: 'Wrong one' })).toBeInTheDocument()
})

test('changing the words of the picked choice keeps it picked', async () => {
  await db.cards.put(nursing)
  open()
  await click('Answer a')
  await click('Edit card')
  await retype('Choice 2', 'Answer z')
  await click('Save')
  expect(await screen.findByText('Right answer')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /^Good/ })).toBeInTheDocument()
  expect(await db.reviews.count()).toBe(0)
})

test('if the picked choice is no longer the right one, the card is asked again', async () => {
  await db.cards.put(nursing)
  open()
  await click('Answer a')
  await click('Edit card')
  await userEvent.click(screen.getByRole('radio', { name: 'Choice 3 is right' }))
  await click('Save')
  expect(await screen.findByRole('button', { name: 'Wrong two' })).toBeInTheDocument()
  expect(await db.reviews.count()).toBe(0)
})

test('Review this subject shows all its cards and no others, also after Show me where', async () => {
  await db.subjects.put({ id: 's2', name: 'Anatomy', mode: 'nursing', examFormat: '' })
  await db.cards.bulkPut([
    ...Array.from({ length: 25 }, (_, i) => card(`c${i + 10}`)),
    card('other', { subjectId: 's2', noteId: 'n9' }),
  ])
  open('/review/subject/s1')
  expect(await screen.findByText('25 left')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Stop' })).toHaveAttribute('href', '/')
  await click('Show answer')
  await click(/^Again/)
  await userEvent.click(await screen.findByRole('link', { name: 'Show me where' }))
  expect(await screen.findByRole('link', { name: 'Back to review' })).toHaveAttribute('href', '/review/subject/s1')
})

test('finishing a subject names it and lists only its topics', async () => {
  await db.cards.put(card('a'))
  open('/review/subject/s1')
  await click('Show answer')
  await click(/^Good/)
  expect(await screen.findByRole('heading', { level: 1, name: 'Done with Networks' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Alpha' })).toBeInTheDocument()
})

test('with an exam ahead, the ratings show the real gap, and "done" on the last day', async () => {
  await setExamDay('s1', addDays(today, 5))
  await db.cards.put(card('a', { startedOn: '2026-01-01', gapDays: 4, reviewedAt: 1 }))
  open()
  await click('Show answer')
  expect(screen.getByRole('button', { name: /^Hard/ })).toHaveTextContent('Hard4 days')
  expect(screen.getByRole('button', { name: /^Good/ })).toHaveTextContent('Good4 days')
  await setExamDay('s1', addDays(today, 1))
  await waitFor(() => expect(screen.getByRole('button', { name: /^Good/ })).toHaveTextContent('Gooddone'))
  expect(screen.getByRole('button', { name: /^Again/ })).toHaveTextContent('Againtoday')
})
