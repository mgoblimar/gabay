// @vitest-environment node
import { linkedTitles } from '../../lib/links.js'
import { cleanTitle } from '../../lib/titles.js'
import { sampleVaults } from './index.js'

test('there is one Computer Science and one Nursing sample', () => {
  expect(sampleVaults.map((vault) => vault.subject.mode)).toEqual(['cs', 'nursing'])
})

test.each(sampleVaults)('every link, page and title in $subject.name is valid', ({ notes, sources }) => {
  const titles = notes.map((note) => note.title)
  expect(notes).toHaveLength(5)
  expect(new Set(titles).size).toBe(5)
  for (const note of notes) {
    expect(cleanTitle(note.title)).toBe(note.title)
    expect(linkedTitles(note).length).toBeGreaterThan(0)
    for (const title of linkedTitles(note)) {
      expect(titles).toContain(title)
      expect(title).not.toBe(note.title)
    }
    for (const paragraph of note.paragraphs) {
      const source = sources.find((s) => s.id === paragraph.sourceId)
      expect(source?.pages.map((page) => page.page)).toContain(paragraph.page)
    }
  }
})

test('ids are unique across both samples', () => {
  const ids = sampleVaults.flatMap(({ notes }) => notes.flatMap((note) => [note.id, ...note.paragraphs.map((p) => p.id)]))
  expect(new Set(ids).size).toBe(ids.length)
})

test.each(sampleVaults)('every note in $subject.name has 4 to 6 cards that point to a paragraph', ({ subject, notes, cards }) => {
  for (const note of notes) {
    const own = cards.filter((card) => card.noteId === note.id)
    expect(own.length).toBeGreaterThanOrEqual(4)
    expect(own.length).toBeLessThanOrEqual(6)
    for (const card of own) {
      const cited = note.paragraphs.find((p) => p.id === card.paragraphId)
      expect(cited, card.question).toBeDefined()
      expect(cited!.isCode, card.question).toBe(false)
      expect(card.subjectId).toBe(subject.id)
    }
  }
  expect(new Set(cards.map((card) => card.id)).size).toBe(cards.length)
  expect(cards.every((card) => notes.some((note) => note.id === card.noteId))).toBe(true)
})

test('nursing cards have four different choices with the answer among them', () => {
  for (const card of sampleVaults[1]!.cards) {
    expect(new Set(card.choices).size).toBe(4)
    expect(card.choices).toContain(card.answer)
    expect(card.rationale).toBeTruthy()
  }
})
