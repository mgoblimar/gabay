import { useContext, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { ReadingPlayer } from '../../lib/reading/player'
import { onVoicesChange, pickVoice, readVoices } from '../../lib/reading/speech'
import { useFollowReading } from './useFollowReading'
import { ReaderContext, useReadingState } from './useReader'
import './reading.css'

const SPEEDS = [0.75, 1, 1.25, 1.5]

/** The controls at the bottom of the screen, only while a note is being read. */
export function ReaderBar() {
  const player = useContext(ReaderContext)
  return player && <BarWhileReading player={player} />
}

function BarWhileReading({ player }: { player: ReadingPlayer }) {
  const { status } = useReadingState(player)
  return status === 'stopped' ? null : <OpenBar player={player} />
}

function OpenBar({ player }: { player: ReadingPlayer }) {
  const { status, place, problem, rate } = useReadingState(player)
  const bar = useRef<HTMLElement>(null)
  const playButton = useRef<HTMLButtonElement>(null)
  useBorrowedFocus(bar, playButton)
  useFollowReading(place, bar)
  const isPlaying = status === 'playing'

  return (
    <section ref={bar} className="reader" aria-label="Read to me">
      {problem && (
        <p className="reader-problem" role="alert">
          {problem}
        </p>
      )}
      <div className="reader-buttons">
        <button type="button" className="button button-quiet" aria-label="Back one sentence" onClick={() => player.move(-1)}>
          Back
        </button>
        <button ref={playButton} type="button" className="button button-quiet" onClick={() => (isPlaying ? player.pause() : player.resume())}>
          {isPlaying ? 'Pause' : 'Play'}
        </button>
        <button type="button" className="button button-quiet" aria-label="Next sentence" onClick={() => player.move(1)}>
          Next
        </button>
        <button type="button" className="button button-quiet" onClick={() => player.stop()}>
          Stop
        </button>
      </div>
      <div className="reader-choices">
        <label>
          Speed
          <select value={rate} onChange={(event) => player.choose({ rate: Number(event.target.value) })}>
            {SPEEDS.map((speed) => (
              <option key={speed} value={speed}>
                {speed}x
              </option>
            ))}
          </select>
        </label>
        <VoiceSelect player={player} />
      </div>
    </section>
  )
}

function VoiceSelect({ player }: { player: ReadingPlayer }) {
  const { voiceId } = useReadingState(player)
  const [voices, setVoices] = useState(readVoices)
  useEffect(() => onVoicesChange(() => setVoices(readVoices())), [])

  if (voices.length === 0) return <p>No voices found yet. If you hear nothing, add one in your device's speech settings.</p>
  return (
    <label className="reader-voice">
      Voice
      <select value={pickVoice(voices, voiceId)?.id} onChange={(event) => player.choose({ voiceId: event.target.value })}>
        {voices.map(({ id, name, needsInternet }) => (
          <option key={id} value={id}>
            {needsInternet ? `${name} (needs internet)` : name}
          </option>
        ))}
      </select>
    </label>
  )
}

/** The bar is far from the button that opened it, so the keyboard is brought
    here, and taken back when the bar closes. */
function useBorrowedFocus(bar: RefObject<HTMLElement | null>, target: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const opener = document.activeElement
    const openBar = bar.current
    target.current?.focus({ preventScroll: true })
    return () => {
      if (opener instanceof HTMLElement && openBar?.contains(document.activeElement)) opener.focus({ preventScroll: true })
    }
  }, [bar, target])
}
