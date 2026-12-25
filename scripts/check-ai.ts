/** One real run through both prompts, plus three Bisaya samples.
    Run: npx tsx --env-file=.env scripts/check-ai.ts */
import { z } from 'zod'
import { AiError, askModel } from '../server/ai.js'
import { notePrompt } from '../src/lib/ai/prompts/note.js'
import { outlinePrompt } from '../src/lib/ai/prompts/outline.js'
import { noteAnswer, outlineAnswer } from '../src/lib/ai/prompts/pages.js'

const chunks = [
  { n: 1, text: 'A stack stores items so that the last one added is the first one removed (LIFO). push adds to the top. pop removes from the top. Both take O(1) time because only the top changes. Popping an empty stack is an error called underflow.' },
  { n: 2, text: 'Example:\ns = []\ns.append(1)\ns.append(2)\nprint(s.pop())\nThis prints 2. Function calls use a stack: each call is pushed, and returning pops it. Endless recursion fills it, which is a stack overflow.' },
  { n: 3, text: 'A queue removes the oldest item first (FIFO). enqueue adds at the back, dequeue removes from the front. Printers and task schedulers use queues. Grading: quizzes 40%, final exam 60%.' },
]
const toExplain = [
  'A stack removes the last item added first, like a pile of plates.',
  'Binary search halves the list each step, so it needs very few comparisons.',
  'Wash your hands before and after touching a patient to stop germs from spreading.',
]

const WAIT_MS = 15_000
const MAX_WAITS = 80 // 20 minutes: the first start downloads the model

async function timed<T>(label: string, run: () => Promise<T>): Promise<T> {
  const start = Date.now()
  const result = await run()
  console.log(`\n=== ${label} (${((Date.now() - start) / 1000).toFixed(1)}s)\n${JSON.stringify(result, null, 2)}`)
  return result
}

async function waitUntilAwake(): Promise<void> {
  const start = Date.now()
  for (let i = 0; i < MAX_WAITS; i++) {
    try {
      await askModel({ name: 'hello', schema: z.object({ ok: z.boolean() }), system: 'Answer with ok set to true.', user: 'Hello' })
      console.log(`AI awake after ${((Date.now() - start) / 1000).toFixed(0)}s`)
      return
    } catch (error) {
      if (!(error instanceof AiError) || error.code !== 'starting') throw error
      await new Promise((resolve) => setTimeout(resolve, WAIT_MS))
    }
  }
  throw new Error('The AI did not start in time')
}

await waitUntilAwake()
const base = { mode: 'cs' as const, examFormat: 'problem solving and short answers', chunks }
const outline = await timed('Outline', () => askModel({ name: 'outline', schema: outlineAnswer(chunks).schema, ...outlinePrompt({ ...base, existingTitles: [] }) }))
const topic = outlineAnswer(chunks).toResult(outline).topics[0]!
await timed('Note', () =>
  askModel({ name: 'note', schema: noteAnswer(chunks).schema, ...notePrompt({ ...base, topic, titles: outline.topics.map((t) => t.title) }) }),
)
await timed('Bisaya', () =>
  askModel({
    name: 'bisaya',
    schema: z.object({ rewrites: z.array(z.string()).length(3) }),
    system: 'Rewrite each paragraph in simple, natural Bisaya (Cebuano) as spoken by college students in the Philippines. Keep technical terms in English.',
    user: toExplain.map((text, i) => `${i + 1}. ${text}`).join('\n'),
  }),
)
