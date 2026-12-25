// @vitest-environment node
import type { Card, Note } from './types.js'
import { addDays, gapAfter, localDay, newCard, nextReviewDay, rate, reviewQueue } from './schedule.js'

const TODAY = '2026-12-28'
const noon = new Date(2026, 11, 28, 12)

function card(id: string, more: Partial<Card> = {}): Card {
  const content = { id, subjectId: 's', noteId: 'n1', paragraphId: 'p', kind: 'definition' as const, question: id, answer: 'a' }
  return { ...newCard(content, TODAY), ...more }
}
const started = (id: string, more: Partial<Card> = {}) =>
  card(id, { startedOn: '2026-12-20', gapDays: 2, reviewedAt: new Date(2026, 11, 20).getTime(), ...more })
const note = (id: string, priority: 1 | 2 | 3): Note => ({ id, subjectId: 's', title: id, summary: '', priority, paragraphs: [], keyTerms: [] })
const notes = [note('n1', 1), note('n2', 3)]
const ids = (cards: Card[]) => cards.map((c) => c.id)

test('Good three times gives gaps of 2, 4 and 8 days', () => {
  const first = rate(card('a'), 'good', noon)
  const second = rate(first, 'good', new Date(2026, 11, 30, 12))
  const third = rate(second, 'good', new Date(2027, 0, 3, 12))
  expect([first, second, third].map((c) => [c.gapDays, c.dueDate])).toEqual([[2, '2026-12-30'], [4, '2027-01-03'], [8, '2027-01-11']])
})

test('Again, Hard and Good always give three different days', () => {
  for (const gap of [0, 1, 2, 4, 8]) {
    const gaps = (['again', 'hard', 'good'] as const).map((rating) => gapAfter(gap, rating))
    expect(gaps).toEqual(gaps.toSorted((a, b) => a - b))
    expect(new Set(gaps).size).toBe(3)
  }
})

test('Hard keeps the gap, at least one day; Again starts over today', () => {
  expect(rate(card('a'), 'hard', noon)).toMatchObject({ gapDays: 1, dueDate: '2026-12-29' })
  expect(rate(started('a', { gapDays: 4 }), 'hard', noon)).toMatchObject({ gapDays: 4, dueDate: '2027-01-01' })
  expect(rate(started('a', { gapDays: 4 }), 'again', noon)).toMatchObject({ gapDays: 0, dueDate: TODAY })
})

test('rating returns a new card and remembers the first day only once', () => {
  const fresh = card('a')
  const rated = rate(fresh, 'good', noon)
  expect(fresh.startedOn).toBeUndefined()
  expect(rated).toMatchObject({ startedOn: TODAY, reviewedAt: noon.getTime() })
  expect(rate(rated, 'good', new Date(2026, 11, 29)).startedOn).toBe(TODAY)
})

test('days are calendar days where the student is', () => {
  expect(localDay(new Date(2026, 11, 28, 23, 59))).toBe(TODAY)
  expect(localDay(new Date(2026, 11, 29, 0, 1))).toBe('2026-12-29')
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
})

test('the queue holds only cards that are due', () => {
  const cards = [started('late', { dueDate: '2026-12-20' }), started('today', { dueDate: TODAY }), started('later', { dueDate: '2026-12-29' })]
  expect(ids(reviewQueue(cards, notes, TODAY))).toEqual(['late', 'today'])
})

test('order: older cards, then new ones by study order, then cards missed today', () => {
  const missed = rate(started('missed', { dueDate: TODAY }), 'again', noon)
  const cards = [missed, card('new-low'), card('new-high', { noteId: 'n2' }), started('old', { dueDate: '2026-12-27' })]
  expect(ids(reviewQueue(cards, notes, TODAY))).toEqual(['old', 'new-high', 'new-low', 'missed'])
})

test('two missed cards take turns', () => {
  const a = rate(card('a'), 'again', noon)
  const b = rate(card('b'), 'again', new Date(noon.getTime() + 1))
  expect(ids(reviewQueue([b, a], notes, TODAY))).toEqual(['a', 'b'])
  expect(ids(reviewQueue([b, rate(a, 'again', new Date(noon.getTime() + 2))], notes, TODAY))).toEqual(['b', 'a'])
})

test('at most 20 new cards a day, unless the student asks for one note', () => {
  const fresh = Array.from({ length: 30 }, (_, i) => card(`new-${i}`))
  const begun = Array.from({ length: 5 }, (_, i) => rate(card(`begun-${i}`), 'good', noon))
  expect(reviewQueue(fresh, notes, TODAY)).toHaveLength(20)
  expect(reviewQueue([...fresh, ...begun], notes, TODAY)).toHaveLength(15)
  expect(reviewQueue(fresh, notes, TODAY, Infinity)).toHaveLength(30)
})

test('says when the next card comes back', () => {
  expect(nextReviewDay([], TODAY)).toBeUndefined()
  expect(nextReviewDay([started('a', { dueDate: '2027-01-03' }), started('b', { dueDate: '2026-12-30' })], TODAY)).toBe('2026-12-30')
  expect(nextReviewDay([started('a', { dueDate: '2027-01-03' }), card('held back')], TODAY)).toBe('2026-12-29')
})

test("the student's own new cards come before the ones in the samples", () => {
  const cards = [card('sample', { subjectId: 'sample-cs', noteId: 'n2' }), card('own', { noteId: 'n1' })]
  expect(ids(reviewQueue(cards, notes, TODAY, 1))).toEqual(['own'])
})
