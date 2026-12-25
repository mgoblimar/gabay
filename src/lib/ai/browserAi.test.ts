// @vitest-environment jsdom
import { afterEach, beforeEach, vi } from 'vitest'
import type { ChatRequest } from './askJson.js'
import { modelOf } from './browserModels.js'
import { changeAiSettings, readAiSettings, reloadAiSettings } from './settings.js'

/** A stand-in for wllama: it keeps "downloaded" addresses and answers at once. */
const fake = vi.hoisted(() => ({
  files: new Set<string>(),
  getModelOrDownload: vi.fn(),
  loadModel: vi.fn(),
  createChatCompletion: vi.fn(),
  exit: vi.fn(),
  setCompat: vi.fn(),
}))
vi.mock('@wllama/wllama', () => ({
  LoggerWithoutDebug: console,
  Wllama: class {
    modelManager = {
      getModels: async () => [...fake.files].map((url) => ({ url, remove: async () => void fake.files.delete(url) })),
      getModelOrDownload: fake.getModelOrDownload,
    }
    loadModel = fake.loadModel
    createChatCompletion = fake.createChatCompletion
    exit = fake.exit
    setCompat = fake.setCompat
  },
}))
vi.mock('@wllama/wllama/esm/wasm/wllama.wasm?url', () => ({ default: '/wllama.wasm' }))

const request = { messages: [{ role: 'user', content: 'Hello' }], max_tokens: 50 } as unknown as ChatRequest
const answer = (content: string, finish_reason = 'stop') => ({ choices: [{ message: { content }, finish_reason }] })
type Progress = { signal: AbortSignal; progressCallback: (progress: { loaded: number; total: number }) => void }

let ai: typeof import('./browserAi.js')
beforeEach(async () => {
  localStorage.clear()
  fake.files.clear()
  for (const mock of [fake.getModelOrDownload, fake.loadModel, fake.createChatCompletion, fake.exit]) mock.mockReset().mockResolvedValue(undefined)
  fake.getModelOrDownload.mockImplementation(async ({ url }: { url: string }) => void fake.files.add(url))
  fake.createChatCompletion.mockResolvedValue(answer('{"isReady":true}'))
  vi.resetModules()
  ai = await import('./browserAi.js')
  reloadAiSettings()
})
afterEach(() => {
  vi.restoreAllMocks()
})

/** browserAi was loaded fresh, so it has its own copy of the settings. */
const settings = async () => (await import('./settings.js')).readAiSettings()

test('a download shows progress, starts the model once to check it, and turns it on', async () => {
  const seen: string[] = []
  fake.getModelOrDownload.mockImplementation(async ({ url }: { url: string }, { progressCallback }: Progress) => {
    progressCallback({ loaded: 5, total: 10 })
    seen.push(JSON.stringify(ai.readBrowserAi()))
    fake.files.add(url)
  })
  await ai.downloadModel('qwen-0.8b')
  expect(seen).toEqual(['{"phase":"downloading","model":"qwen-0.8b","loaded":5,"total":10}'])
  expect(fake.loadModel).toHaveBeenCalledTimes(1)
  expect(await ai.downloadedModels()).toEqual(['qwen-0.8b'])
  expect(await settings()).toMatchObject({ isBrowserOn: true, browserModel: 'qwen-0.8b' })
  expect(ai.readBrowserAi()).toEqual({ phase: 'idle' })
})

test('a cancelled download turns nothing on', async () => {
  fake.getModelOrDownload.mockImplementation((_, { signal }: Progress) => new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(new Error('stopped')))
  }))
  const result = ai.downloadModel('qwen-2b')
  await vi.waitFor(() => expect(fake.getModelOrDownload).toHaveBeenCalled())
  ai.cancelDownload()
  await expect(result).rejects.toMatchObject({ name: 'AbortError' })
  expect((await settings()).isBrowserOn).toBe(false)
  expect(ai.readBrowserAi()).toEqual({ phase: 'idle' })
})

