import type { Note, Source } from '../../lib/types'

export interface UnusedPages {
  /** The file's id. */
  id: string
  name: string
  count: number
  /** Like "2–4, 7". */
  pages: string
}

/** The pages no note cites, file by file. The AI can skip a page, and the student should know. */
export function unusedPages(sources: Source[], notes: Note[]): UnusedPages[] {
  const keyOf = (sourceId: string, page: number) => `${sourceId} ${page}`
  const used = new Set(notes.flatMap((note) => note.paragraphs.map(({ sourceId, page }) => keyOf(sourceId, page))))
  return sources
    .map(({ id, name, pages }) => {
      const unused = pages.map(({ page }) => page).filter((page) => !used.has(keyOf(id, page)))
      return { id, name, count: unused.length, pages: toRanges(unused) }
    })
    .filter(({ count }) => count > 0)
}

function toRanges(pages: number[]): string {
  const ranges = pages.reduce<[number, number][]>((all, page) => {
    const last = all.at(-1)
    return last && page === last[1] + 1 ? [...all.slice(0, -1), [last[0], page]] : [...all, [page, page]]
  }, [])
  return ranges.map(([first, last]) => (first === last ? `${first}` : `${first}–${last}`)).join(', ')
}
