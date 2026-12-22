// @vitest-environment node
import { formatDay } from './formatDay.js'

test('names tomorrow, and gives other days a weekday and date', () => {
  expect(formatDay('2026-12-29', '2026-12-28')).toBe('tomorrow')
  expect(formatDay('2027-01-03', '2026-12-28')).toBe('on Sunday, January 3')
})
