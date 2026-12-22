// @vitest-environment node
import { afterEach, beforeEach, vi } from 'vitest'
import { Outline } from '../src/lib/schemas.js'
import { askModel } from './ai.js'

const topic = { title: 'Stacks', summary: 'Last in, first out.', priority: 3, chunks: [1] }
const fetchMock = vi.fn<typeof fetch>()

function answer(content: string, finish_reason = 'stop') {
  return Response.json({ choices: [{ message: { content }, finish_reason }] })
}

const ask = () => askModel({ name: 'outline', schema: Outline, system: 'List topics.', user: 'pages' })

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('AI_BASE_URL', 'https://ai.test/v1')
  vi.stubEnv('AI_MODEL', 'gemma')
  vi.stubEnv('AI_API_KEY', 'test-key')
  vi.stubEnv('AI_MODAL_KEY', '')
  vi.stubEnv('AI_MODAL_SECRET', '')
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

test('returns checked output', async () => {
  fetchMock.mockResolvedValueOnce(answer(JSON.stringify({ topics: [topic] })))
  expect(await ask()).toEqual({ topics: [topic] })
  expect(fetchMock.mock.calls[0]![0]).toBe('https://ai.test/v1/chat/completions')
})

test('sends Modal login headers when they are set', async () => {
  vi.stubEnv('AI_API_KEY', '')
  vi.stubEnv('AI_MODAL_KEY', 'wk-1')
  vi.stubEnv('AI_MODAL_SECRET', 'ws-1')
  fetchMock.mockResolvedValueOnce(answer(JSON.stringify({ topics: [topic] })))
  await ask()
  const headers = new Headers(fetchMock.mock.calls[0]![1]!.headers)
  expect(headers.get('Modal-Key')).toBe('wk-1')
  expect(headers.get('Modal-Secret')).toBe('ws-1')
  expect(headers.has('Authorization')).toBe(false)
})

test('tries once more when the output has the wrong shape', async () => {
  fetchMock
    .mockResolvedValueOnce(answer('{"topics": "Stacks"}'))
    .mockResolvedValueOnce(answer(JSON.stringify({ topics: [topic] })))
  expect(await ask()).toEqual({ topics: [topic] })
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

test('gives up after two bad answers', async () => {
  fetchMock.mockImplementation(async () => answer('not json'))
  await expect(ask()).rejects.toMatchObject({ status: 502 })
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

test('an answer that runs away gets one more try, then a clear error', async () => {
  fetchMock.mockImplementation(async () => answer('{"topics": [', 'length'))
  await expect(ask()).rejects.toThrow('too long')
  expect(fetchMock).toHaveBeenCalledTimes(2)

  fetchMock.mockReset().mockResolvedValueOnce(answer('{"topics": [', 'length')).mockResolvedValueOnce(answer(JSON.stringify({ topics: [topic] })))
  expect(await ask()).toEqual({ topics: [topic] })
})

test('says when the AI server is still starting', async () => {
  fetchMock.mockResolvedValueOnce(new Response('no container', { status: 503 }))
  await expect(ask()).rejects.toMatchObject({ status: 503, code: 'starting' })
})

test('reports a timeout in plain words', async () => {
  fetchMock.mockRejectedValue(new DOMException('timed out', 'TimeoutError'))
  await expect(ask()).rejects.toMatchObject({ status: 504 })
})

test('never puts the key or the provider message in an error', async () => {
  fetchMock.mockResolvedValueOnce(new Response('bad key test-key', { status: 401 }))
  const error = await ask().catch((e: Error) => e)
  expect(error).toMatchObject({ status: 502 })
  expect((error as Error).message).not.toMatch(/test-key|bad key/)
  expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain('test-key')
})

test('says when the text does not fit the AI, instead of asking to try again', async () => {
  fetchMock.mockResolvedValueOnce(
    Response.json({ message: "This model's maximum context length is 80000 tokens." }, { status: 400 }),
  )
  await expect(ask()).rejects.toMatchObject({ status: 413, message: expect.stringContaining('too much text') })
})

test('any other refusal stays a service problem', async () => {
  fetchMock.mockResolvedValueOnce(Response.json({ message: 'bad schema' }, { status: 400 }))
  await expect(ask()).rejects.toMatchObject({ status: 502 })
})

test('stops an answer stuck on blank space, then tries again with more variety', async () => {
  fetchMock
    .mockResolvedValueOnce(answer('{"topics": ["He said \\"yes.\\"] }'))
    .mockResolvedValueOnce(answer(JSON.stringify({ topics: [topic] })))
  expect(await ask()).toEqual({ topics: [topic] })
  const [first, second] = fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init!.body)))
  expect(first.stop).toEqual([' '.repeat(60)])
  expect(second.temperature).toBeGreaterThan(first.temperature)
})

test('asks for math in plain text, because LaTeX can loop forever', async () => {
  fetchMock.mockResolvedValueOnce(answer(JSON.stringify({ topics: [topic] })))
  await ask()
  expect(JSON.parse(String(fetchMock.mock.calls[0]![1]!.body)).messages[0].content).toContain('never LaTeX')
})
