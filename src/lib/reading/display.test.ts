// @vitest-environment jsdom
import { afterEach, beforeEach, vi } from 'vitest'
import { applyDisplay, loadDisplay, NORMAL_DISPLAY, readDisplay, saveDisplay } from './display.js'

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

test('a saved choice comes back on the next visit', () => {
  saveDisplay({ isEasier: true, textSize: 'large' })
  expect(loadDisplay()).toEqual({ isEasier: true, textSize: 'large' })
})

test.each(['', 'not json', 'null', '{"isEasier":"yes","textSize":"huge"}'])('a damaged choice (%j) gives the normal display', (saved) => {
  localStorage.setItem('gabay-display', saved)
  expect(loadDisplay()).toEqual(NORMAL_DISPLAY)
})

test('blocked storage gives the normal display and does not break the page', () => {
  const blocked = () => {
    throw new DOMException('denied', 'SecurityError')
  }
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)
  expect(loadDisplay()).toEqual(NORMAL_DISPLAY)
  expect(() => saveDisplay({ isEasier: true, textSize: 'normal' })).not.toThrow()
})

test('the page carries the choice, and can be read back', () => {
  const page = document.createElement('html')
  expect(readDisplay(page)).toEqual(NORMAL_DISPLAY)
  applyDisplay(page, { isEasier: true, textSize: 'largest' })
  expect(page).toHaveAttribute('data-easier-to-read', 'true')
  expect(readDisplay(page)).toEqual({ isEasier: true, textSize: 'largest' })
})
