import { textOfPage, type Piece } from './pdfText.js'

/** One whole line. `wide` is the width of a letter: fixed for code, varied for text. */
const line = (str: string, x: number, y: number, { font = 'code', wide = 6 } = {}): Piece => ({
  str, fontName: font, transform: [10, 0, 0, 10, x, y], width: str.length * wide, hasEOL: true,
})
const prose = (str: string, x: number, y: number) => line(str, x, y, { font: 'text', wide: 4 + (str.length % 5) / 2 })

test('recognises a code font by its equal letters when the file does not say so', () => {
  const pieces = [prose('This is a loop', 50, 100), line('for a in b:', 80, 90), line('print(a)', 104, 80), line('done()', 80, 70), prose('It prints a', 50, 60)]
  expect(textOfPage(pieces, {})).toBe('This is a loop\nfor a in b:\n    print(a)\ndone()\nIt prints a')
})

test('code split into several pieces is indented once, and typed spaces count too', () => {
  const start = { ...line('if', 74, 90), hasEOL: false }
  const rest = { ...line(' x:', 86, 90) }
  expect(textOfPage([line('def f(x):', 50, 100), start, rest, line('    pass', 74, 80)], { code: { fontFamily: 'monospace' } })).toBe('def f(x):\n    if x:\n        pass')
})

test('two code blocks side by side are measured apart', () => {
  const pieces = [line('while a:', 50, 100), line('a -= 1', 74, 90), line('while b:', 300, 100), line('b -= 1', 324, 90)]
  expect(textOfPage(pieces, {})).toBe('while a:\n    a -= 1\nwhile b:\n    b -= 1')
})

test('a sentence that starts with a word in code font is not code', () => {
  const word = { ...line('low', 90, 90), hasEOL: false }
  const styles = { code: { fontFamily: 'monospace' } }
  expect(textOfPage([line('low = 0', 50, 100), word, prose(' is the first index', 110, 90)], styles)).toBe('low = 0\nlow is the first index')
})

test('a column of numbers is not code', () => {
  expect(textOfPage([line('100', 50, 100), line('200', 74, 90), line('300', 98, 80)], {})).toBe('100\n200\n300')
})
