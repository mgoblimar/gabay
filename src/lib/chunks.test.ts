// @vitest-environment node
import { countChars, inParts, PART_CHARS, toChunks } from './chunks.js'
import type { Source } from './types.js'

const sourceA: Source = { id: 'a', subjectId: 's', name: 'A', pages: [{ page: 1, text: 'one' }, { page: 2, text: 'two' }] }
const sourceB: Source = { id: 'b', subjectId: 's', name: 'B', pages: [{ page: 1, text: ' \n ' }, { page: 2, text: 'three' }] }

test('numbers pages across sources and skips blank pages', () => {
  expect(toChunks([sourceA, sourceB]).map((c) => [c.n, c.sourceId, c.page])).toEqual([[1, 'a', 1], [2, 'a', 2], [3, 'b', 2]])
})

test('counts the characters the AI will read', () => {
  expect(countChars(toChunks([sourceA, sourceB]))).toBe(11)
})

test('a long file is split into parts without losing or cutting a page', () => {
  const chunks = [0.6, 0.6, 0.3, 1.5, 0.1].map((size, i) => ({ n: i + 1, sourceId: 'a', page: i + 1, text: 'x'.repeat(PART_CHARS * size) }))
  expect(inParts(chunks).map((part) => part.map((c) => c.n))).toEqual([[1], [2, 3], [4], [5]])
  expect(inParts(chunks.slice(0, 1))).toHaveLength(1)
  expect(inParts([])).toEqual([])
})

test('a page that starts with indented code keeps those spaces', () => {
  const source = { ...sourceA, pages: [{ page: 1, text: '\n    return 1\nprint(2)\n' }] }
  expect(toChunks([source])[0]!.text).toBe('    return 1\nprint(2)')
})
