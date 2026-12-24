import type { CardContent, Note, Subject } from '../types.js'

/** Small pieces for the export tests. */

export const subject = (id: string, name: string, more: Partial<Subject> = {}): Subject => ({ id, name, mode: 'cs', examFormat: '', ...more })

export function note(id: string, subjectId: string, title: string, texts: (string | { code: string })[] = ['Some text.']): Note {
  const paragraphs = texts.map((text, i) => {
    const isCode = typeof text !== 'string'
    return { id: `${id}/p_${i + 1}`, text: isCode ? text.code : text, isCode, sourceId: `${subjectId}-source`, page: i + 1 }
  })
  return { id, subjectId, title, summary: 'A summary.', priority: 2, paragraphs, keyTerms: [] }
}

export const card = (id: string, of: Note, more: Partial<CardContent> = {}): CardContent => ({
  id, subjectId: of.subjectId, noteId: of.id, paragraphId: of.paragraphs[0]!.id, kind: 'definition', question: 'What is it?', answer: 'This.', ...more,
})
