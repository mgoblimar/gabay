import { addDays, dueDay, newCard, newCardPlan, nextReviewDay, rate, reviewQueue, whenBack } from './schedule.js'
import type { Card, Day, Note, Rating } from './types.js'

const TODAY = '2026-12-26'
const EXAM = '2027-01-08'
const EVE = '2027-01-07'
const exams = new Map([['s', EXAM]])
const at = (day: Day) => new Date(`${day}T12:00:00`)

function card(id: string, more: Partial<Card> = {}): Card {
  const content = { id, subjectId: 's', noteId: 'n1', paragraphId: 'p', kind: 'definition' as const, question: id, answer: 'a' }
  return { ...newCard(content, TODAY), ...more }
}
const many = (count: number, more: Partial<Card> = {}) => Array.from({ length: count }, (_, i) => card(`c${i}`, more))
const note = (id: string, subjectId = 's'): Note => ({ id, subjectId, title: id, summary: '', priority: 1, paragraphs: [], keyTerms: [] })
const notes = [note('n1')]
/** A card that was started long ago and last rated on `day`. */
const ratedOn = (day: Day, gapDays: number, rating: Rating = 'good', id = 'a') =>
  rate(card(id, { startedOn: '2026-11-01', gapDays, reviewedAt: 1 }), rating, at(day))

test('a review that fits before the exam stays where it is', () => {
  expect(dueDay(ratedOn(TODAY, 2), EXAM)).toBe('2026-12-30')
  expect(dueDay(ratedOn(TODAY, 8), undefined)).toBe('2027-01-11')
})

test('a review that would fall on exam day or later comes in the 3 days before, spread out', () => {
  const days = Array.from({ length: 60 }, (_, i) => dueDay(ratedOn(TODAY, 8, 'good', `card-${i}`), EXAM))
  const counts = ['2027-01-05', '2027-01-06', EVE].map((day) => days.filter((d) => d === day).length)
  expect(counts.reduce((a, b) => a + b)).toBe(60)
  expect(Math.min(...counts)).toBeGreaterThan(10)
})

test('every rating before the last day gives a later review before the exam, and Good is never sooner than Hard', () => {
  for (let day = TODAY; day < EVE; day = addDays(day, 1)) {
    for (const gap of [0, 1, 2, 4, 8, 16]) {
      const fresh = (rating: Rating) => dueDay(rate(card('a', { gapDays: gap }), rating, at(day)), EXAM)
      expect(fresh('hard') > day && fresh('hard') < EXAM).toBe(true)
      expect(fresh('good') >= fresh('hard') && fresh('good') < EXAM).toBe(true)
    }
  }
})

test('after its last look a card is finished, but a miss still brings it back the same day', () => {
  expect(dueDay(ratedOn('2027-01-05', 8), EXAM) >= EXAM).toBe(true)
  expect(whenBack(card('a', { startedOn: '2026-11-01', gapDays: 1 }), 'good', at(EVE), EXAM)).toBeUndefined()
  expect(whenBack(card('a', { gapDays: 1 }), 'again', at(EVE), EXAM)).toBe(0)
  expect(whenBack(card('a', { gapDays: 2 }), 'good', at(TODAY), EXAM)).toBe(4)
  expect(whenBack(card('a', { gapDays: 2 }), 'good', at(EVE), undefined)).toBe(4)

  const finished = ratedOn(EVE, 1, 'hard')
  const missed = rate(card('m'), 'again', at(EXAM))
  expect(reviewQueue([finished], notes, EXAM, undefined, exams)).toEqual([])
  expect(reviewQueue([missed], notes, EXAM, undefined, exams)).toEqual([missed])
})

test('moving or removing the exam date loses nothing', () => {
  const rated = ratedOn(TODAY, 8)
  expect(rated.dueDate).toBe('2027-01-11')
  expect(dueDay(rated, EXAM) < EXAM).toBe(true)
  expect(dueDay(rated, '2027-01-20')).toBe('2027-01-11')
})

