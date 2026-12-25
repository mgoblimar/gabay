import type { SpeechEngine, SpeechRequest } from './player.js'
import { ReadingPlayer } from './player.js'
import type { ReadingItem } from './script.js'

const item = (blockId: string, say: string, start = 0): ReadingItem => ({ blockId, say, start, end: start + say.length, isCode: false })
const script = [item('title', 'Stacks'), item('p1', 'One two.'), item('p1', 'Three.', 9), { ...item('p2', 'Code example.'), end: 50, isCode: true }]

/** Remembers what it was asked to say. The test decides when a voice answers. */
function fakeEngine() {
  const said: SpeechRequest[] = []
  let stops = 0
  const engine: SpeechEngine = { speak: (request) => void said.push(request), stop: () => void stops++ }
  return { engine, said, last: () => said.at(-1)!, stops: () => stops }
}

function setUp() {
  const speech = fakeEngine()
  const player = new ReadingPlayer(script, speech.engine, { rate: 1 })
  return { player, ...speech, words: () => speech.said.map(({ text }) => text) }
}

test('reads one sentence after another, then stops', () => {
  const { player, last, words } = setUp()
  player.play()
  for (const _ of script) last().onEnd()
  expect(words()).toEqual(['Stacks', 'One two.', 'Three.', 'Code example.'])
  expect(player.state.status).toBe('stopped')
  expect(player.state.place).toBeUndefined()
})

test('starts from a chosen paragraph', () => {
  const { player, words } = setUp()
  player.play('p1')
  expect(words()).toEqual(['One two.'])
  expect(player.spokenIn('p1')).toBeDefined()
  expect(player.spokenIn('title')).toBeUndefined()
})

test('the spoken word is placed inside its paragraph', () => {
  const { player, last } = setUp()
  player.play('p1')
  last().onEnd()
  last().onWord(0, 5)
  expect(player.state.word).toEqual({ start: 9, end: 14 })
})

test('words of "Code example" are not looked up in the code', () => {
  const { player, last } = setUp()
  player.play('p2')
  last().onWord(5, 7)
  expect(player.state.word).toBeUndefined()
})

test('pause stops the voice, and play repeats the sentence from its start', () => {
  const { player, stops, words } = setUp()
  player.play('p1')
  player.pause()
  expect(player.state.status).toBe('paused')
  expect(stops()).toBe(1)
  player.resume()
  expect(words()).toEqual(['One two.', 'One two.'])
})

test('answers that arrive after a pause or a stop are ignored', () => {
  const { player, last, words } = setUp()
  player.play()
  const old = last()
  player.pause()
  old.onEnd()
  old.onProblem('interrupted')
  old.onWord(0, 3)
  expect(player.state).toMatchObject({ status: 'paused', word: undefined, problem: undefined })
  player.stop()
  old.onEnd()
  expect(player.state.status).toBe('stopped')
  expect(words()).toEqual(['Stacks'])
})

test('next and previous move by a sentence, also while paused', () => {
  const { player, words } = setUp()
  player.play()
  player.move(1)
  player.move(-1)
  player.move(-1) // already at the first one, so it repeats
  expect(words()).toEqual(['Stacks', 'One two.', 'Stacks', 'Stacks'])
  player.pause()
  player.move(1)
  expect(words()).toHaveLength(4)
  expect(player.state).toMatchObject({ status: 'paused', place: { index: 1 } })
})

test('next after the last sentence ends the reading', () => {
  const { player } = setUp()
  player.play('p2')
  player.move(1)
  expect(player.state.status).toBe('stopped')
})

test('a new speed or voice is used at once while reading', () => {
  const { player, last, said } = setUp()
  player.play()
  player.choose({ rate: 1.5 })
  expect(last()).toMatchObject({ text: 'Stacks', rate: 1.5 })
  player.pause()
  player.choose({ voiceId: 'zira' })
  expect(said).toHaveLength(2)
  player.resume()
  expect(last()).toMatchObject({ rate: 1.5, voiceId: 'zira' })
})

test('a voice that fails keeps the place and says what to do', () => {
  const { player, last } = setUp()
  player.play('p1')
  last().onProblem('network')
  expect(player.state.status).toBe('paused')
  expect(player.state.problem).toMatch(/needs the internet/)
  player.resume()
  expect(player.state.problem).toBeUndefined()
})

test('another tab taking over the voice only pauses', () => {
  const { player, last } = setUp()
  player.play()
  last().onProblem('interrupted')
  expect(player.state).toMatchObject({ status: 'paused', problem: undefined })
})

test('knows whether the student jumped or the reading moved on by itself', () => {
  const { player, last } = setUp()
  player.play()
  expect(player.state.place?.hasJumped).toBe(true)
  last().onEnd()
  expect(player.state.place?.hasJumped).toBe(false)
})

test('tells its listeners until they leave', () => {
  const { player } = setUp()
  let calls = 0
  const leave = player.subscribe(() => void calls++)
  player.play()
  expect(calls).toBe(1)
  leave()
  player.stop()
  expect(calls).toBe(1)
})

test('an edit stops the reading and the new words are read next time', () => {
  const { player, words } = setUp()
  player.play('p1')
  player.setScript([...script]) // the same words: nothing happens
  expect(player.state.status).toBe('playing')
  player.setScript([item('title', 'Stacks'), item('p1', 'New words.')])
  expect(player.state.status).toBe('stopped')
  player.play('p1')
  expect(words()).toEqual(['One two.', 'New words.'])
})