test('a lost connection says that the download can carry on', async () => {
  fake.getModelOrDownload.mockRejectedValue(new Error('network'))
  await expect(ai.downloadModel('qwen-2b')).rejects.toThrow('carries on where it stopped')
})

test('answers without thinking first, and loads the model only once', async () => {
  await ai.downloadModel('qwen-2b')
  expect(await ai.completeInBrowser(request)).toEqual({ text: '{"isReady":true}', wasCutOff: false })
  await ai.completeInBrowser(request)
  expect(fake.loadModel).toHaveBeenCalledTimes(1)
  expect(fake.createChatCompletion.mock.calls[0]![0]).toMatchObject({ max_tokens: 50, chat_template_kwargs: { enable_thinking: false } })
})

test('an unused model leaves memory after a while, also right after its download', async () => {
  vi.useFakeTimers()
  await ai.downloadModel('qwen-2b')
  fake.exit.mockClear()
  await vi.advanceTimersByTimeAsync(5 * 60 * 1000)
  expect(fake.exit).toHaveBeenCalledTimes(1)
  vi.useRealTimers()
})

test('starts the model again after a few answers, because each one leaves some memory behind', async () => {
  await ai.downloadModel('qwen-2b')
  fake.exit.mockClear()
  for (let answers = 0; answers < 8; answers++) await ai.completeInBrowser(request)
  expect(fake.loadModel).toHaveBeenCalledTimes(1)
  await ai.completeInBrowser(request)
  expect(fake.exit).toHaveBeenCalledTimes(1)
  expect(fake.loadModel).toHaveBeenCalledTimes(2)
  await ai.completeInBrowser(request)
  expect(fake.loadModel).toHaveBeenCalledTimes(2) // it counts from zero again
})

test('keeps no copies of earlier prompts', async () => {
  await ai.downloadModel('qwen-2b')
  expect(fake.loadModel.mock.calls[0]![1]).toMatchObject({ n_ctx_checkpoints: 0, cache_idle_slots: false })
})

test('requests wait in line, because the model does one thing at a time', async () => {
  await ai.downloadModel('qwen-2b')
  let finish = (_: unknown) => {}
  fake.createChatCompletion.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)))
  const first = ai.completeInBrowser(request)
  const second = ai.completeInBrowser(request)
  await vi.waitFor(() => expect(fake.createChatCompletion).toHaveBeenCalledTimes(1))
  finish(answer('1', 'length'))
  expect(await first).toEqual({ text: '1', wasCutOff: true })
  await second
  expect(fake.createChatCompletion).toHaveBeenCalledTimes(2)
})

test('never downloads a big file again without asking', async () => {
  await ai.downloadModel('qwen-2b')
  await ai.deleteModel('qwen-2b')
  fake.getModelOrDownload.mockClear()
  await expect(ai.completeInBrowser(request)).rejects.toThrow('Download it again in Settings')
  expect(fake.getModelOrDownload).not.toHaveBeenCalled()
  expect((await settings()).isBrowserOn).toBe(false)
})

test('after a crash the next request gets a fresh engine', async () => {
  await ai.downloadModel('qwen-2b')
  fake.createChatCompletion.mockRejectedValueOnce(new Error('out of memory'))
  await expect(ai.completeInBrowser(request)).rejects.toThrow('short on memory')
  await ai.completeInBrowser(request)
  expect(fake.loadModel).toHaveBeenCalledTimes(2)
})

test('a model that will not start says what to try', async () => {
  fake.loadModel.mockRejectedValue(new Error('load_error'))
  await expect(ai.downloadModel('qwen-2b')).rejects.toThrow('use the lighter model')
  expect((await settings()).isBrowserOn).toBe(false)
})

test('both models name one exact version of their file', () => {
  for (const id of ['qwen-2b', 'qwen-0.8b'] as const) expect(modelOf(id).url).toMatch(/\/resolve\/[0-9a-f]{40}\/.+\.gguf$/)
  changeAiSettings({ browserModel: 'qwen-0.8b' })
  expect(readAiSettings().browserModel).toBe('qwen-0.8b')
})
