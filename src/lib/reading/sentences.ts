/** A piece of a text, from `start` up to but not including `end`. */
export interface Range {
  start: number
  end: number
}

/** Chrome's online voices go silent about 15 seconds into one request
    (crbug.com/679437). This many letters stay under that, even at slow speed. */
const MAX_LENGTH = 140

/** A dot after these does not end a sentence. "No." counts only before a number. */
const ABBREVIATION = /(?:^|[\s("'])(?:Dr|Mr|Mrs|Ms|Prof|St|[Ff]igs?|e\.g|i\.e|vs|approx)\.$/
const NUMBER_SIGN = /(?:^|\s)No\.$/

export function splitSentences(text: string): Range[] {
  const ends = roughEnds(text).filter((end) => !isAbbreviation(text, end))
  return ends
    .map((end, i) => trim(text, { start: ends[i - 1] ?? 0, end }))
    .filter(({ start, end }) => end > start)
    .flatMap((sentence) => splitLong(text, sentence))
}

/** Where the browser thinks sentences end. Older browsers get a simple rule:
    a full stop, question mark or exclamation mark followed by a space. */
function roughEnds(text: string): number[] {
  if (typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' })
    return [...segmenter.segment(text)].map(({ index, segment }) => index + segment.length)
  }
  return [...[...text.matchAll(/[.!?]+["')\]]*\s+/g)].map((match) => match.index + match[0].length), text.length]
}

function isAbbreviation(text: string, end: number): boolean {
  if (end === text.length) return false
  const before = text.slice(0, end).trimEnd()
  return ABBREVIATION.test(before) || (NUMBER_SIGN.test(before) && /\d/.test(text.charAt(end)))
}

function trim(text: string, { start, end }: Range): Range {
  const words = text.slice(start, end)
  const spaceBefore = words.length - words.trimStart().length
  return { start: start + spaceBefore, end: start + spaceBefore + words.trim().length }
}

function splitLong(text: string, { start, end }: Range): Range[] {
  if (end - start <= MAX_LENGTH) return [{ start, end }]
  const cut = start + bestCut(text.slice(start, start + MAX_LENGTH))
  return [trim(text, { start, end: cut }), ...splitLong(text, trim(text, { start: cut, end }))]
}

/** After the last comma, semicolon or colon, else at the last space. */
function bestCut(words: string): number {
  const lastPause = [...words.matchAll(/[,;:]\s/g)].at(-1)
  if (lastPause) return lastPause.index + 1
  const lastSpace = words.lastIndexOf(' ')
  return lastSpace > 0 ? lastSpace : words.length
}
