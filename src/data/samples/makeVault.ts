import type { KeyTerm, Priority } from '../../lib/schemas.js'
import type { Note, Source, Subject } from '../../lib/types.js'

export interface VaultBundle {
  subject: Subject
  sources: Source[]
  notes: Note[]
}

/** A sample note as we write it by hand. Code paragraphs are { code }. */
export interface SampleNote {
  title: string
  summary: string
  priority: Priority
  paragraphs: (string | { code: string })[]
  keyTerms: KeyTerm[]
}

/** Adds the ids and page numbers. Note 1 is page 1 of the sample reading, and so on. */
export function makeVault(subject: Subject, sourceName: string, samples: SampleNote[]): VaultBundle {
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
  }
}
