// @vitest-environment jsdom
import { afterEach, beforeEach, vi } from 'vitest'
import { changeAiSettings, DEFAULT_AI, readAiSettings, reloadAiSettings } from './settings.js'

beforeEach(() => {
  localStorage.clear()
  reloadAiSettings()
})
afterEach(() => {
  vi.restoreAllMocks()
})

test('starts with the hosted AI and no browser model', () => {
  expect(readAiSettings()).toEqual(DEFAULT_AI)
  expect(DEFAULT_AI).toMatchObject({ bigger: 'hosted', isBrowserOn: false, browserModel: 'qwen-2b' })
})

test('a choice survives a refresh', () => {
  changeAiSettings({ bigger: 'own', own: { url: 'https://ai.test/v1', model: 'gemma', key: 'secret' } })
  reloadAiSettings()
  expect(readAiSettings()).toMatchObject({ bigger: 'own', own: { key: 'secret' } })
})

test.each(['not json', '{"bigger":"wrong"}', 'null'])('damaged settings (%s) fall back to the defaults', (saved) => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  localStorage.setItem('gabay-ai', saved)
  reloadAiSettings()
  expect(readAiSettings()).toEqual(DEFAULT_AI)
})

test('blocked storage does not lose the choice before the page closes', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  changeAiSettings({ bigger: 'none' })
  expect(readAiSettings().bigger).toBe('none')
})
