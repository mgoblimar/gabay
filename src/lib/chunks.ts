import { trimEnds } from './extract/pdfText.js'
import type { Source } from './types.js'

/** One page from any source. Pages are numbered across all sources, so the AI
    can cite a single number and we look up the file and page ourselves. */
export interface Chunk {
  n: number
  sourceId: string
  page: number
  text: string
}

/** Leaves room in Gemma's 80,000 token memory for text with many numbers or symbols. */
export const MAX_BUILD_CHARS = 150_000

export function toChunks(sources: Source[]): Chunk[] {
  return sources
    .flatMap((source) => source.pages.map(({ page, text }) => ({ sourceId: source.id, page, text: trimEnds(text) })))
    .filter((chunk) => chunk.text !== '')
    .map((chunk, index) => ({ n: index + 1, ...chunk }))
}

/** About 20 pages. Shown a whole textbook at once, the AI only covered the start. */
export const PART_CHARS = 25_000

/** Groups pages, in order, into parts small enough to outline well. */
export function inParts(chunks: Chunk[]): Chunk[][] {
  return chunks.reduce<Chunk[][]>((parts, chunk) => {
    const last = parts.at(-1)
    const fits = last && countChars([...last, chunk]) <= PART_CHARS
    return fits ? [...parts.slice(0, -1), [...last, chunk]] : [...parts, [chunk]]
  }, [])
}

export function countChars(chunks: { text: string }[]): number {
  return chunks.reduce((total, chunk) => total + chunk.text.length, 0)
}
