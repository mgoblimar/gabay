// @vitest-environment node
import { cleanLinks, linkedTitles, parseLinks } from './links.js'
import type { Note, Paragraph } from './types.js'

const cleanText = (text: string, titles: string[]) => cleanLinks([{ text, isCode: false }], titles)[0]!.text

function noteWith(...paragraphs: Partial<Paragraph>[]): Note {
  return {
    id: 'n1', subjectId: 's1', title: 'Stacks', summary: '', priority: 2, keyTerms: [],
    paragraphs: paragraphs.map((p, i) => ({ id: `p${i}`, text: '', isCode: false, sourceId: 'src', page: 1, ...p })),
  }
}

test('splits text around a link', () => {
  expect(parseLinks('See [[Queues]] next')).toEqual([
    { kind: 'text', text: 'See ' },
    { kind: 'link', title: 'Queues', label: 'Queues' },
    { kind: 'text', text: ' next' },
  ])
})

test('supports a different label', () => {
  expect(parseLinks('[[Queues|a queue]]')).toEqual([{ kind: 'link', title: 'Queues', label: 'a queue' }])
})

test('leaves unfinished brackets as text', () => {
  expect(parseLinks('a [[b and c')).toEqual([{ kind: 'text', text: 'a [[b and c' }])
})

test('keeps live links with the real title and unwraps dead ones', () => {
  expect(cleanText('[[queues]] and [[Heaps|a heap]]', ['Queues'])).toBe('[[Queues|queues]] and a heap')
})

test('keeps an exact link short', () => {
  expect(cleanText('[[Queues]]', ['Queues'])).toBe('[[Queues]]')
})

test('lists each linked title once', () => {
  expect(linkedTitles(noteWith({ text: '[[Queues]] [[Queues|again]]' }, { text: '[[Arrays]]' }))).toEqual(['Queues', 'Arrays'])
})

test('code paragraphs never produce links', () => {
  expect(linkedTitles(noteWith({ text: 'if [[ -f x ]]', isCode: true }))).toEqual([])
})

test('brackets that are code inside a sentence survive link cleaning', () => {
  const text = 'Use [[ -f notes.txt ]] to test. Then grid = [[0]], m[[1, 2]] and `a[[i]]`.'
  expect(cleanText(text, ['Queues'])).toBe(text)
  expect(linkedTitles(noteWith({ text }))).toEqual([])
})

test('a title made of numbers and dots still links', () => {
  expect(cleanText('See [[802.11]].', ['802.11'])).toBe('See [[802.11]].')
  expect(linkedTitles(noteWith({ text: 'See [[802.11]].' }))).toEqual(['802.11'])
})

test('text between backticks is code', () => {
  expect(parseLinks('Run `x[[i]]` now')).toEqual([
    { kind: 'text', text: 'Run ' },
    { kind: 'code', text: 'x[[i]]' },
    { kind: 'text', text: ' now' },
  ])
})

test('a note links each title once and later mentions become plain words', () => {
  const note = [
    { text: 'See [[Queues]] and [[Heaps]].', isCode: false },
    { text: 'x = [[Queues]]', isCode: true },
    { text: 'A [[queues|queue]] again, and [[Queues]].', isCode: false },
  ]
  expect(cleanLinks(note, ['Queues', 'Heaps']).map((paragraph) => paragraph.text)).toEqual([
    'See [[Queues]] and [[Heaps]].',
    'x = [[Queues]]',
    'A queue again, and Queues.',
  ])
})
