import type { NoteDraft, NoteRequest, Outline, OutlineRequest } from '../src/lib/schemas.js'

/** Fixed answers for development and tests. No AI call, no cost. */

export function mockOutline({ chunks }: OutlineRequest): Outline {
  return {
    topics: chunks.slice(0, 3).map(({ n }, index) => ({
      title: `Sample topic ${n}`,
      summary: `A made-up summary of page ${n}. Gabay is in mock mode.`,
      priority: index === 0 ? 3 : 2,
      chunks: [n],
    })),
  }
}

export function mockNote({ topic, titles, chunks }: NoteRequest): NoteDraft {
  const chunk = chunks[0]!.n
  const other = titles.find((title) => title !== topic.title)
  return {
    paragraphs: [
      { text: `This made-up note stands in for "${topic.title}".`, isCode: false, chunk },
      { text: other ? `It links to [[${other}]].` : 'It has no related topics.', isCode: false, chunk },
    ],
    keyTerms: [{ term: 'Mock mode', meaning: 'Fixed answers used while building the app.' }],
  }
}
