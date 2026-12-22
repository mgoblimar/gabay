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
    .flatMap((source) => source.pages.map(({ page, text }) => ({ sourceId: source.id, page, text: text.trim() })))
    .filter((chunk) => chunk.text !== '')
    .map((chunk, index) => ({ n: index + 1, ...chunk }))
}

export function countChars(chunks: { text: string }[]): number {
  return chunks.reduce((total, chunk) => total + chunk.text.length, 0)
}
