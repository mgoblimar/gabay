import { useContext } from 'react'
import { ReaderContext } from './useReader'
import './reading.css'

/** The note's main reading control. */
export function ReadToMe() {
  const player = useContext(ReaderContext)
  if (!player) return <p className="read-missing">This browser can't read aloud. Try Chrome, Edge or Safari.</p>
  return (
    <button type="button" className="button button-quiet" onClick={() => player.play()}>
      Read to me
    </button>
  )
}

/** After "Show me where": one tap reads the paragraph that answers the card. */
export function ReadThis({ blockId }: { blockId: string }) {
  const player = useContext(ReaderContext)
  if (!player) return null
  return (
    <button type="button" className="button button-quiet" onClick={() => player.play(blockId)}>
      Read this to me
    </button>
  )
}

/** A small arrow after a paragraph. */
export function ReadFromHere({ blockId }: { blockId: string }) {
  const player = useContext(ReaderContext)
  if (!player) return null
  return (
    <button type="button" className="read-from-here" aria-label="Read from here" title="Read from here" onClick={() => player.play(blockId)}>
      <svg viewBox="0 0 10 12" width="10" height="12" aria-hidden="true">
        <path d="M0 0v12l10-6z" fill="currentColor" />
      </svg>
    </button>
  )
}
