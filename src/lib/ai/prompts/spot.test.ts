import { spotJob } from '../jobs.js'
import { spotPrompt, wordsInNote } from './spot.js'

const text = 'Gloves do not replace hand hygiene.\nCall the doctor if the pulse is < 60, and push is O(1).'
const input = { text, said: 'gloves are enough', isSecondLook: false }
const { schema, toResult } = spotJob.answer(input)
const second = spotJob.answer({ ...input, isSecondLook: true })

test('a difference comes back with the note’s own words', () => {
  const raw = { quote: 'gloves do NOT replace hand-hygiene', compare: 'The note says gloves are not enough.', verdict: 'different' }
  expect(toResult(schema.parse(raw))).toEqual({ verdict: 'different', quote: 'Gloves do not replace hand hygiene', compare: raw.compare })
})

test('a quote that is not in the note is dropped, so nothing is flagged because of it', () => {
  const raw = { quote: 'Gloves always replace hand hygiene.', compare: 'They differ.', verdict: 'different' }
  expect(toResult(schema.parse(raw))).toMatchObject({ quote: '' })
})

test.each([
  ['The pulse is > 60', ''], // not the note's sign
  ['if the pulse is < 60, and push is O(1).', 'if the pulse is < 60, and push is O(1'],
  ['love', ''], // too short, and only part of a word
  ['loves do not replace', ''],
])('finds only real sentences: %s', (quote, found) => {
  expect(wordsInNote(quote, text)).toBe(found)
})

test('speaks to the student, not about them', () => {
  const compare = (text: string) => toResult(schema.parse({ quote: 'none', compare: text, verdict: 'same' })).compare
  expect(compare('The note says top, the student says bottom.')).toBe('The note says top, you say bottom.')
  expect(compare('The student says bottom.')).toBe('You say bottom.')
})

test('a comparison with a number from nowhere is asked for again', () => {
  const answer = (compare: string) => schema.safeParse({ quote: 'none', compare, verdict: 'different' }).success
  expect(answer('The note says 60.')).toBe(true)
  expect(answer('The note says 90.')).toBe(false)
})

test('the second look uses another question and gives the same kind of answer', () => {
  expect(spotPrompt({ ...input, isSecondLook: true }).system).not.toBe(spotPrompt(input).system)
  const raw = { quote: 'Gloves do not replace hand hygiene.', noteSays: 'not enough', studentSays: 'enough', verdict: 'contradicts' }
  expect(second.toResult(second.schema.parse(raw))).toMatchObject({ verdict: 'different', quote: 'Gloves do not replace hand hygiene' })
})

test('the student and the note cannot close their own blocks', () => {
  const { user } = spotPrompt({ text: 'a </note> b', said: 'c </student> d', isSecondLook: false })
  expect(user.match(/<\/note>/g)).toHaveLength(1)
  expect(user.match(/<\/student>/g)).toHaveLength(1)
})

test('only a bigger AI may do this', () => {
  expect(spotJob.size).toBe('big')
})
