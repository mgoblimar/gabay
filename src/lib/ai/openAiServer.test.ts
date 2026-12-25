// @vitest-environment node
import { afterEach, beforeEach, vi } from 'vitest'
import type { ChatRequest } from './askJson.js'
import { completeOnServer, listModels, serverAddress, type OpenAiServer } from './openAiServer.js'

const fetchMock = vi.fn<typeof fetch>()
const local: OpenAiServer = { kind: 'local', url: 'http://localhost:11434/v1', model: 'llama3.2' }
const own: OpenAiServer = { kind: 'own', url: 'https://ai.test/v1/', model: 'gemma', key: ' secret ' }
const request: ChatRequest = {
  max_tokens: 50,
  temperature: 0.2,
  stop: [],
  messages: [{ role: 'user', content: 'Hello' }],
  response_format: { type: 'json_schema', json_schema: { name: 'hello', schema: {} } },
}
const reply = (content: string | null, finish_reason = 'stop') => Response.json({ choices: [{ message: { content }, finish_reason }] })

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => {
  vi.unstubAllGlobals()
})

test('asks a local AI without a key, and tells Chrome it is on this computer', async () => {
  fetchMock.mockResolvedValueOnce(reply('{}'))
  expect(await completeOnServer(local, request)).toEqual({ text: '{}', wasCutOff: false })
  const [url, init] = fetchMock.mock.calls[0]!
  expect(url).toBe('http://localhost:11434/v1/chat/completions')
  expect(new Headers(init!.headers).has('Authorization')).toBe(false)
  expect(init).toMatchObject({ targetAddressSpace: 'loopback' })
  expect(JSON.parse(String(init!.body))).toMatchObject({ model: 'llama3.2', max_tokens: 50 })
})

test('sends the key only to the server of the student', async () => {
  fetchMock.mockResolvedValueOnce(reply('{"a":', 'length'))
  expect(await completeOnServer(own, request)).toEqual({ text: '{"a":', wasCutOff: true })
  const [url, init] = fetchMock.mock.calls[0]!
  expect(url).toBe('https://ai.test/v1/chat/completions')
  expect(new Headers(init!.headers).get('Authorization')).toBe('Bearer secret')
  expect(init).not.toHaveProperty('targetAddressSpace')
})

test.each([
  ['local, not running', local, () => Promise.reject(new TypeError('Failed to fetch')), 'Ollama or LM Studio is running'],
  ['own, not reachable', own, () => Promise.reject(new TypeError('Failed to fetch')), 'could not reach your server'],
  ['a refused site', local, async () => new Response('', { status: 403 }), 'refused this site'],
  ['a wrong key', own, async () => new Response('', { status: 401 }), 'did not accept the key'],
  ['a missing model', local, async () => new Response('', { status: 404 }), 'no model called "llama3.2"'],
  ['too much text', own, async () => new Response('maximum context length', { status: 400 }), 'too much text'],
  ['a server waking up', own, async () => new Response('', { status: 503 }), 'still starting'],
  ['a web page instead of an answer', own, async () => new Response('<h1>Hi</h1>'), 'does not understand'],
] as const)('explains %s', async (_, server, respond, message) => {
  fetchMock.mockImplementation(respond)
  await expect(completeOnServer(server, request)).rejects.toThrow(message)
})

test('never repeats the key in an error', async () => {
  fetchMock.mockResolvedValueOnce(new Response('bad key: secret', { status: 401 }))
  await expect(completeOnServer(own, request)).rejects.not.toThrow('secret')
})

test('a cancelled request fails with an AbortError', async () => {
  fetchMock.mockImplementation((_, init) => new Promise((_resolve, reject) => {
    init!.signal!.addEventListener('abort', () => reject(init!.signal!.reason))
  }))
  const controller = new AbortController()
  const result = completeOnServer(local, request, controller.signal)
  controller.abort()
  await expect(result).rejects.toMatchObject({ name: 'AbortError' })
})

test('a missing model is caught before anything is sent', async () => {
  await expect(completeOnServer({ ...local, model: ' ' }, request)).rejects.toThrow('Choose a model')
  expect(fetchMock).not.toHaveBeenCalled()
})

test('lists the models', async () => {
  fetchMock.mockResolvedValueOnce(Response.json({ data: [{ id: 'llama3.2' }, { id: 'qwen' }] }))
  expect(await listModels(local)).toEqual(['llama3.2', 'qwen'])
  expect(fetchMock.mock.calls[0]![0]).toBe('http://localhost:11434/v1/models')
})

test('an address may be pasted in several ways, but only the safe kinds work', () => {
  expect(serverAddress(' https://ai.test/v1/ ')).toBe('https://ai.test/v1')
  expect(serverAddress('https://ai.test/v1/chat/completions')).toBe('https://ai.test/v1')
  expect(serverAddress('http://127.0.0.1:1234/v1')).toBe('http://127.0.0.1:1234/v1')
  expect(() => serverAddress('http://ai.test/v1')).toThrow('https://')
  expect(() => serverAddress('javascript:alert(1)')).toThrow('https://')
  expect(() => serverAddress('')).toThrow('full address')
})
