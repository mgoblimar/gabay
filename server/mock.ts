import type { CardsDraft, CardsRequest, HelloResult, MissedDraft, MissedRequest, NoteDraft, NoteRequest, Outline, OutlineRequest, RewriteDraft, SimplifyRequest, SpotDraft, SpotRequest, TidyDraft, TidyRequest } from '../src/lib/schemas.js'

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

const LANGUAGE_NAMES = { english: 'simple English', taglish: 'Taglish', bisaya: 'Bisaya' } as const

export const mockRewrite = ({ language }: SimplifyRequest): RewriteDraft => ({
  text: `This made-up text stands in for the paragraph in ${LANGUAGE_NAMES[language]}.`,
})

export const mockHello = (): HelloResult => ({ isReady: true })

export const mockMissed = ({ chosen }: MissedRequest): MissedDraft => ({
  text: `This made-up text stands in for why "${chosen}" does not fit.`,
})

/** Real enough to try the screen: one line per sentence. */
export const mockTidy = ({ text }: TidyRequest): TidyDraft => ({ lines: text.split(/\n+|(?<=[.!?])\s+/).filter((line) => line.trim() !== '') })

/** A line with the word "wrong" does not fit, so both results can be tried. */
export const mockSpot = ({ text, said }: SpotRequest): SpotDraft => ({
  verdict: /\bwrong\b/i.test(said) ? 'different' : 'same',
  quote: text.split(/(?<=[.!?])\s/)[0]!,
  compare: 'This made-up text stands in for the difference.',
})

export function mockCards({ mode, title, chunks }: CardsRequest): CardsDraft {
  const paragraph = chunks[0]!.n
  if (mode === 'nursing') {
    const wrongChoices = ['Wrong choice A', 'Wrong choice B', 'Wrong choice C']
    return {
      cards: [{ paragraph, kind: 'situation', question: `What comes first in "${title}"?`, answer: 'The right choice', wrongChoices, rationale: 'This is a made-up reason.' }],
    }
  }
  const meaning = { paragraph, kind: 'definition' as const, question: `What does the note "${title}" stand in for?`, answer: 'A real note.' }
  const output = { paragraph, kind: 'output' as const, question: 'What does this print?', code: 'print(1 + 1)', answer: '2' }
  return { cards: mode === 'cs' ? [meaning, output] : [meaning] }
}
