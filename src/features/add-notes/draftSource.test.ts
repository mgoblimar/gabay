import { missingSteps, newDraft, toSource } from './draftSource'

test('a build waits for files that are still being read', () => {
  const form = { sources: [{ id: '1', name: 'a.pdf', link: '', pages: [{ page: 1, text: 'x' }] }], name: 'N', mode: 'cs' as const, isExamOver: false, hasPermission: true }
  expect(missingSteps({ ...form, isReading: true })).toEqual(['files that are still being read'])
  expect(missingSteps({ ...form, isReading: false })).toEqual([])
})

const ready = { name: 'N', mode: 'cs' as const, isExamOver: false, hasPermission: true, isReading: false }
const scan = newDraft('scan.pdf', [{ page: 1, text: '' }], '', new File(['x'], 'scan.pdf'))

test('a build needs at least one page with text', () => {
  expect(missingSteps({ ...ready, sources: [scan] })).toEqual(['a file with text Gabay can read'])
  expect(missingSteps({ ...ready, sources: [scan, newDraft('a.pdf', [{ page: 1, text: 'x' }])] })).toEqual([])
})

test('a build waits while pictures are being read', () => {
  expect(missingSteps({ ...ready, sources: [{ ...scan, isBeingRead: true }] })).toEqual(['files that are still being read'])
})

test('only the text is stored, never the file itself', () => {
  expect(toSource({ ...scan, isBeingRead: false }, 's1')).toEqual({ id: scan.id, name: 'scan.pdf', pages: scan.pages, subjectId: 's1' })
})
