import { afterEach, vi } from 'vitest'
import { splitSentences } from './sentences.js'

const sentencesOf = (text: string) => splitSentences(text).map(({ start, end }) => text.slice(start, end))

afterEach(() => vi.unstubAllGlobals())

const cases: [string, string[]][] = [
  ['Push adds. Pop removes!  Why? ', ['Push adds.', 'Pop removes!', 'Why?']],
  ['Ask Dr. Cruz first. Then Mr. Reyes.', ['Ask Dr. Cruz first.', 'Then Mr. Reyes.']],
  ['Use a stack, e.g. Undo. It works.', ['Use a stack, e.g. Undo.', 'It works.']],
  ['It is 3.5 times faster. Good.', ['It is 3.5 times faster.', 'Good.']],
  ['Push is O(n). Pop is O(1).', ['Push is O(n).', 'Pop is O(1).']],
  ['See No. 5 now. Is it safe? No. Ask.', ['See No. 5 now.', 'Is it safe?', 'No.', 'Ask.']],
  ['It takes 5 ms. Then it stops.', ['It takes 5 ms.', 'Then it stops.']],
  ['   ', []],
]

test.each(cases)('splits %j', (text, expected) => {
  expect(sentencesOf(text)).toEqual(expected)
})

test.each(cases)('splits %j in a browser without Intl.Segmenter', (text, expected) => {
  vi.stubGlobal('Intl', {})
  expect(sentencesOf(text)).toEqual(expected)
})

test('a very long sentence is cut at a comma, and no words are lost', () => {
  const text = `${'one two three four five, '.repeat(15)}end.`
  const parts = sentencesOf(text)
  expect(parts.every((part) => part.length <= 140)).toBe(true)
  expect(parts[0]).toMatch(/,$/)
  expect(parts.join(' ')).toBe(text)
})

test('text without any spaces is still cut', () => {
  expect(sentencesOf('x'.repeat(300)).map((part) => part.length)).toEqual([140, 140, 20])
})
