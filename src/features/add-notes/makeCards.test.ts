// @vitest-environment node
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, vi } from 'vitest'
import { db } from '../../data/db'
import { requestCards } from '../../lib/api'
import type { CardsDraft } from '../../lib/schemas'
import type { Note, Paragraph, Subject } from '../../lib/types'
import { getCardMaking } from './cardMaking'
import { makeCards } from './makeCards'

vi.mock('../../lib/api')
const cardsMock = vi.mocked(requestCards)

const subject: Subject = { id: 's1', name: 'Networks', mode: 'cs', examFormat: 'essay' }
const paragraph = (id: string): Paragraph => ({ id, text: id, isCode: false, sourceId: 'src', page: 1 })
const note: Note = { id: 'n1', subjectId: 's1', title: 'DNS', summary: 's', priority: 2, paragraphs: [paragraph('pa'), paragraph('pb')], keyTerms: [] }
const draft = (question: string, more: Partial<CardsDraft['cards'][number]> = {}) => ({ paragraph: 1, kind: 'definition' as const, question, answer: 'a', ...more })

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  await db.subjects.put(subject)
  await db.notes.put(note)
  cardsMock.mockReset().mockResolvedValue({ cards: [draft('One?'), draft('Two?', { paragraph: 2, code: 'x = 1' })] })
})
afterEach(() => {
  vi.restoreAllMocks()
})

test('saves cards that point to the paragraphs that answer them', async () => {
  await makeCards(note)
  expect(cardsMock).toHaveBeenCalledWith({
    mode: 'cs', examFormat: 'essay', title: 'DNS', chunks: [{ n: 1, text: 'pa', isCode: false }, { n: 2, text: 'pb', isCode: false }],
  })
  expect(await db.cards.toArray()).toMatchObject([
    { question: 'One?', noteId: 'n1', subjectId: 's1', paragraphId: 'pa', gapDays: 0 },
    { question: 'Two?', paragraphId: 'pb', code: 'x = 1' },
  ])
})

test('repeated questions and choices are dropped, and so are unknown paragraphs', async () => {
  const wrongChoices = ['x', 'y', 'z']
  cardsMock.mockResolvedValue({
    cards: [
      draft('One?', { wrongChoices }),
      draft('one? '),
      draft('Same choice twice?', { wrongChoices: ['x', 'X', 'z'] }),
      draft('Answer is also wrong?', { wrongChoices: ['A', 'y', 'z'] }),
      draft('Nowhere?', { paragraph: 9 }),
    ],
  })
  await makeCards(note)
  const cards = await db.cards.toArray()
  expect(cards.map((card) => card.question)).toEqual(['One?'])
  expect(cards[0]!.choices!.toSorted()).toEqual(['a', 'x', 'y', 'z'])
})

test('in another course, a card with a number the note does not have is dropped', async () => {
  const counted = { ...note, title: 'World War 2', paragraphs: [{ ...paragraph('pa'), text: 'The mean of 2, 4 and 9 is 5.' }] }
  const cards = [
    draft('What is the mean of 2, 4 and 9?', { answer: '5' }),
    draft('What is the mean of 2, 4 and 12?', { answer: 'a' }),
    draft('What is their sum?', { answer: '15' }),
    draft('When was World War 2?', { answer: 'a' }),
  ]
  cardsMock.mockResolvedValue({ cards })
  await db.subjects.put({ ...subject, mode: 'other' })
  await makeCards(counted)
  expect((await db.cards.toArray()).map((card) => card.question)).toEqual(['What is the mean of 2, 4 and 9?', 'When was World War 2?'])

  await db.cards.clear()
  await db.subjects.put(subject) // tracing code gives numbers the note never had
  await makeCards(counted)
  expect(await db.cards.count()).toBe(4)
})

test('asking twice at once makes one request', async () => {
  await Promise.all([makeCards(note), makeCards(note)])
  expect(cardsMock).toHaveBeenCalledOnce()
})

test('a failure is remembered for the note page, and a second try clears it', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  cardsMock.mockRejectedValueOnce(new Error('The AI took too long.'))
  await makeCards(note)
  expect(getCardMaking('n1')).toEqual({ isMaking: false, error: 'The AI took too long.' })
  const again = makeCards(note)
  expect(getCardMaking('n1')).toEqual({ isMaking: true })
  await again
  expect(getCardMaking('n1')).toEqual({ isMaking: false })
})

test('no usable card counts as a failure', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  cardsMock.mockResolvedValue({ cards: [draft('Nowhere?', { paragraph: 9 })] })
  await makeCards(note)
  expect(getCardMaking('n1').error).toBe('Gabay could not make cards for this note. Please try again.')
})

test('the same question about different code is not a repeat', async () => {
  const output = (code?: string) => draft('What does this print?', { kind: 'output', ...(code && { code }) })
  cardsMock.mockResolvedValue({ cards: [output('print(1)'), output('print(2)'), output('print(1)')] })
  await makeCards(note)
  expect((await db.cards.toArray()).map((card) => card.code)).toEqual(['print(1)', 'print(2)'])
})

test('a question about code that came without its code is dropped', async () => {
  cardsMock.mockResolvedValue({ cards: [draft('What does this print?', { kind: 'output' }), draft('Find the bug.', { kind: 'bug' }), draft('One?')] })
  await makeCards(note)
  expect((await db.cards.toArray()).map((card) => card.question)).toEqual(['One?'])
})

test('a card that asks what code prints is dropped when the code prints nothing', async () => {
  const output = (code: string) => draft('What does this print?', { kind: 'output', code })
  const bug = draft('Why does this print nothing?', { kind: 'bug', code: 'x = 1' })
  cardsMock.mockResolvedValue({ cards: [output('mid = 4 // 2\n# mid is 2'), output('print(4 // 2)'), bug] })
  await makeCards(note)
  expect((await db.cards.toArray()).map((card) => card.code)).toEqual(['print(4 // 2)', 'x = 1'])
})
