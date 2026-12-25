import { AnswerError } from '../../lib/ai/askJson'
import { requestTidy } from '../../lib/api'
import { splitText } from '../../lib/extract'
import { MAX_TIDY_CHARS } from '../../lib/schemas'

/** About 2,000 words. On a laptop that already takes a few minutes. */
export const MAX_NOTES_CHARS = 12_000

export interface TidiedNotes {
  text: string
  /** How many parts stayed as the student wrote them. */
  kept: number
}

interface TidyOptions {
  signal: AbortSignal
  onPart: (part: number, total: number) => void
}

/** Tidies long notes part by part, because a small model loses things in a long
    text. If an answer for one part can't be trusted, that part stays as it was. */
export async function tidyNotes(text: string, { signal, onPart }: TidyOptions): Promise<TidiedNotes> {
  const parts = splitText(text, MAX_TIDY_CHARS)
  const done: { text: string; isKept: boolean }[] = []
  for (const [index, part] of parts.entries()) {
    signal.throwIfAborted()
    onPart(index + 1, parts.length)
    done.push(await tidyPart(part, signal))
  }
  const kept = done.filter((part) => part.isKept).length
  if (kept === done.length) throw new Error('Your text stayed as it was. It looks like code, or the AI might have changed a fact.')
  return { text: done.map((part) => part.text).join('\n\n'), kept }
}

async function tidyPart(part: string, signal: AbortSignal) {
  if (hasCodeLayout(part)) return { text: part, isKept: true }
  try {
    const { lines } = await requestTidy({ text: part }, { signal })
    return { text: lines.join('\n'), isKept: false }
  } catch (cause) {
    if (cause instanceof AnswerError) return { text: part, isKept: true }
    throw cause
  }
}

/** The AI's lines have no spaces in front, and Python breaks without them. */
const hasCodeLayout = (text: string) => /^(?:\t| {2,})(?![-*•–\d\s])\S/m.test(text) || /[;{}][ \t]*$/m.test(text)
