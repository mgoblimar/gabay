import { clearLines } from './readPictures'

test('keeps the lines the reader is sure about and drops the guesses', () => {
  const lines = [
    { text: 'Steps Involved in Random Forest\n', confidence: 93 },
    { text: '. y -_— Na\n', confidence: 42 }, // a drawing
    { text: 'print(cm)\n', confidence: 75 },
  ]
  expect(clearLines(lines)).toBe('Steps Involved in Random Forest\nprint(cm)')
})

test('a page that is mostly guesses is not read at all, so handwriting leaves no scraps', () => {
  expect(clearLines([{ text: 'Ue', confidence: 80 }, { text: 'Thus he power of me test iS', confidence: 67 }])).toBe('')
})

test('marks without letters or digits are not text', () => {
  expect(clearLines([{ text: '— | ~\n', confidence: 90 }])).toBe('')
})
