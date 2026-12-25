import type { ReadingItem } from './script.js'
import type { Range } from './sentences.js'

export interface VoiceChoice {
  /** 1 is the voice's normal speed. */
  rate: number
  voiceId?: string
}

export interface SpeechRequest extends VoiceChoice {
  text: string
  /** Not every voice reports its words. */
  onWord: (start: number, length: number) => void
  onEnd: () => void
  onProblem: (code: string) => void
}

/** Something that can speak: the browser, or a fake one in tests. */
export interface SpeechEngine {
  speak: (request: SpeechRequest) => void
  stop: () => void
}

export interface ReadingPlace {
  index: number
  sentence: ReadingItem
  /** The student went here, instead of the reading moving on by itself. */
  hasJumped: boolean
}

export interface ReadingState extends VoiceChoice {
  status: 'stopped' | 'playing' | 'paused'
  /** Missing only when stopped. */
  place?: ReadingPlace
  word?: Range
  problem?: string
}

/** Reads a note one sentence at a time. It knows nothing about React or the
    browser, so its rules can be tested with a fake voice. */
export class ReadingPlayer {
  state: ReadingState
  private turn = 0
  private readonly listeners = new Set<() => void>()
  private script: ReadingItem[]
  private readonly engine: SpeechEngine

  constructor(script: ReadingItem[], engine: SpeechEngine, choice: VoiceChoice) {
    this.script = script
    this.engine = engine
    this.state = { ...choice, status: 'stopped' }
  }

  /** An arrow function, so React can be given it as it is. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** After an edit. The places of the old sentences no longer fit, so reading stops. */
  setScript(script: ReadingItem[]): void {
    if (JSON.stringify(script) === JSON.stringify(this.script)) return
    this.stop()
    this.script = script
  }

  /** From the title, or from the first sentence of one paragraph. */
  play(blockId?: string): void {
    const index = blockId ? this.script.findIndex((item) => item.blockId === blockId) : 0
    this.say(index, true)
  }

  /** A browser's own pause ends the sentence on Android, so we always stop it
      and later repeat the sentence. That works the same everywhere. */
  pause(): void {
    if (this.state.status !== 'playing') return
    this.silence()
    this.change({ status: 'paused', word: undefined })
  }

  resume(): void {
    if (this.state.place) this.say(this.state.place.index, true)
  }

  stop(): void {
    this.silence()
    this.change({ status: 'stopped', place: undefined, word: undefined, problem: undefined })
  }

  /** 1 is the next sentence, -1 the one before. */
  move(by: number): void {
    const { place, status } = this.state
    if (!place) return
    const index = Math.max(0, place.index + by)
    if (status === 'playing') return this.say(index, true)
    const sentence = this.script[index]
    if (!sentence) return this.stop()
    this.change({ place: { index, sentence, hasJumped: true }, word: undefined })
  }

  /** While reading, the sentence starts again so the change is heard at once. */
  choose(choice: Partial<VoiceChoice>): void {
    this.change({ ...choice, problem: undefined })
    if (this.state.status === 'playing' && this.state.place) this.say(this.state.place.index, false)
  }

  /** The state, if the sentence being read is in this block. */
  spokenIn(blockId: string): ReadingState | undefined {
    return this.state.place?.sentence.blockId === blockId ? this.state : undefined
  }

  private say(index: number, hasJumped: boolean): void {
    const sentence = this.script[index]
    if (!sentence) return this.stop()
    // Browsers can still report on a sentence we already left. Its turn is over, so it is ignored.
    const turn = ++this.turn
    const onlyNow = (act: () => void) => {
      if (turn === this.turn) act()
    }
    this.change({ status: 'playing', place: { index, sentence, hasJumped }, word: undefined, problem: undefined })
    this.engine.speak({
      text: sentence.say,
      rate: this.state.rate,
      voiceId: this.state.voiceId,
      onWord: (start, length) => onlyNow(() => this.markWord(sentence, start, length)),
      onEnd: () => onlyNow(() => this.say(index + 1, false)),
      onProblem: (code) => onlyNow(() => this.fail(code)),
    })
  }

  private markWord(sentence: ReadingItem, at: number, length: number): void {
    if (sentence.isCode) return // the voice says "Code example", which is not on the page
    const start = sentence.start + at
    this.change({ word: { start, end: start + length } })
  }

  private fail(code: string): void {
    this.pause()
    this.change({ problem: problemFor(code) })
  }

  private silence(): void {
    this.turn += 1
    this.engine.stop()
  }

  private change(changes: Partial<ReadingState>): void {
    this.state = { ...this.state, ...changes }
    this.listeners.forEach((listener) => listener())
  }
}

function problemFor(code: string): string | undefined {
  // All tabs share one voice. Another one started speaking, so this is only a pause.
  if (code === 'interrupted' || code === 'canceled') return undefined
  if (code === 'network') return 'This voice needs the internet. Check your connection or choose another voice.'
  if (code === 'not-allowed') return 'Your browser stopped the voice. Press Play to start it.'
  return 'The voice stopped working. Press Play to try again, or choose another voice.'
}
