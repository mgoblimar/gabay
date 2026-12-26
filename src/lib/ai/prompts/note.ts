import type { NoteRequest } from '../../schemas.js'
import { examLine, MATERIAL_RULE, pageBlocks } from './pages.js'

const COURSE_RULES = {
  cs: 'This is a Computer Science note. When a page shows code, first copy that code into its own paragraph with isCode true, one statement per line. Then trace it step by step in the next paragraph.',
  nursing:
    'This is a Nursing note. When the pages give an assessment or order of priority for this topic, put it first. Never add a dosage, normal range or other value that is not on the pages.',
  other:
    'When the pages work through an example or a calculation, keep its steps, numbers and result exactly. Never add a number, date, name or formula that is not on the pages. Write formulas as plain text a student can read, like x̄ = Σx / n or σ², never LaTeX. Pages often lose the layout of a formula: put the sum above a line in brackets, like (2 + 4) / 2, and write powers raised, like s² and not s2.',
} as const

export function notePrompt({ mode, examFormat, topic, titles, chunks }: NoteRequest) {
  const others = titles.filter((title) => title !== topic.title)
  const linkRule = others.length
    ? `- Link to up to 3 related topics, each once, inside sentences that already mention or compare them. Never add a claim just to make a link. Write a link as [[Title]], copying the title exactly from the list.\n`
    : ''
  const system = `You write one study note for a college student.
${MATERIAL_RULE}

${COURSE_RULES[mode]}
- Write 4 to 10 short paragraphs of 1 to 4 plain sentences. Explain; do not just list.
- Write only about the topic named below. Leave out everything on the pages that belongs to another topic; it has its own note.
- Use only what the pages say. If they say little about this topic, write fewer paragraphs.
- chunk: the id of the one page each paragraph comes from, like c4. Never write ids or page numbers in the text.
- isCode: true only for a paragraph that is entirely code. Copy its line breaks and the spaces at the start of each line exactly, with no Markdown fences.
${linkRule}- Use no other Markdown, except that code inside a sentence goes between single backticks, like \`x[0]\`.
- keyTerms: 3 to 8 terms a student must be able to define, each with a one-sentence meaning.`

  const linkable = others.length ? others.map((title) => `- ${title}`).join('\n') : '(none)'
  const user = `Write the note "${topic.title}".
What it covers: ${topic.summary}
${examLine(examFormat)}

Titles you may link to:
${linkable}

${pageBlocks(chunks)}`
  return { system, user }
}
