import type { Priority } from '../../lib/schemas'
import type { Note } from '../../lib/types'
import { findLinks, layoutMap } from './layoutMap'

function note(id: string, title: string, text = '', priority: Priority = 2): Note {
  return { id, subjectId: 's', title, summary: '', priority, keyTerms: [], paragraphs: [{ id: `${id}-p`, text, isCode: false, sourceId: 'src', page: 1 }] }
}

/** Topics of mixed size. Each links to the next one and to one further away. */
function vault(count: number): Note[] {
  return Array.from({ length: count }, (_, i) =>
    note(`n${i}`, `Topic ${i}`, `[[Topic ${i + 1}]] and [[Topic ${(i * 7) % count}]]`, ((i % 3) + 1) as Priority),
  )
}

test('two notes that link to each other get one line, and unknown titles get none', () => {
  const notes = [note('a', 'Stacks', 'See [[queues]] and [[Trees]]. A [[Stacks]] link to itself.'), note('b', 'Queues', 'See [[Stacks]].')]
  expect(findLinks(notes)).toEqual([['a', 'b']])
})

const sizes = [1, 2, 5, 20, 50].flatMap((count) => [280, 335, 640].map((width) => [count, width] as const))

test.each(sizes)('%i topics at %i px: nothing overlaps or leaves the map', (count, width) => {
  const { bubbles, height } = layoutMap(vault(count), width)
  expect(bubbles).toHaveLength(count)
  for (const [i, a] of bubbles.entries()) {
    expect(a.x - a.radius).toBeGreaterThanOrEqual(0)
    expect(a.x + a.radius).toBeLessThanOrEqual(width)
    expect(a.y - a.radius).toBeGreaterThanOrEqual(0)
    expect(a.y + a.radius).toBeLessThanOrEqual(height)
    for (const b of bubbles.slice(i + 1)) {
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(a.radius + b.radius)
    }
  }
})

test('the same vault gives the same map, whatever order storage returns it in', () => {
  const notes = vault(20)
  expect(layoutMap(notes.toReversed(), 640)).toEqual(layoutMap(notes, 640))
})

test('a more important topic gets a bigger bubble', () => {
  const { bubbles } = layoutMap([note('a', 'A', '', 1), note('b', 'B', '', 2), note('c', 'C', '', 3)], 640)
  const radiusOf = (id: string) => bubbles.find((bubble) => bubble.note.id === id)!.radius
  expect(radiusOf('a')).toBeLessThan(radiusOf('b'))
  expect(radiusOf('b')).toBeLessThan(radiusOf('c'))
})

test('a phone gets a taller map, not a smaller one', () => {
  const phone = layoutMap(vault(20), 335)
  const laptop = layoutMap(vault(20), 640)
  expect(phone.height).toBeGreaterThan(laptop.height)
  const area = ({ bubbles }: typeof phone) => bubbles.reduce((sum, { radius }) => sum + radius ** 2, 0)
  expect(area(phone)).toBe(area(laptop))
})
