import { AnswerError } from '../../lib/ai/askJson'
import { requestSpot } from '../../lib/api'
import { MAX_SAID_CHARS } from '../../lib/schemas'

export const MAX_LINES = 10

export interface CheckedLine {
  said: string
  /** `different` is only used when two looks agree and the note's line was found. */
  verdict: 'different' | 'same' | 'none' | 'unsure'
  /** The note's own words. */
  quote: string
  compare: string
}

/** One fact per line, or per sentence. The AI judges a single one much better
    than a whole paragraph. */
export function linesOf(text: string): string[] {
  return text
    .split(/\n+|(?<=[.!?])\s+(?=\p{Lu})/u)
    .map((line) => line.replace(/^\s*(?:[-*•–]|\d+[.)])\s+/, '').trim())
    .filter((line) => /[\p{L}\p{N}]/u.test(line))
}

/** Why these lines can't be checked, in words for the student. */
export function problemWithLines(lines: string[]): string | undefined {
  if (lines.length > MAX_LINES) return `You wrote ${lines.length} facts. Check up to ${MAX_LINES} at a time.`
  if (lines.some((line) => line.length > MAX_SAID_CHARS)) return `One line is very long. Keep each fact under ${MAX_SAID_CHARS} letters.`
  return undefined
}

/** Telling a student that a right answer is wrong does the most harm, so a
    difference is only shown when a second, differently worded look agrees. */
export async function checkLine(said: string, text: string, signal: AbortSignal): Promise<CheckedLine> {
  const unsure: CheckedLine = { said, verdict: 'unsure', quote: '', compare: '' }
  try {
    const first = await requestSpot({ text, said, isSecondLook: false }, { signal })
    if (first.verdict !== 'different') return { said, ...first }
    if (!first.quote) return unsure
    const second = await requestSpot({ text, said, isSecondLook: true }, { signal })
    return second.verdict === 'different' && second.quote ? { said, ...first } : { ...unsure, quote: first.quote }
  } catch (cause) {
    if (cause instanceof AnswerError) return unsure
    throw cause
  }
}
