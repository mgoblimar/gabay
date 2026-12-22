// @vitest-environment node
import { NoteDraft, Outline } from './schemas.js'

const topic = { title: 'Stacks', summary: 'Last in, first out.', priority: 3, chunks: [1] }

test('an outline has at most 20 topics, and may have none', () => {
  expect(Outline.safeParse({ topics: [topic] }).success).toBe(true)
  expect(Outline.safeParse({ topics: [] }).success).toBe(true)
  expect(Outline.safeParse({ topics: Array(21).fill(topic) }).success).toBe(false)
})

test('priority must be 1, 2 or 3', () => {
  expect(Outline.safeParse({ topics: [{ ...topic, priority: 4 }] }).success).toBe(false)
})

test('a note needs at least one paragraph with text', () => {
  expect(NoteDraft.safeParse({ paragraphs: [], keyTerms: [] }).success).toBe(false)
  expect(NoteDraft.safeParse({ paragraphs: [{ text: ' ', isCode: false, chunk: 1 }], keyTerms: [] }).success).toBe(false)
})

test('indented code keeps its first line, and blank text is refused', () => {
  const draft = (text: string) => NoteDraft.safeParse({ paragraphs: [{ text, isCode: true, chunk: 1 }], keyTerms: [] })
  expect(draft('    return x').data?.paragraphs[0]?.text).toBe('    return x')
  expect(draft('  \n ').success).toBe(false)
})
