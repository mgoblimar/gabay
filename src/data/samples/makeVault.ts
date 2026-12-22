import type { KeyTerm, Priority } from '../../lib/schemas.js'
import { mixChoices } from '../../lib/mixChoices.js'
import type { CardContent, Note, Source, Subject } from '../../lib/types.js'

export interface VaultBundle {
  subject: Subject
  sources: Source[]
  notes: Note[]
  cards: CardContent[]
}

/** A sample note as we write it by hand. Code paragraphs are { code }. */
export interface SampleNote {
  title: string
  summary: string
  priority: Priority
  paragraphs: (string | { code: string })[]
  keyTerms: KeyTerm[]
}

export interface SampleCard extends Pick<CardContent, 'kind' | 'question' | 'code' | 'answer' | 'rationale'> {
  /** Which paragraph of the note answers it, counted from 1. Code paragraphs count too. */
  paragraph: number
  /** Nursing cards: three. */
  wrongChoices?: string[]
}

/** The cards of each note, by the note's title. */
export type SampleCards = Record<string, SampleCard[]>

/** Adds the ids and page numbers. Note 1 is page 1 of the sample reading, and so on. */
export function makeVault(subject: Subject, sourceName: string, samples: SampleNote[], cards: SampleCards): VaultBundle {
  const sourceId = `${subject.id}-source`
  const textOf = (paragraph: string | { code: string }) => (typeof paragraph === 'string' ? paragraph : paragraph.code)

  return {
    subject,
    sources: [
      {
        id: sourceId,
        subjectId: subject.id,
        name: sourceName,
        pages: samples.map((sample, i) => ({ page: i + 1, text: sample.paragraphs.map(textOf).join('\n\n') })),
      },
    ],
    notes: samples.map((sample, i) => {
      const id = `${subject.id}-note-${i + 1}`
      return {
        id,
        subjectId: subject.id,
        title: sample.title,
        summary: sample.summary,
        priority: sample.priority,
        keyTerms: sample.keyTerms,
        paragraphs: sample.paragraphs.map((paragraph, j) => ({
          id: `${id}-p${j + 1}`,
          text: textOf(paragraph),
          isCode: typeof paragraph !== 'string',
          sourceId,
          page: i + 1,
        })),
      }
    }),
    cards: samples.flatMap((sample, i) => {
      const noteId = `${subject.id}-note-${i + 1}`
      return (cards[sample.title] ?? []).map(({ paragraph, wrongChoices, ...card }, j) => ({
        ...card,
        id: `${noteId}-card-${j + 1}`,
        subjectId: subject.id,
        noteId,
        paragraphId: `${noteId}-p${paragraph}`,
        ...(wrongChoices && { choices: mixChoices(card.answer, wrongChoices) }),
      }))
    }),
  }
}
