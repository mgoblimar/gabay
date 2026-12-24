import { wrapTitle } from './wrapTitle'

test('a short title stays on one line', () => {
  expect(wrapTitle('Stacks', 11)).toEqual(['Stacks'])
})

test('a longer title wraps between words', () => {
  expect(wrapTitle('Airway Breathing Circulation', 11)).toEqual(['Airway', 'Breathing', 'Circulation'])
  expect(wrapTitle('The Nursing Process', 11)).toEqual(['The Nursing', 'Process'])
})

test('a title that needs more than three lines ends with an ellipsis', () => {
  const lines = wrapTitle('Introduction to the History of Computing Machines', 13)
  expect(lines).toEqual(['Introduction', 'to the', 'History of…'])
})

test('no line is ever longer than allowed, even with one endless word', () => {
  for (const title of ['Pneumonoultramicroscopic Findings', 'A'.repeat(80), 'Electroencephalography', 'Go to Communications']) {
    const lines = wrapTitle(title, 11)
    expect(lines.length).toBeLessThanOrEqual(3)
    expect(lines.every((line) => line.length <= 11)).toBe(true)
  }
  expect(wrapTitle('Electroencephalography', 11)).toEqual(['Electroenc…'])
})
