import type { NoteRequest } from '../../src/lib/schemas.js'
import { examLine, MATERIAL_RULE, pageBlocks } from './pages.js'

const COURSE_RULES = {
  cs: 'This is a Computer Science note. When the pages have an example, trace it step by step. Put code in its own paragraph.',
  nursing:
    'This is a Nursing note. Put assessment and order of priority first. Never add a dosage, normal range or other value that is not on the pages.',
} as const

export function notePrompt({ mode, examFormat, topic, titles, chunks }: NoteRequest) {
  const system = `You write one study note for a college student.
${MATERIAL_RULE}

${COURSE_RULES[mode]}
- Write 4 to 10 short paragraphs of 1 to 4 plain sentences. Explain; do not just list.
- Use only what the pages say. If the pages are thin, write fewer paragraphs.
- chunk: the number (n) of the one page each paragraph comes from.
- isCode: true only for a paragraph that is entirely code. Keep its line breaks, with no Markdown fences.
- Link related topics inside sentences as [[Title]], copying a title exactly from the list. Link each at most once. Use no other Markdown, except that code inside a sentence goes between single backticks, like \`x[0]\`.
- keyTerms: 3 to 8 terms a student must be able to define, each with a one-sentence meaning.`

  const others = titles.filter((title) => title !== topic.title)
  const linkable = others.length ? others.map((title) => `- ${title}`).join('\n') : '(none)'
  const user = `Write the note "${topic.title}".
What it covers: ${topic.summary}
${examLine(examFormat)}

Titles you may link to:
${linkable}

${pageBlocks(chunks)}`
  return { system, user }
}
