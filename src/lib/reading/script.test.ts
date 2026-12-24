import type { Note, Paragraph } from '../types.js'
import { cutText, placeParts, readingScript } from './script.js'

const paragraph = (id: string, text: string, isCode = false): Paragraph => ({ id, text, isCode, sourceId: 's', page: 1 })
const note: Note = {
  id: 'n',
  subjectId: 's',
  title: 'Stacks',
  summary: 'Last in, first out. Like plates.',
  priority: 1,
  paragraphs: [paragraph('p1', 'See [[Queues|a queue]] next. Then `pop`.'), paragraph('p2', 'a = []\na.pop()', true)],
  keyTerms: [],
}

test('reads the title, the summary, then the paragraphs, one sentence at a time', () => {
  expect(readingScript(note).map(({ blockId, say }) => [blockId, say])).toEqual([
    ['title', 'Stacks'],
    ['summary', 'Last in, first out.'],
    ['summary', 'Like plates.'],
    ['p1', 'See a queue next.'],
    ['p1', 'Then pop.'],
    ['p2', 'Code example.'],
  ])
})

test('links and code know their place in the words that are read', () => {
  expect(placeParts('See [[Queues|a queue]] next.').map(({ words, start }) => [words, start])).toEqual([
    ['See ', 0],
    ['a queue', 4],
    [' next.', 11],
  ])
})

test('cuts text into the sentence and the word being read', () => {
  // "One two. Three four." with "Three four." read and "four" spoken
  const spoken = { sentence: { start: 9, end: 20 }, word: { start: 15, end: 19 } }
  expect(cutText('One two. Three four.', 0, spoken)).toEqual([
    { text: 'One two. ' },
    { text: 'Three ', mark: 'sentence' },
    { text: 'four', mark: 'word' },
    { text: '.', mark: 'sentence' },
  ])
})

test('a part outside the sentence is left whole, and a word can cross into a link', () => {
  const spoken = { sentence: { start: 0, end: 8 }, word: { start: 0, end: 8 } }
  expect(cutText('pre', 0, spoken)).toEqual([{ text: 'pre', mark: 'word' }])
  expect(cutText('order up', 3, spoken)).toEqual([{ text: 'order', mark: 'word' }, { text: ' up' }])
  expect(cutText('later', 20, spoken)).toEqual([{ text: 'later' }])
})
