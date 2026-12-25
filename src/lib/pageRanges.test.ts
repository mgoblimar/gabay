import { pageRanges } from './pageRanges'

test('pages in a row are shown as a range', () => {
  expect(pageRanges([1, 2, 3, 5, 8, 9])).toBe('1–3, 5, 8–9')
  expect(pageRanges([])).toBe('')
})
