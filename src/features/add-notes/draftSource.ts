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
}

export interface AddNotesForm {
  sources: DraftSource[]
  name: string
  mode: CourseMode | undefined
  hasPermission: boolean
  /** A file is still being downloaded or read. */
  isReading: boolean
}

export const newDraft = (name: string, pages: SourcePage[], link = ''): DraftSource => ({
  id: crypto.randomUUID(),
  name,
  pages,
  link,
})

export const isBadLink = (link: string) => link.trim() !== '' && !safeLink(link)

export const totalChars = (sources: DraftSource[]) => countChars(sources.flatMap((source) => source.pages))

/** What the student still has to do, in the order of the form. */
export function missingSteps({ sources, name, mode, hasPermission, isReading }: AddNotesForm): string[] {
  return [
    isReading && 'files that are still being read',
    !isReading && sources.length === 0 && 'a file or pasted text',
    totalChars(sources) > MAX_BUILD_CHARS && 'less text',
    sources.some((source) => isBadLink(source.link)) && 'a working link',
    name.trim() === '' && 'a subject name',
    !mode && 'a course',
    !hasPermission && 'your permission tick',
  ].filter((step) => step !== false)
}

export function toSource({ link, ...draft }: DraftSource, subjectId: string): Source {
  const checked = safeLink(link)
  return { ...draft, subjectId, ...(checked && { link: checked }) }
}
