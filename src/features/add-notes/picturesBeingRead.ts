import { ExtractError } from '../../lib/extract'
import { readPictures } from '../../lib/extract/readPictures'
import type { DraftSource } from './draftSource'

/** How to stop each file's reading. Kept outside React, so reading goes on while
    the student visits another page and can still be stopped afterwards. */
const running = new Map<string, AbortController>()

export const stopReading = (sourceId: string) => running.get(sourceId)?.abort()

/** Reads the pages of one PDF that are pictures, and puts the text in the form. */
export async function startReading(
  { id, file }: DraftSource,
  pages: number[],
  onChange: (change: (source: DraftSource) => DraftSource) => void,
): Promise<void> {
  if (!file || running.has(id)) return
  const controller = new AbortController()
  running.set(id, controller)
  onChange((source) => ({ ...source, isBeingRead: true, pictureProblem: undefined, progress: { done: 0, total: pages.length } }))
  try {
    await readPictures(file, pages, {
      signal: controller.signal,
      onPage: (read) =>
        onChange((source) => ({
          ...source,
          tried: [...(source.tried ?? []), read.page],
          progress: source.progress && { ...source.progress, done: source.progress.done + 1 },
          pages: source.pages.map((old) => (old.page === read.page ? read : old)),
        })),
    })
  } catch (cause) {
    const isKnown = cause instanceof ExtractError
    if (!isKnown) console.error('Could not read the pictures', cause)
    const pictureProblem = isKnown ? cause.message : 'The pictures could not be read. Try again or paste the text.'
    onChange((source) => ({ ...source, pictureProblem }))
  } finally {
    running.delete(id)
    onChange((source) => ({ ...source, isBeingRead: false, progress: undefined }))
  }
}
