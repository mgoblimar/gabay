// @vitest-environment node
import { linkedTitles, parseLinks, removeDeadLinks } from './links.js'
import type { Note, Paragraph } from './types.js'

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
  expect(removeDeadLinks('[[queues]] and [[Heaps|a heap]]', ['Queues'])).toBe('[[Queues|queues]] and a heap')
})

test('keeps an exact link short', () => {
  expect(removeDeadLinks('[[Queues]]', ['Queues'])).toBe('[[Queues]]')
})

test('lists each linked title once', () => {
  expect(linkedTitles(noteWith({ text: '[[Queues]] [[Queues|again]]' }, { text: '[[Arrays]]' }))).toEqual(['Queues', 'Arrays'])
})

test('code paragraphs never produce links', () => {
  expect(linkedTitles(noteWith({ text: 'if [[ -f x ]]', isCode: true }))).toEqual([])
})
