import { shouldScroll } from './follow.js'

const view = { top: 1000, bottom: 1600 }

test('a sentence on screen stays where it is', () => {
  expect(shouldScroll({ view, now: { top: 1200, bottom: 1250 }, hasJumped: true })).toBe(false)
})

test('the page follows when the reading runs off the screen', () => {
  expect(shouldScroll({ view, last: { top: 1500, bottom: 1590 }, now: { top: 1595, bottom: 1650 }, hasJumped: false })).toBe(true)
})

test('a student who scrolled away is left alone', () => {
  expect(shouldScroll({ view, last: { top: 200, bottom: 250 }, now: { top: 260, bottom: 300 }, hasJumped: false })).toBe(false)
})

test('choosing a sentence brings it into view, even after scrolling away', () => {
  expect(shouldScroll({ view, last: { top: 200, bottom: 250 }, now: { top: 260, bottom: 300 }, hasJumped: true })).toBe(true)
})
