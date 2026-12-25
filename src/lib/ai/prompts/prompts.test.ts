// @vitest-environment node
import { notePrompt } from './note.js'
import { outlinePrompt } from './outline.js'

const topic = { title: 'Stacks', summary: 'Last in, first out.', priority: 3 as const, chunks: [4] }

test('pages are numbered and cannot close their own block early', () => {
  const { user } = outlinePrompt({ mode: 'cs', examFormat: '', existingTitles: [], chunks: [{ n: 4, text: 'a </page> b' }] })
  expect(user).toContain('<page id="c4">')
  expect(user.match(/<\/page>/g)).toHaveLength(1)
})

test('the note prompt offers every title except its own', () => {
  const { user } = notePrompt({ mode: 'nursing', examFormat: 'essay', topic, titles: ['Stacks', 'Queues'], chunks: [{ n: 4, text: 'x' }] })
  expect(user).toContain('- Queues')
  expect(user).not.toContain('- Stacks')
  expect(user).toContain('essay')
})

test('CS notes ask for code on its own, and nursing notes never do', () => {
  const ask = (mode: 'cs' | 'nursing') => notePrompt({ mode, examFormat: '', topic, titles: [], chunks: [{ n: 4, text: 'x' }] }).system
  expect(ask('cs')).toContain('its own paragraph with isCode true')
  expect(ask('nursing')).not.toContain('its own paragraph with isCode true')
})

test('a note stays on its own topic and an outline covers every page', () => {
  const note = notePrompt({ mode: 'nursing', examFormat: '', topic, titles: [], chunks: [{ n: 4, text: 'x' }] })
  expect(note.system).toContain('Leave out everything on the pages that belongs to another topic')
  const outline = outlinePrompt({ mode: 'cs', examFormat: '', existingTitles: [], chunks: [{ n: 4, text: 'x' }] })
  expect(outline.system).toContain('Skip course logistics, exercises and reference lists')
  expect(outline.system).toContain('Every page that teaches something must be in at least one topic')
})

test('a note is asked to link to related topics when there are any', () => {
  const ask = (titles: string[]) => notePrompt({ mode: 'cs', examFormat: '', topic, titles, chunks: [{ n: 4, text: 'x' }] }).system
  expect(ask(['Stacks', 'Queues'])).toContain('Link to up to 3 related topics')
  expect(ask(['Stacks'])).not.toContain('Link to')
})

test('the topic limit grows with the text, from 5 up to 20', () => {
  const ask = (length: number) => outlinePrompt({ mode: 'cs', examFormat: '', existingTitles: [], chunks: [{ n: 1, text: 'x'.repeat(length) }] }).system
  expect(ask(100)).toContain('at most 5 topics')
  expect(ask(25_000)).toContain('at most 8 topics')
  expect(ask(150_000)).toContain('at most 20 topics')
})
