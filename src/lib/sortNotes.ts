import type { Note } from './types.js'

/** Most important first, then A to Z. */
export function sortNotes(notes: Note[]): Note[] {
  return notes.toSorted((a, b) => b.priority - a.priority || a.title.localeCompare(b.title))
}
