import { countChars } from '../../chunks.js'
import { MAX_TOPICS, type OutlineRequest } from '../../schemas.js'
import { examLine, MATERIAL_RULE, pageBlocks } from './pages.js'

/** About 2 or 3 full pages. Without a limit, 90 pages became 69 notes. */
const CHARS_PER_TOPIC = 3_500
const FEWEST_TOPICS = 5 // short notes can still hold several ideas

const STUDENT = { cs: 'a Computer Science college student', nursing: 'a Nursing college student', other: 'a college student' } as const

export function outlinePrompt({ mode, examFormat, existingTitles, chunks }: OutlineRequest) {
  const wanted = Math.ceil(countChars(chunks) / CHARS_PER_TOPIC)
  const limit = Math.min(MAX_TOPICS, Math.max(FEWEST_TOPICS, wanted))
  const system = `You plan a study vault for ${STUDENT[mode]}.
${MATERIAL_RULE}

Split the material into topics. Each topic becomes one note.
- Return at most ${limit} topics, each with a different title. One idea per topic; merge topics that would have only a line or two.
- Skip course logistics, exercises and reference lists. If nothing else is on the pages, return no topics.
- title: short and specific, 2 to 6 words, no numbering.
- summary: 2 or 3 sentences that explain the idea itself, not "this topic covers".
- chunks: the ids of the pages that teach this topic, like c4. Page numbers printed in the text are not ids. Every page that teaches something must be in at least one topic.
- priority: 3 for what the exam most likely tests, 2 for supporting ideas, 1 for background. Use all three when it makes sense.
- Do not repeat a topic that already has a note. If these pages go deeper into one, make the deeper part its own topic.`

  const existing = existingTitles.length ? existingTitles.map((title) => `- ${title}`).join('\n') : '(none)'
  const user = `${examLine(examFormat)}\n\nTopics that already have notes:\n${existing}\n\n${pageBlocks(chunks)}`
  return { system, user }
}
