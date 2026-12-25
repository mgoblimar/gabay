// @vitest-environment node
import { afterEach, beforeEach, vi } from 'vitest'
import { isAiStarting } from './aiStatus.js'
import { WAIT_MS } from './ai/hosted.js'
import { requestOutline } from './api.js'

const fetchMock = vi.fn<typeof fetch>()
const body = { mode: 'cs' as const, examFormat: '', existingTitles: [], chunks: [{ n: 1, text: 'x' }] }
const outline = { topics: [{ title: 'Stacks', summary: 'LIFO', priority: 3, chunks: [1] }] }
const starting = () => Response.json({ success: false, error: 'Starting', code: 'starting' }, { status: 503 })

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('returns the outline', async () => {
  fetchMock.mockResolvedValueOnce(Response.json({ success: true, data: outline }))
  expect(await requestOutline(body)).toEqual(outline)
  expect(fetchMock.mock.calls[0]![0]).toBe('/api/outline')
})

test('waits for a starting AI and then carries on', async () => {
  fetchMock.mockResolvedValueOnce(starting()).mockResolvedValueOnce(Response.json({ success: true, data: outline }))
  const result = requestOutline(body)
  await vi.advanceTimersByTimeAsync(WAIT_MS - 1)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  expect(isAiStarting()).toBe(true)
  await vi.advanceTimersByTimeAsync(1)
  expect(await result).toEqual(outline)
  expect(isAiStarting()).toBe(false)
})

test('stops waiting after about 20 minutes', async () => {
  fetchMock.mockImplementation(async () => starting())
  const result = expect(requestOutline(body)).rejects.toThrow('The AI did not start. Please try again later.')
  await vi.advanceTimersByTimeAsync(21 * 60 * 1000)
  await result
  expect(isAiStarting()).toBe(false)
})

test('passes on the message from our server', async () => {
  fetchMock.mockResolvedValueOnce(Response.json({ success: false, error: 'Too much text.' }, { status: 413 }))
  await expect(requestOutline(body)).rejects.toThrow('Too much text.')
})

test('explains a lost connection', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
  await expect(requestOutline(body)).rejects.toThrow('Gabay could not reach the server. Check your connection and try again.')
})

test.each([
  ['an error page', () => new Response('<h1>Oops</h1>', { status: 500 })],
  ['data in the wrong shape', () => Response.json({ success: true, data: { topics: 'none' } })],
])('explains %s', async (_, respond) => {
  fetchMock.mockResolvedValueOnce(respond())
  await expect(requestOutline(body)).rejects.toThrow('The server gave an answer Gabay could not read. Please try again.')
})
