// @vitest-environment node
import { mixChoices } from './mixChoices.js'

test('keeps every choice and moves the answer around', () => {
  const places = new Set<number>()
  for (let i = 0; i < 40; i++) {
    const choices = mixChoices(`answer ${i}`, ['x', 'y', 'z'])
    expect(choices.toSorted()).toEqual([`answer ${i}`, 'x', 'y', 'z'])
    places.add(choices.indexOf(`answer ${i}`))
  }
  expect(places.size).toBe(4)
})
