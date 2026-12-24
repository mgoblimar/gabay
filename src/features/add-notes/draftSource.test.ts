import { missingSteps } from './draftSource'

test('a build waits for files that are still being read', () => {
  const form = { sources: [{ id: '1', name: 'a.pdf', link: '', pages: [{ page: 1, text: 'x' }] }], name: 'N', mode: 'cs' as const, hasPermission: true }
  expect(missingSteps({ ...form, isReading: true })).toEqual(['files that are still being read'])
  expect(missingSteps({ ...form, isReading: false })).toEqual([])
})
