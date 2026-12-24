import type { SpeechEngine, SpeechRequest } from './player.js'

export interface Voice {
  id: string
  name: string
  /** The text is sent to the voice's maker, so it only works online. */
  needsInternet: boolean
}

/** Safari and some versions of Firefox drop a sentence that starts right after
    another was cut off (WebKit bug 191745, Mozilla bug 1522074). */
const PAUSE_AFTER_CUT = 100

const isEnglish = (voice: SpeechSynthesisVoice) => /^en\b|^en_/i.test(voice.lang)

/** The voices that can read a note now. Empty until the browser has loaded them. */
export function readVoices(): Voice[] {
  const all = window.speechSynthesis?.getVoices() ?? []
  const english = all.filter(isEnglish)
  return (english.length > 0 ? english : all)
    .map(({ voiceURI, name, localService }) => ({ id: voiceURI, name, needsInternet: !localService }))
    .filter((voice) => !voice.needsInternet || navigator.onLine)
}

/** Voices often arrive after the page has loaded, and change when it goes offline. */
export function onVoicesChange(listener: () => void): () => void {
  const speech = window.speechSynthesis
  speech?.addEventListener?.('voiceschanged', listener)
  window.addEventListener('online', listener)
  window.addEventListener('offline', listener)
  return () => {
    speech?.removeEventListener?.('voiceschanged', listener)
    window.removeEventListener('online', listener)
    window.removeEventListener('offline', listener)
  }
}

/** The chosen voice, or else one on this device: it works offline and usually
    reports each word. */
export const pickVoice = (voices: Voice[], chosenId?: string): Voice | undefined =>
  voices.find(({ id }) => id === chosenId) ?? voices.find(({ needsInternet }) => !needsInternet) ?? voices[0]

/** The browser's own voice, or nothing if it can't speak. */
export function browserSpeech(): SpeechEngine | undefined {
  const speech = window.speechSynthesis
  if (!speech) return undefined
  let waiting: number | undefined

  function stop(): void {
    window.clearTimeout(waiting)
    speech.cancel()
  }

  function speak(request: SpeechRequest): void {
    const utterance = makeUtterance(request)
    const start = () => {
      if (speech.paused) speech.resume() // an earlier page may have left it paused
      speech.speak(utterance)
    }
    const isBusy = speech.speaking || speech.pending
    window.clearTimeout(waiting)
    if (!isBusy) return start() // phones only allow the first sentence during a tap
    speech.cancel()
    waiting = window.setTimeout(start, PAUSE_AFTER_CUT)
  }

  return { speak, stop }
}

function makeUtterance({ text, rate, voiceId, onWord, onEnd, onProblem }: SpeechRequest): SpeechSynthesisUtterance {
  const utterance = new SpeechSynthesisUtterance(text)
  const picked = pickVoice(readVoices(), voiceId)
  utterance.voice = window.speechSynthesis.getVoices().find((voice) => voice.voiceURI === picked?.id) ?? null
  utterance.lang = utterance.voice?.lang ?? 'en-US'
  utterance.rate = rate
  utterance.onend = onEnd
  utterance.onerror = (event) => onProblem(event.error)
  utterance.onboundary = ({ name, charIndex, charLength }) => {
    if (name === 'sentence') return
    // Some browsers leave the length out. Then the word ends at the next space.
    onWord(charIndex, charLength || text.slice(charIndex).search(/\s|$/))
  }
  return utterance
}
