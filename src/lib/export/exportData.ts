import { cleanTitle, makeTitlesUnique } from '../titles.js'
import type { CardContent, Note, Source, Subject } from '../types.js'

/** What both exports are made from. */
export interface ExportData {
  subjects: Subject[]
  sources: Source[]
  notes: Note[]
  cards: CardContent[]
}

/** The parts of one subject, or everything when no subject is given.
    Cards whose note is gone are left out, so the counts on screen match the files. */
export function pickSubject(data: ExportData, subjectId?: string): ExportData {
  const subjects = data.subjects.filter(({ id }) => !subjectId || id === subjectId)
  const subjectIds = new Set(subjects.map(({ id }) => id))
  const notes = data.notes.filter((note) => subjectIds.has(note.subjectId))
  const noteIds = new Set(notes.map(({ id }) => id))
  return {
    subjects,
    notes,
    sources: data.sources.filter((source) => subjectIds.has(source.subjectId)),
    cards: data.cards.filter((card) => noteIds.has(card.noteId)),
  }
}

/** Obsidian hides files and folders whose name starts with a dot, like ".NET". */
const withoutLeadingDots = (name: string) => cleanTitle(name.replace(/^[\s.]+/, ''))

/** One safe file, folder or deck name per item, by its id. Windows and macOS see
    "Stacks" and "stacks" as the same name, so those get a number. */
export function namesById(items: { id: string; name: string }[]): Map<string, string> {
  const names = makeTitlesUnique(items.map(({ name }) => withoutLeadingDots(name)), [])
  return new Map(items.map(({ id }, index) => [id, names[index]!]))
}
