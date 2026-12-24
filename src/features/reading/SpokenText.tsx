import type { ReadingState } from '../../lib/reading/player'
import { cutText } from '../../lib/reading/script'
import { useSpoken } from './useReader'
import './reading.css'

interface MarkedTextProps {
  text: string
  /** Where this text begins inside its paragraph. */
  start: number
  spoken: ReadingState | undefined
}

/** Text with the spoken sentence and word marked. */
export function MarkedText({ text, start, spoken }: MarkedTextProps) {
  if (!spoken?.place) return text
  return cutText(text, start, { sentence: spoken.place.sentence, word: spoken.word }).map((piece, index) =>
    piece.mark ? (
      <span key={index} data-reading={piece.mark}>
        {piece.text}
      </span>
    ) : (
      piece.text
    ),
  )
}

/** A title or summary: plain words that can be read aloud. */
export function SpokenText({ blockId, text }: { blockId: string; text: string }) {
  return <MarkedText text={text} start={0} spoken={useSpoken(blockId)} />
}
