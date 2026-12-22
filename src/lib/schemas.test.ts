import { NoteDraft, Outline } from './schemas.js'

const topic = { title: 'Stacks', summary: 'Last in, first out.', priority: 3, chunks: [1] }

test('an outline needs 1 to 20 topics', () => {
  expect(Outline.safeParse({ topics: [topic] }).success).toBe(true)
  expect(Outline.safeParse({ topics: [] }).success).toBe(false)
  expect(Outline.safeParse({ topics: Array(21).fill(topic) }).success).toBe(false)
})

test('priority must be 1, 2 or 3', () => {
  expect(Outline.safeParse({ topics: [{ ...topic, priority: 4 }] }).success).toBe(false)
})

test('a note needs at least one paragraph with text', () => {
  expect(NoteDraft.safeParse({ paragraphs: [], keyTerms: [] }).success).toBe(false)
  expect(NoteDraft.safeParse({ paragraphs: [{ text: ' ', isCode: false, chunk: 1 }], keyTerms: [] }).success).toBe(false)
})
