// @vitest-environment node
import { cardsPrompt } from './cards.js'
import { notePrompt } from './note.js'
import { outlinePrompt } from './outline.js'
import { simplifyPrompt } from './simplify.js'

const chunks = [{ n: 1, text: 'x', isCode: false }]
const topic = { title: 'Stacks', summary: 'Last in, first out.', priority: 3 as const, chunks: [1] }
const systems = (mode: Parameters<typeof cardsPrompt>[0]['mode']) => [
  outlinePrompt({ mode, examFormat: '', existingTitles: [], chunks }).system,
  notePrompt({ mode, examFormat: '', topic, titles: [], chunks }).system,
  cardsPrompt({ mode, examFormat: '', title: 'Stacks', chunks }).system,
  simplifyPrompt({ mode, language: 'english', title: 'Stacks', text: 'x' }).system,
]

/** These were tested by reading real answers. After a change on purpose, read
    some again, then update the snapshot. */
test.each(['cs', 'nursing'] as const)('the tested %s prompts did not change by accident', (mode) => {
  expect(systems(mode).join('\n\n=====\n\n')).toMatchSnapshot()
})

test('another course gets nothing about programming or nursing', () => {
  for (const system of systems('other')) expect(system).not.toMatch(/computer science|nurs|patient|big-o|what does this print/i)
})

test('another course may not get new facts or sums, and formulas stay readable', () => {
  const [, note, cards] = systems('other')
  expect(note).toMatch(/never add a number, date, name or formula that is not on the pages/i)
  expect(cards).toMatch(/never add a number, date, name or formula that is not in the note/i)
  expect(cards).toMatch(/only ask for a result that the note already works out/i)
  expect(cards).toMatch(/works through an example, write at least one Use it card/i)
  expect(cards).toMatch(/never use another topic's title as if it were an ordinary word/i)
  expect(note).toContain('(2 + 4) / 2')
  for (const system of [note, cards]) expect(system).toMatch(/never LaTeX/)
})
