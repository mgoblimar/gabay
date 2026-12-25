// @vitest-environment jsdom
import { afterEach, beforeEach, vi } from 'vitest'
import { FakeSynthesis, FakeUtterance, fakeVoice } from './fakeSpeech.js'
import { browserSpeech, onVoicesChange, pickVoice, readVoices } from './speech.js'

let synthesis: FakeSynthesis
beforeEach(() => {
  vi.useFakeTimers()
  synthesis = new FakeSynthesis()
  vi.stubGlobal('speechSynthesis', synthesis)
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const request = (text: string) => ({ text, rate: 1, onWord: vi.fn(), onEnd: vi.fn(), onProblem: vi.fn() })

test('without speech in the browser there is no engine', () => {
  vi.stubGlobal('speechSynthesis', undefined)
  expect(browserSpeech()).toBeUndefined()
})

test('the first sentence starts at once, because phones only allow speech during a tap', () => {
  browserSpeech()!.speak(request('Hello.'))
  expect(synthesis.current?.text).toBe('Hello.')
})

test('after cutting off a sentence it waits a moment, or some browsers drop the new one', () => {
  const engine = browserSpeech()!
  engine.speak(request('One.'))
  engine.speak(request('Two.'))
  expect(synthesis.spoken).toHaveLength(1)
  vi.runAllTimers()
  expect(synthesis.current?.text).toBe('Two.')
})

test('stopping during that moment keeps it silent', () => {
  const engine = browserSpeech()!
  engine.speak(request('One.'))
  engine.speak(request('Two.'))
  engine.stop()
  vi.runAllTimers()
  expect(synthesis.spoken).toHaveLength(1)
})

test('speech left paused by an earlier page is woken up', () => {
  synthesis.paused = true
  browserSpeech()!.speak(request('Hello.'))
  expect(synthesis.paused).toBe(false)
})

test('reports words, and finds the length when the browser leaves it out', () => {
  const asked = request('Push adds one.')
  browserSpeech()!.speak(asked)
  synthesis.current!.onboundary?.({ name: 'sentence', charIndex: 0, charLength: 14 })
  synthesis.current!.onboundary?.({ name: 'word', charIndex: 0, charLength: 4 })
  synthesis.current!.onboundary?.({ name: 'word', charIndex: 5 })
  expect(asked.onWord.mock.calls).toEqual([
    [0, 4],
    [5, 4],
  ])
})

test('lists English voices and marks the ones that need the internet', () => {
  synthesis.voices = [fakeVoice('Zira'), fakeVoice('Google UK', { localService: false, lang: 'en-GB' }), fakeVoice('Paulina', { lang: 'es-MX' })]
  expect(readVoices()).toEqual([
    { id: 'Zira', name: 'Zira', needsInternet: false },
    { id: 'Google UK', name: 'Google UK', needsInternet: true },
  ])
})

test('offline, voices that need the internet are left out', () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  synthesis.voices = [fakeVoice('Google UK', { localService: false }), fakeVoice('Zira')]
  expect(readVoices().map(({ name }) => name)).toEqual(['Zira'])
})

test('uses the chosen voice, or else one that works offline', () => {
  const voices = [
    { id: 'g', name: 'Google', needsInternet: true },
    { id: 'z', name: 'Zira', needsInternet: false },
  ]
  expect(pickVoice(voices, 'g')?.id).toBe('g')
  expect(pickVoice(voices, 'gone')?.id).toBe('z')
  expect(pickVoice([], 'g')).toBeUndefined()
})

test('hears about voices that arrive late', () => {
  const listener = vi.fn()
  const leave = onVoicesChange(listener)
  synthesis.dispatchEvent(new Event('voiceschanged'))
  leave()
  synthesis.dispatchEvent(new Event('voiceschanged'))
  expect(listener).toHaveBeenCalledTimes(1)
})
