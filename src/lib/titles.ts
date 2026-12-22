import { MAX_TITLE_CHARS } from './schemas.js'

/** Names Windows refuses for files, whatever the extension. */
const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)$/i

/** A note's title is also its file name in the Obsidian export, so characters
    that break files or [[links]] are removed here, once. */
export function cleanTitle(title: string): string {
  const cleaned = title
    .replace(/[/\\]/g, '-')
    .replace(/\s*:\s*/g, ' - ')
    .replace(/[*?"<>|#^[\]\p{Cc}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
  const short = cleaned.slice(0, MAX_TITLE_CHARS).replace(/[. ]+$/, '')
  if (short === '') return 'Untitled topic'
  return RESERVED.test(short) ? `${short} topic` : short
}

/** Links find a note by its title, so no two notes in a subject may share one. */
export function makeTitlesUnique(titles: string[], taken: string[]): string[] {
  const used = new Set(taken.map((title) => title.toLowerCase()))
  return titles.map((title) => {
    let candidate = title
    for (let n = 2; used.has(candidate.toLowerCase()); n++) {
      const suffix = ` (${n})`
      candidate = title.slice(0, MAX_TITLE_CHARS - suffix.length) + suffix
    }
    used.add(candidate.toLowerCase())
    return candidate
  })
}

/** Accepts web addresses only, so a saved link can never run a script. */
export function safeLink(link: string): string | undefined {
  const trimmed = link.trim()
  try {
    return /^https?:$/.test(new URL(trimmed).protocol) ? trimmed : undefined
  } catch {
    return undefined // not a link. URL.canParse would be shorter, but older phones lack it
  }
}
