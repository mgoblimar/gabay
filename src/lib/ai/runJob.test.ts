// @vitest-environment node
import { afterEach, beforeEach, vi } from 'vitest'
import { z } from 'zod'
import { cardsJob, noteJob, outlineJob, simplifyJob } from './jobs.js'
import { runJob } from './runJob.js'

const fetchMock = vi.fn<typeof fetch>()
const paragraph = { mode: 'cs' as const, language: 'taglish' as const, title: 'Stacks', text: 'A stack is LIFO.' }

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => {
  vi.unstubAllGlobals()
})

test('the hosted AI gets the job and its input, never a prompt', async () => {
  fetchMock.mockResolvedValueOnce(Response.json({ success: true, data: { text: 'LIFO siya.' } }))
  expect(await runJob(simplifyJob, paragraph)).toEqual({ text: 'LIFO siya.' })
  const [url, init] = fetchMock.mock.calls[0]!
  expect(url).toBe('/api/simplify')
  expect(JSON.parse(String(init!.body))).toEqual(paragraph)
})

test('a cancelled job stops its request and says so with an AbortError', async () => {
  fetchMock.mockImplementation((_, init) => new Promise((_resolve, reject) => {
    init!.signal!.addEventListener('abort', () => reject(init!.signal!.reason))
  }))
  const controller = new AbortController()
  const result = runJob(simplifyJob, paragraph, { signal: controller.signal })
  controller.abort()
  await expect(result).rejects.toMatchObject({ name: 'AbortError' })
})

test('cancelling also ends the wait for an AI that is starting', async () => {
  fetchMock.mockImplementation(async () => Response.json({ success: false, error: 'Starting', code: 'starting' }, { status: 503 }))
  const controller = new AbortController()
  const result = runJob(simplifyJob, paragraph, { signal: controller.signal })
  await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
  controller.abort()
  await expect(result).rejects.toMatchObject({ name: 'AbortError' })
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

test('every job of today is a big one, for a bigger model', () => {
  expect([outlineJob, noteJob, cardsJob, simplifyJob].map((job) => job.size)).toEqual(['big', 'big', 'big', 'big'])
})

test('a job turns the model labels back into page numbers', () => {
  const pages = [{ n: 7, text: 'LIFO' }]
  const { schema, toResult } = outlineJob.answer({ mode: 'cs', examFormat: '', existingTitles: [], chunks: pages })
  const raw = schema.parse({ topics: [{ title: 'Stacks', summary: 'LIFO', priority: 3, chunks: ['c7'] }] })
  expect(toResult(raw).topics[0]!.chunks).toEqual([7])
  expect(JSON.stringify(z.toJSONSchema(schema))).toContain('"enum":["c7"]')
})
