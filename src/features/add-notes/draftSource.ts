import { countChars, MAX_BUILD_CHARS } from '../../lib/chunks'
import { safeLink } from '../../lib/titles'
import type { CourseMode } from '../../lib/schemas'
import type { Source, SourcePage } from '../../lib/types'

/** A file or pasted text on the form, before it belongs to a subject. */
export interface DraftSource {
  id: string
  name: string
  pages: SourcePage[]
  link: string
  /** Kept only for a PDF with pages that have no text, so their pictures can be read. */
  file?: File
  /** Its pictures are being read. */
  isBeingRead?: boolean
  /** Pages whose pictures were tried, with or without finding text. */
  tried?: number[]
  progress?: { done: number; total: number }
  pictureProblem?: string
}

export interface AddNotesForm {
  sources: DraftSource[]
  name: string
  mode: CourseMode | undefined
  /** The chosen exam date is in the past. */
  isExamOver: boolean
  hasPermission: boolean
  /** A file is still being downloaded or read. */
  isReading: boolean
}

export const newDraft = (name: string, pages: SourcePage[], link = '', file?: File): DraftSource => ({
  id: crypto.randomUUID(),
  name,
  pages,
  link,
  ...(file && isPdf(file) && pages.some(hasNoText) && { file }),
})

const isPdf = (file: File) => /\.pdf$/i.test(file.name)

export const hasNoText = ({ text }: SourcePage) => text.trim() === ''

export const isBadLink = (link: string) => link.trim() !== '' && !safeLink(link)

export const totalChars = (sources: DraftSource[]) => countChars(sources.flatMap((source) => source.pages))

/** What the student still has to do, in the order of the form. */
export function missingSteps({ sources, name, mode, isExamOver, hasPermission, isReading }: AddNotesForm): string[] {
  const isWaiting = isReading || sources.some((source) => source.isBeingRead)
  return [
    isWaiting && 'files that are still being read',
    !isWaiting && sources.length === 0 && 'a file or pasted text',
    !isWaiting && sources.length > 0 && totalChars(sources) === 0 && 'a file with text Gabay can read',
    totalChars(sources) > MAX_BUILD_CHARS && 'less text',
    sources.some((source) => isBadLink(source.link)) && 'a working link',
    name.trim() === '' && 'a subject name',
    !mode && 'a course',
    isExamOver && 'an exam date that is not over yet',
    !hasPermission && 'your permission tick',
  ].filter((step) => step !== false)
}

export function toSource({ id, name, pages, link }: DraftSource, subjectId: string): Source {
  const checked = safeLink(link)
  return { id, name, pages, subjectId, ...(checked && { link: checked }) }
}
