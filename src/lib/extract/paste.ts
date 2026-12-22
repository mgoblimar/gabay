import type { SourcePage } from '../types.js'

const PAGE_CHARS = 3000

/** Pasted text has no pages, so we make some: about 3,000 characters each,
    split at blank lines. That keeps "p. 2" useful for finding the original. */
export function extractPaste(text: string): SourcePage[] {
  const blocks = text
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter((block) => block !== '')
    .flatMap(splitLongBlock)

  const pages = blocks.reduce<string[]>((done, block) => {
    const last = done.at(-1)
    const joined = `${last}\n\n${block}`
    return last !== undefined && joined.length <= PAGE_CHARS ? [...done.slice(0, -1), joined] : [...done, block]
  }, [])
  return pages.map((page, index) => ({ page: index + 1, text: page }))
}

function splitLongBlock(block: string): string[] {
  const parts: string[] = []
  let rest = block
  while (rest.length > PAGE_CHARS) {
    const start = rest.slice(0, PAGE_CHARS)
    const lastGap = Math.max(start.lastIndexOf('\n'), start.lastIndexOf(' '))
    const cut = lastGap > 0 ? lastGap : PAGE_CHARS
    parts.push(rest.slice(0, cut).trim())
    rest = rest.slice(cut).trim()
  }
  return [...parts, rest]
}
