// @vitest-environment node
import { countChars, toChunks } from './chunks.js'
import type { Source } from './types.js'

const sourceA: Source = { id: 'a', subjectId: 's', name: 'A', pages: [{ page: 1, text: 'one' }, { page: 2, text: 'two' }] }
const sourceB: Source = { id: 'b', subjectId: 's', name: 'B', pages: [{ page: 1, text: ' \n ' }, { page: 2, text: 'three' }] }

test('numbers pages across sources and skips blank pages', () => {
  expect(toChunks([sourceA, sourceB]).map((c) => [c.n, c.sourceId, c.page])).toEqual([[1, 'a', 1], [2, 'a', 2], [3, 'b', 2]])
})

test('counts the characters the AI will read', () => {
  expect(countChars(toChunks([sourceA, sourceB]))).toBe(11)
})
