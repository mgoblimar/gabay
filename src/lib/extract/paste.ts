import type { SourcePage } from '../types.js'

const PAGE_CHARS = 3000

/** Pasted text has no pages, so we make some: about 3,000 characters each,
    split at blank lines. That keeps "p. 2" useful for finding the original. */
export function extractPaste(text: string): SourcePage[] {
  return splitText(text, PAGE_CHARS).map((page, index) => ({ page: index + 1, text: page }))
}

/** Parts of at most `maxChars`, cut at blank lines where possible. */
export function splitText(text: string, maxChars: number): string[] {
  const blocks = text
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter((block) => block !== '')
    .flatMap((block) => splitLongBlock(block, maxChars))

  return blocks.reduce<string[]>((done, block) => {
    const last = done.at(-1)
    const joined = `${last}\n\n${block}`
    return last !== undefined && joined.length <= maxChars ? [...done.slice(0, -1), joined] : [...done, block]
  }, [])
}

function splitLongBlock(block: string, maxChars: number): string[] {
  const parts: string[] = []
  let rest = block
  while (rest.length > maxChars) {
    const start = rest.slice(0, maxChars)
    const lastGap = Math.max(start.lastIndexOf('\n'), start.lastIndexOf(' '))
    const cut = lastGap > 0 ? lastGap : maxChars
    parts.push(rest.slice(0, cut).trim())
    rest = rest.slice(cut).trim()
  }
  return [...parts, rest]
}
