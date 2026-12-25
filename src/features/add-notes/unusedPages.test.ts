import type { Note, Source } from '../../lib/types'
import { unusedPages } from './unusedPages'

const source = (id: string, pages: number[]): Source => ({
  id, subjectId: 's1', name: `${id}.pdf`, pages: pages.map((page) => ({ page, text: `Page ${page}` })),
})
const noteFrom = (...cited: [string, number][]): Note => ({
  id: crypto.randomUUID(), subjectId: 's1', title: 't', summary: 's', priority: 2, keyTerms: [],
  paragraphs: cited.map(([sourceId, page], i) => ({ id: `${i}`, text: 'x', isCode: false, sourceId, page })),
})

test('lists the pages no note cites, file by file', () => {
  const notes = [noteFrom(['a', 1], ['a', 1]), noteFrom(['a', 3])]
  expect(unusedPages([source('a', [1, 2, 3]), source('b', [1])], notes)).toEqual([
    { id: 'a', name: 'a.pdf', count: 1, pages: '2' },
    { id: 'b', name: 'b.pdf', count: 1, pages: '1' },
  ])
})

test('a file whose pages are all used is not listed', () => {
  expect(unusedPages([source('a', [1])], [noteFrom(['a', 1])])).toEqual([])
})

test('pages in a row are shown as a range', () => {
  const [file] = unusedPages([source('a', [1, 2, 3, 4, 5, 6, 8, 9])], [noteFrom(['a', 4])])
  expect(file).toMatchObject({ count: 7, pages: '1–3, 5–6, 8–9' })
})

test('a page with no readable text is listed too, because it may be a picture that matters', () => {
  const scan = { ...source('a', [1]), pages: [{ page: 1, text: '' }] }
  expect(unusedPages([scan], [])).toMatchObject([{ pages: '1' }])
})
