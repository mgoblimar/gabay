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
