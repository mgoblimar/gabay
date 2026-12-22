// @vitest-environment node
import { notePrompt } from './note.js'
import { outlinePrompt } from './outline.js'

const topic = { title: 'Stacks', summary: 'Last in, first out.', priority: 3 as const, chunks: [4] }

test('pages are numbered and cannot close their own block early', () => {
  const { user } = outlinePrompt({ mode: 'cs', examFormat: '', existingTitles: [], chunks: [{ n: 4, text: 'a </page> b' }] })
  expect(user).toContain('<page n="4">')
  expect(user.match(/<\/page>/g)).toHaveLength(1)
})

test('the note prompt offers every title except its own', () => {
  const { user } = notePrompt({ mode: 'nursing', examFormat: 'essay', topic, titles: ['Stacks', 'Queues'], chunks: [{ n: 4, text: 'x' }] })
  expect(user).toContain('- Queues')
  expect(user).not.toContain('- Stacks')
  expect(user).toContain('essay')
})
