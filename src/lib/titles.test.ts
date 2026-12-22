// @vitest-environment node
import { vi } from 'vitest'
import { cleanTitle, makeTitlesUnique, safeLink } from './titles.js'

test.each([
  ['TCP/IP: What is it?', 'TCP-IP - What is it'],
  ['A [[B]] #1', 'A B 1'],
  ['  Big-O   Notation. ', 'Big-O Notation'],
  ['???', 'Untitled topic'],
  ['CON', 'CON topic'],
])('cleans %j', (title, expected) => {
  expect(cleanTitle(title)).toBe(expected)
})

test('limits long titles to 80 characters', () => {
  expect(cleanTitle('x'.repeat(200))).toHaveLength(80)
})

test('cleaning a clean title changes nothing', () => {
  const once = cleanTitle(`${'x'.repeat(79)} y: z`)
  expect(cleanTitle(once)).toBe(once)
})

test('numbers repeated titles, ignoring case', () => {
  expect(makeTitlesUnique(['Stacks', 'stacks'], ['STACKS'])).toEqual(['Stacks (2)', 'stacks (3)'])
})

test('keeps numbered long titles within the limit', () => {
  const [, second] = makeTitlesUnique(['x'.repeat(80), 'x'.repeat(80)], [])
  expect(second).toHaveLength(80)
  expect(second).toMatch(/ \(2\)$/)
})

test('accepts only web links', () => {
  expect(safeLink(' https://classroom.google.com/c/1 ')).toBe('https://classroom.google.com/c/1')
  expect(safeLink('javascript:alert(1)')).toBeUndefined()
  expect(safeLink('not a link')).toBeUndefined()
})

test('checks links on older phones that lack URL.canParse', () => {
  const canParse = vi.spyOn(URL, 'canParse').mockImplementation(() => {
    throw new TypeError('URL.canParse is not a function')
  })
  expect(safeLink('')).toBeUndefined()
  expect(safeLink('https://drive.google.com/x')).toBe('https://drive.google.com/x')
  canParse.mockRestore()
})
