// @vitest-environment node
import { z } from 'zod'
import { noteAnswer, outlineAnswer, pageBlocks } from './pages.js'

const chunks = [{ n: 1, text: '31\nArrays' }, { n: 2, text: '32\nStacks' }]
const topic = { title: 'Stacks', summary: 's', priority: 3 }

test('pages get labels that cannot be mistaken for page numbers printed in the text', () => {
  expect(pageBlocks(chunks)).toContain('<page id="c1">\n31')
})

test('an outline may only cite pages it was given, and comes back with our numbers', () => {
  const answer = outlineAnswer(chunks)
  expect(answer.toResult(answer.schema.parse({ topics: [{ ...topic, chunks: ['c2', 'c1'] }] })).topics[0]!.chunks).toEqual([2, 1])
  for (const wrong of [['c31'], [2], []]) {
    expect(answer.schema.safeParse({ topics: [{ ...topic, chunks: wrong }] }).success).toBe(false)
  }
  expect(JSON.stringify(z.toJSONSchema(answer.schema))).toContain('"enum":["c1","c2"]')
})

test('a note comes back with our numbers and without labels in its text', () => {
  const { schema, toResult } = noteAnswer(chunks)
  const paragraph = (text: string, isCode = false) => ({ text, isCode, chunk: 'c2' })
  const answer = { paragraphs: [paragraph('Check hips (c2). Then turn (c1, c2).'), paragraph('Call f(c1) twice.'), paragraph('print (c2)', true)], keyTerms: [] }
  expect(toResult(schema.parse(answer)).paragraphs).toEqual([
    { text: 'Check hips. Then turn.', isCode: false, chunk: 2 },
    { text: 'Call f(c1) twice.', isCode: false, chunk: 2 },
    { text: 'print (c2)', isCode: true, chunk: 2 },
  ])
  expect(schema.safeParse({ ...answer, paragraphs: [{ ...paragraph('x'), chunk: 'c9' }] }).success).toBe(false)
})
