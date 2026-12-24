/** Stands in for the browser's speech in tests. jsdom has none. */
export class FakeUtterance {
  rate = 1
  lang = ''
  voice: SpeechSynthesisVoice | null = null
  onend?: () => void
  onerror?: (event: { error: string }) => void
  onboundary?: (event: { name: string; charIndex: number; charLength?: number }) => void
  constructor(readonly text: string) {}
}

export const fakeVoice = (name: string, changes: Partial<SpeechSynthesisVoice> = {}): SpeechSynthesisVoice => ({
  name,
  voiceURI: name,
  lang: 'en-US',
  localService: true,
  default: false,
  ...changes,
})

export class FakeSynthesis extends EventTarget {
  voices: SpeechSynthesisVoice[] = []
  spoken: FakeUtterance[] = []
  speaking = false
  pending = false
  paused = false

  getVoices = () => this.voices

  speak(utterance: FakeUtterance): void {
    this.spoken.push(utterance)
    this.speaking = true
  }

  /** Like the real one: the utterance that was cut off reports an error. */
  cancel(): void {
    const wasSpeaking = this.speaking
    this.speaking = false
    if (wasSpeaking) this.current?.onerror?.({ error: 'interrupted' })
  }

  resume(): void {
    this.paused = false
  }

  /** The voice reaches the end of its sentence. */
  finish(): void {
    this.speaking = false
    this.current?.onend?.()
  }

  get current(): FakeUtterance | undefined {
    return this.spoken.at(-1)
  }
}
