// @vitest-environment node
import { afterEach, beforeEach, vi } from 'vitest'
import { POST as postCards } from '../api/cards.js'
import { POST as postNote } from '../api/note.js'
import { POST as postOutline } from '../api/outline.js'
import { POST as postSimplify } from '../api/simplify.js'
import { CardsDraft, NoteDraft, Outline } from '../src/lib/schemas.js'
import { allowRequest, MAX_REQUESTS } from './limits.js'

const fetchMock = vi.fn<typeof fetch>()
const outlineBody = { mode: 'cs', examFormat: '', existingTitles: [], chunks: [{ n: 1, text: 'A stack is last in, first out.' }] }
const topic = { title: 'Stacks', summary: 'Last in, first out.', priority: 3, chunks: [1] }

let visitor = 0
function post(body: unknown, ip = `10.0.0.${++visitor}`) {
  return new Request('https://gabay.test/api', {
    method: 'POST',
    headers: { 'x-forwarded-for': ip },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('AI_MODE', 'mock')
  fetchMock.mockReset()
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

test('mock mode returns valid data without calling the AI', async () => {
  const outline = await (await postOutline(post(outlineBody))).json()
  expect(outline.success).toBe(true)
  expect(Outline.safeParse(outline.data).success).toBe(true)
  const note = await (await postNote(post({ ...outlineBody, existingTitles: undefined, topic, titles: ['Stacks', 'Queues'] }))).json()
  expect(NoteDraft.safeParse(note.data).success).toBe(true)
  expect(fetchMock).not.toHaveBeenCalled()
})

test.each(['off', '', 'typo'])('AI_MODE=%j answers 503 and mentions the sample vaults', async (mode) => {
  vi.stubEnv('AI_MODE', mode)
  const response = await postOutline(post(outlineBody))
  expect(response.status).toBe(503)
  expect(await response.json()).toEqual({ success: false, error: expect.stringContaining('sample vaults') })
})

test('live mode without a server address counts as off', async () => {
  vi.stubEnv('AI_MODE', 'live')
  vi.stubEnv('AI_BASE_URL', '')
  expect((await postOutline(post(outlineBody))).status).toBe(503)
})

test('passes the starting code to the browser', async () => {
  vi.stubEnv('AI_MODE', 'live')
  vi.stubEnv('AI_BASE_URL', 'https://ai.test/v1')
  vi.stubEnv('AI_MODEL', 'gemma')
  fetchMock.mockResolvedValueOnce(new Response('', { status: 503 }))
  const response = await postOutline(post(outlineBody))
  expect(response.status).toBe(503)
  expect(await response.json()).toMatchObject({ success: false, code: 'starting' })
})

test.each(['not json', { mode: 'law' }, { ...outlineBody, chunks: [] }])('a bad body answers 400', async (body) => {
  expect((await postOutline(post(body))).status).toBe(400)
})

test('more than 150,000 characters answers 413', async () => {
  const chunks = [{ n: 1, text: 'x'.repeat(150_001) }]
  expect((await postOutline(post({ ...outlineBody, chunks }))).status).toBe(413)
})

test('one request over the limit answers 429', async () => {
  for (let i = 0; i < MAX_REQUESTS; i++) allowRequest('9.9.9.9', Date.now())
  expect((await postOutline(post(outlineBody, '9.9.9.9'))).status).toBe(429)
  expect((await postOutline(post(outlineBody, '8.8.8.8'))).status).toBe(200)
})

test('the limit resets after ten minutes', () => {
  for (let i = 0; i < MAX_REQUESTS; i++) allowRequest('7.7.7.7', 0)
  expect(allowRequest('7.7.7.7', 599_999)).toBe(false)
  expect(allowRequest('7.7.7.7', 600_001)).toBe(true)
})

test('waiting for the AI to start does not use up the limit', async () => {
  vi.stubEnv('AI_MODE', 'live')
  vi.stubEnv('AI_BASE_URL', 'https://ai.test/v1')
  vi.stubEnv('AI_MODEL', 'gemma')
  fetchMock.mockImplementation(async () => new Response('', { status: 503 }))
  for (let i = 0; i <= MAX_REQUESTS; i++) {
    expect((await postOutline(post(outlineBody, '6.6.6.6'))).status).toBe(503)
  }
})

test('a class of 20 behind one address can each build a vault', () => {
  const requestsPerVault = 25 // one outline, a dozen notes and their cards
  for (let i = 0; i < 20 * requestsPerVault; i++) expect(allowRequest('5.5.5.5', 0)).toBe(true)
})

const noteBody = { mode: 'cs', examFormat: '', topic, titles: [], chunks: outlineBody.chunks }

test.each([
  ['a long topic title', { ...noteBody, topic: { ...topic, title: 'x'.repeat(81) } }],
  ['a long summary', { ...noteBody, topic: { ...topic, summary: 'x'.repeat(2_001) } }],
  ['too many page numbers', { ...noteBody, topic: { ...topic, chunks: Array(2_001).fill(1) } }],
  ['too many pages', { ...noteBody, chunks: Array(2_001).fill({ n: 1, text: '' }) }],
])('%s answers 400', async (_, body) => {
  expect((await postNote(post(noteBody))).status).toBe(200)
  expect((await postNote(post(body))).status).toBe(400)
})

const cardsBody = { mode: 'cs', examFormat: '', title: 'Stacks', chunks: [{ n: 1, text: 'LIFO', isCode: false }] }

test('cards work in mock mode for both courses', async () => {
  for (const mode of ['cs', 'nursing']) {
    const cards = await (await postCards(post({ ...cardsBody, mode }))).json()
    expect(CardsDraft.safeParse(cards.data).success).toBe(true)
  }
  expect(fetchMock).not.toHaveBeenCalled()
})

test('a cards request with too much in it answers 400', async () => {
  expect((await postCards(post({ ...cardsBody, title: 'x'.repeat(81) }))).status).toBe(400)
  expect((await postCards(post({ ...cardsBody, chunks: Array(101).fill(cardsBody.chunks[0]) }))).status).toBe(400)
})

describe('Explain simpler', () => {
  const body = { mode: 'nursing', language: 'bisaya', title: 'Skin', text: 'Reposition at least every 2 hours. See [[Skin care|this note]].' }
  const reply = (text: string) => Response.json({ choices: [{ message: { content: JSON.stringify({ text }) }, finish_reason: 'stop' }] })

  test('works in mock mode, and refuses other languages and long text', async () => {
    expect((await (await postSimplify(post(body))).json()).data.text).toContain('Bisaya')
    expect((await postSimplify(post({ ...body, language: 'french' }))).status).toBe(400)
    expect((await postSimplify(post({ ...body, text: 'x'.repeat(4_001) }))).status).toBe(400)
  })

  test('sends plain words, and asks again when a number was changed', async () => {
    vi.stubEnv('AI_MODE', 'live')
    vi.stubEnv('AI_BASE_URL', 'https://ai.test/v1')
    vi.stubEnv('AI_MODEL', 'gemma')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    fetchMock.mockResolvedValueOnce(reply('Every 4 hours.')).mockResolvedValueOnce(reply('Every 2 hours.'))
    expect((await (await postSimplify(post(body))).json()).data.text).toBe('Every 2 hours.')
    expect(String(fetchMock.mock.calls[0]![1]!.body)).toContain('See this note.')
    vi.restoreAllMocks()
  })
})
