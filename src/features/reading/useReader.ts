import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react'
import { ReadingPlayer, type ReadingState, type VoiceChoice } from '../../lib/reading/player'
import { readingScript } from '../../lib/reading/script'
import { browserSpeech } from '../../lib/reading/speech'
import type { Note } from '../../lib/types'

/** The open note's player. Empty when the browser can't speak. */
export const ReaderContext = createContext<ReadingPlayer | undefined>(undefined)

/** The next note starts with the speed and voice of the last one. */
let lastChoice: VoiceChoice = { rate: 1 }

/** One player per open note. The browser would keep talking after the student
    leaves, so leaving or closing the page stops it. */
export function useReader(note: Note): ReadingPlayer | undefined {
  const [player] = useState(() => {
    const speech = browserSpeech()
    return speech && new ReadingPlayer(readingScript(note), speech, lastChoice)
  })

  useEffect(() => player?.setScript(readingScript(note)), [player, note])

  useEffect(() => {
    if (!player) return
    const stop = () => player.stop()
    window.addEventListener('pagehide', stop)
    return () => {
      window.removeEventListener('pagehide', stop)
      lastChoice = { rate: player.state.rate, voiceId: player.state.voiceId }
      stop()
    }
  }, [player])

  return player
}

export const useReadingState = (player: ReadingPlayer): ReadingState => useSyncExternalStore(player.subscribe, () => player.state)

const neverChanges = () => () => {}

/** What is being read in this block, or nothing. Only the block being read
    draws itself again for each word. */
export function useSpoken(blockId: string): ReadingState | undefined {
  const player = useContext(ReaderContext)
  return useSyncExternalStore(player?.subscribe ?? neverChanges, () => player?.spokenIn(blockId))
}