test('new cards are spread over the days left, ending 2 days before the exam', () => {
  expect(newCardPlan(many(60), EXAM, TODAY)).toEqual({ left: 60, perDay: 5, today: 5, lastDay: '2027-01-06' })
  expect(newCardPlan(many(150), '2026-12-29', TODAY)).toMatchObject({ perDay: 75, lastDay: '2026-12-27' })
  expect(newCardPlan(many(10), '2026-12-27', TODAY)).toMatchObject({ perDay: 10, lastDay: TODAY })
  expect(newCardPlan(many(10), TODAY, TODAY)).toMatchObject({ today: 0 })
})

test("today's number doesn't grow back while the student works through it", () => {
  const cards = many(60).map((c, i) => (i < 5 ? rate(c, 'good', at(TODAY)) : c))
  expect(newCardPlan(cards, EXAM, TODAY)).toMatchObject({ left: 55, perDay: 5, today: 0 })
})

test('exam subjects take their own number first, and the others fill up to 20', () => {
  const other = Array.from({ length: 30 }, (_, i) => card(`o${i}`, { subjectId: 'other', noteId: 'n2' }))
  const queue = reviewQueue([...other, ...many(60)], [...notes, note('n2', 'other')], TODAY, undefined, exams)
  expect(queue.map((c) => c.subjectId)).toEqual([...Array(5).fill('s'), ...Array(15).fill('other')])
  const late = reviewQueue([...other, ...many(60)], notes, TODAY, undefined, new Map([['s', '2026-12-28']]))
  expect(late.map((c) => c.subjectId)).toEqual(Array(60).fill('s'))
})

test('after the exam the subject leaves the daily review, but can still be reviewed when asked for', () => {
  const day = addDays(EXAM, 1)
  const cards = [card('new'), ratedOn('2026-12-20', 1)]
  expect(reviewQueue(cards, notes, day, undefined, exams)).toEqual([])
  expect(reviewQueue(cards, notes, day, Infinity, exams)).toHaveLength(2)
  expect(nextReviewDay(cards, day, exams)).toBeUndefined()
})

test('the next review day follows the exam date, and is not named when nothing is left before it', () => {
  expect(nextReviewDay([ratedOn(TODAY, 8)], TODAY, exams)! < EXAM).toBe(true)
  expect(nextReviewDay([ratedOn(EVE, 1)], EVE, exams)).toBeUndefined()
})

describe('a whole run-up to the exam, one day at a time', () => {
  /** Answers everything Gabay shows each day, and returns the reviews per day. */
  function study(count: number, start: Day, answer: (id: string, day: Day) => Rating) {
    let cards = many(count)
    const seen: { id: string; day: Day }[] = []
    for (let day = start; day < EXAM; day = addDays(day, 1)) {
      for (let turns = 0; turns < 1000; turns++) {
        const next = reviewQueue(cards, notes, day, undefined, exams)[0]
        if (!next) break
        const isSecondTry = seen.some((s) => s.id === next.id && s.day === day)
        const now = new Date(at(day).getTime() + turns)
        cards = cards.map((c) => (c.id === next.id ? rate(c, isSecondTry ? 'good' : answer(c.id, day), now) : c))
        seen.push({ id: next.id, day })
      }
      expect(reviewQueue(cards, notes, day, undefined, exams)).toEqual([])
    }
    const perDay = [...new Set(seen.map(({ day }) => day))].map((day) => seen.filter((s) => s.day === day).length)
    return { cards, seen, perDay }
  }

  test.each([
    ['always Good', () => 'good' as const],
    ['always Hard', () => 'hard' as const],
    ['a third missed', (id: string) => (Number(id.slice(1)) % 3 === 0 ? ('again' as const) : ('good' as const))],
  ])('%s: every card is started and seen in the last 3 days, and no day is huge', (name, answer) => {
    const { cards, seen, perDay } = study(60, TODAY, answer)
    for (const { id, startedOn } of cards) {
      expect(startedOn).toBeDefined()
      expect(seen.some((s) => s.id === id && s.day >= '2027-01-05')).toBe(true)
    }
    if (name !== 'always Hard') expect(Math.max(...perDay)).toBeLessThan(60) // Hard brings a card back daily
  })

  test('a start 3 days before still shows every card twice', () => {
    const { seen } = study(150, '2027-01-05', () => 'good')
    for (let i = 0; i < 150; i++) expect(new Set(seen.filter((s) => s.id === `c${i}`).map((s) => s.day)).size).toBeGreaterThan(1)
  })
})
