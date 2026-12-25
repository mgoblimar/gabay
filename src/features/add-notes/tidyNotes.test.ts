import { beforeEach, vi } from 'vitest'
import { AnswerError } from '../../lib/ai/askJson'
import { requestTidy } from '../../lib/api'
import { MAX_TIDY_CHARS } from '../../lib/schemas'
import { tidyNotes } from './tidyNotes'

vi.mock('../../lib/api')
const askMock = vi.mocked(requestTidy)
const onPart = vi.fn()
const tidy = (text: string, signal = new AbortController().signal) => tidyNotes(text, { signal, onPart })
const long = (word: string) => `${word} `.repeat(MAX_TIDY_CHARS / 8).trim()

beforeEach(() => {
  onPart.mockReset()
  askMock.mockReset().mockImplementation(async ({ text }) => ({ lines: [`${text[0]}1`, `${text[0]}2`] }))
})

test('long notes go part by part, in order, and say how far they are', async () => {
  expect(await tidy(`${long('aaaaa')}\n\n${long('bbbbb')}`)).toEqual({ text: 'a1\na2\n\nb1\nb2', kept: 0 })
  expect(onPart.mock.calls).toEqual([[1, 2], [2, 2]])
  for (const [{ text }] of askMock.mock.calls) expect(text.length).toBeLessThanOrEqual(MAX_TIDY_CHARS)
})

test('a part the AI could not tidy safely stays as the student wrote it', async () => {
  askMock.mockRejectedValueOnce(new AnswerError('unusable'))
  expect(await tidy(`${long('aaaaa')}\n\n${long('bbbbb')}`)).toEqual({ text: `${long('aaaaa')}\n\nb1\nb2`, kept: 1 })
})

test.each(['def f(x):\n    return x', 'int x = 1;\nint y = 2;'])('code never goes to the AI: %s', async (code) => {
  await expect(tidy(code)).rejects.toThrow('stayed as it was')
  expect(askMock).not.toHaveBeenCalled()
})

test('indented bullets are notes, not code', async () => {
  expect((await tidy('stacks\n  - push adds\n  - pop removes')).kept).toBe(0)
})

test('any other problem stops it and says why', async () => {
  askMock.mockRejectedValueOnce(new Error('No connection.'))
  await expect(tidy('stack = LIFO')).rejects.toThrow('No connection.')
})

test('a cancel stops before the next part', async () => {
  const controller = new AbortController()
  askMock.mockImplementationOnce(async () => {
    controller.abort()
    return { lines: ['a'] }
  })
  await expect(tidy(`${long('aaaaa')}\n\n${long('bbbbb')}`, controller.signal)).rejects.toMatchObject({ name: 'AbortError' })
  expect(askMock).toHaveBeenCalledTimes(1)
})
