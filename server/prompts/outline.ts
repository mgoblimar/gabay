import { MAX_TOPICS, type OutlineRequest } from '../../src/lib/schemas.js'
import { examLine, MATERIAL_RULE, pageBlocks } from './pages.js'

const COURSE = { cs: 'Computer Science', nursing: 'Nursing' } as const

export function outlinePrompt({ mode, examFormat, existingTitles, chunks }: OutlineRequest) {
  const system = `You plan a study vault for a ${COURSE[mode]} college student.
${MATERIAL_RULE}

Split the material into topics. Each topic becomes one note.
- Return 1 to ${MAX_TOPICS} topics. One idea per topic; merge topics that would have only a line or two.
- Skip course logistics such as grading, schedules and instructor details.
- title: short and specific, 2 to 6 words, no numbering.
- summary: 2 or 3 sentences that explain the idea itself, not "this topic covers".
- chunks: the page numbers (n) that teach this topic. Use only numbers that exist.
- priority: 3 for what the exam most likely tests, 2 for supporting ideas, 1 for background. Use all three when it makes sense.
- Do not repeat a topic that already has a note.`

  const existing = existingTitles.length ? existingTitles.map((title) => `- ${title}`).join('\n') : '(none)'
  const user = `${examLine(examFormat)}\n\nTopics that already have notes:\n${existing}\n\n${pageBlocks(chunks)}`
  return { system, user }
}
