import { percentOf, scoreLevel, scoreTopics, topicScore, weakestTopics } from './score.js'
import type { Priority } from './schemas.js'
import type { MissReason, Note, Rating, Review } from './types.js'

let clock = 0
/** Each review is newer than the one made before it. */
function review(rating: Rating, reason?: MissReason, noteId = 'n1'): Review {
  clock += 1
  return { id: `r${clock}`, cardId: 'c', noteId, subjectId: 's', rating, reason, reviewedAt: clock }
}
const many = (count: number, rating: Rating, noteId = 'n1') => Array.from({ length: count }, () => review(rating, undefined, noteId))
const note = (id: string, title: string, priority: Priority = 2): Note => ({ id, subjectId: 's', title, summary: '', priority, paragraphs: [], keyTerms: [] })

test('the score is the share of Good answers, and Hard is not Good', () => {
  expect(topicScore([review('good'), review('hard'), review('good'), review('again')])).toBe(0.5)
})

test('misread and careless misses do not count, but a miss with no reason does', () => {
  expect(topicScore([review('good'), review('again', 'misread'), review('again', 'careless')])).toBe(1)
  expect(topicScore([review('good'), review('again')])).toBe(0.5)
  expect(topicScore([review('good'), review('again', 'unknown')])).toBe(0.5)
})

test('only the last 10 counted reviews matter, whatever order they are stored in', () => {
  const old = many(5, 'again')
  const recent = many(10, 'good')
  const slips = Array.from({ length: 4 }, () => review('again', 'careless'))
  expect(topicScore([...slips, ...recent, ...old])).toBe(1)
  expect(topicScore([...recent, review('again'), ...old])).toBe(0.9)
})

test('a topic with no counted reviews has no score', () => {
  expect(topicScore([])).toBeUndefined()
  expect(topicScore([review('again', 'misread')])).toBeUndefined()
  expect(scoreLevel(undefined)).toBe('unreviewed')
})

test('levels change at exactly 50% and 80%', () => {
  expect([0, 0.499, 0.5, 0.799, 0.8, 1].map(scoreLevel)).toEqual(['weak', 'weak', 'okay', 'okay', 'strong', 'strong'])
})

test('the percentage shown always agrees with the level, for every possible score', () => {
  for (let counted = 1; counted <= 10; counted++) {
    for (let good = 0; good <= counted; good++) {
      const score = topicScore([...many(good, 'good'), ...many(counted - good, 'again')])!
      expect(scoreLevel(percentOf(score) / 100)).toBe(scoreLevel(score))
    }
  }
})

test('topics are listed weakest first, with the ones not reviewed last', () => {
  const notes = [note('new', 'New'), note('strong', 'Strong'), note('weak', 'Weak')]
  const reviews = [...many(2, 'good', 'strong'), ...many(2, 'again', 'weak')]
  expect(scoreTopics(notes, reviews).map(({ note, level }) => [note.title, level])).toEqual([
    ['Weak', 'weak'],
    ['Strong', 'strong'],
    ['New', 'unreviewed'],
  ])
})

test('the weakest topics are never strong or unreviewed, and a tie goes to the more important topic', () => {
  const notes = [note('a', 'Alpha', 1), note('b', 'Beta', 3), note('c', 'Gamma'), note('d', 'Delta'), note('e', 'Epsilon')]
  const reviews = [
    ...many(1, 'again', 'a'), ...many(1, 'again', 'b'), // both 0%
    ...many(1, 'good', 'c'), ...many(1, 'again', 'c'), // 50%
    ...many(1, 'good', 'd'), // 100%
  ]
  expect(weakestTopics(notes, reviews, 5).map(({ note }) => note.title)).toEqual(['Beta', 'Alpha', 'Gamma'])
  expect(weakestTopics(notes, reviews, 2).map(({ note }) => note.title)).toEqual(['Beta', 'Alpha'])
  expect(weakestTopics(notes, [], 3)).toEqual([])
})
