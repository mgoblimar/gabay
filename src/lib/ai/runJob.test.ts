// @vitest-environment node
import { afterEach, beforeEach, vi } from 'vitest'
import { z } from 'zod'
import { completeInBrowser } from './browserAi.js'
import { cardsJob, helloJob, missedJob, noteJob, outlineJob, simplifyJob } from './jobs.js'
import { pickProvider, runJob, runWith } from './runJob.js'
import { DEFAULT_AI } from './settings.js'

vi.mock('./browserAi.js')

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

test('writing notes, cards and Taglish are big jobs, and a missed card is a small one', () => {
  expect(missedJob.size).toBe('small')
  expect([outlineJob, noteJob, cardsJob, simplifyJob].map((job) => job.size)).toEqual(['big', 'big', 'big', 'big'])
})

test('a job turns the model labels back into page numbers', () => {
  const pages = [{ n: 7, text: 'LIFO' }]
  const { schema, toResult } = outlineJob.answer({ mode: 'cs', examFormat: '', existingTitles: [], chunks: pages })
  const raw = schema.parse({ topics: [{ title: 'Stacks', summary: 'LIFO', priority: 3, chunks: ['c7'] }] })
  expect(toResult(raw).topics[0]!.chunks).toEqual([7])
  expect(JSON.stringify(z.toJSONSchema(schema))).toContain('"enum":["c7"]')
})

describe('who runs a job', () => {
  const pick = (size: 'small' | 'big', isBrowserOn: boolean, bigger: 'hosted' | 'local' | 'own' | 'none') => pickProvider(size, { ...DEFAULT_AI, isBrowserOn, bigger })

  test('small jobs stay in the browser when the model is on, and big ones never go there', () => {
    expect(pick('small', true, 'hosted')).toBe('browser')
    expect(pick('small', false, 'local')).toBe('local')
    expect(pick('big', true, 'hosted')).toBe('hosted')
    expect(pick('big', true, 'own')).toBe('own')
  })

  test('with only the browser model, a big job says it needs a bigger AI', () => {
    expect(() => pick('big', true, 'none')).toThrow('needs a bigger AI')
  })

  test('with no AI at all, it says so and that the vault still works', () => {
    expect(() => pick('small', false, 'none')).toThrow('still works')
  })
})

test('the browser model gets the prompt, a short limit, and the same checks', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const complete = vi.mocked(completeInBrowser)
  complete.mockResolvedValueOnce({ text: '{"text":"Wait 9 hours."}', wasCutOff: false }).mockResolvedValueOnce({ text: '{"text":"Every 2 hours."}', wasCutOff: false })
  const card = { question: 'How often?', answer: 'Every 2 hours', chosen: 'Once a day', text: 'Turn the patient every 2 hours.' }
  expect(await runWith('browser', missedJob, card)).toEqual({ text: 'Every 2 hours.' })
  expect(complete).toHaveBeenCalledTimes(2) // 9 is not on the card or in the note
  expect(complete.mock.calls[0]![0].max_tokens).toBe(missedJob.maxTokens)
  expect(fetchMock).not.toHaveBeenCalled()
  vi.restoreAllMocks()
})

test('testing a local AI sends one tiny request to it', async () => {
  fetchMock.mockResolvedValueOnce(Response.json({ choices: [{ message: { content: '{"isReady":true}' }, finish_reason: 'stop' }] }))
  await expect(runWith('local', helloJob, { text: 'Hello' })).rejects.toThrow('Choose a model')
  expect(fetchMock).not.toHaveBeenCalled()
})
