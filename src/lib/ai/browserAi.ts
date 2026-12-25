import type { LoggerWithoutDebug as Logger, Wllama } from '@wllama/wllama'
import wasmUrl from '@wllama/wllama/esm/wasm/wllama.wasm?url'
import { useSyncExternalStore } from 'react'
import type { ChatAnswer, ChatRequest } from './askJson.js'
import { BROWSER_MODELS, modelOf, type BrowserModelId } from './browserModels.js'
import { changeAiSettings, readAiSettings } from './settings.js'

/** Runs a small model inside the browser with wllama, which does the work in its
    own Web Worker so the page stays quick. The model file is kept by the browser
    (OPFS), so it is downloaded once. */

/** Room for the prompt and the answer. More would need more memory. */
const CONTEXT_TOKENS = 4096
/** Every answer leaves 20 to 40 MB behind that only a restart gives back. Without
    one, a long review filled the tab's memory until Chrome closed the page. */
const ANSWERS_BEFORE_RESTART = 8
/** A loaded model holds 1 to 2 GB of memory. Loading it again takes seconds. */
const IDLE_MS = 5 * 60 * 1000

export type BrowserAiState =
  | { phase: 'idle' }
  | { phase: 'downloading'; model: BrowserModelId; loaded: number; total: number }
  | { phase: 'loading'; model: BrowserModelId }

let state: BrowserAiState = { phase: 'idle' }
const listeners = new Set<() => void>()

function setState(next: BrowserAiState): void {
  state = next
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const readBrowserAi = () => state
export const useBrowserAi = () => useSyncExternalStore(subscribe, readBrowserAi)

let engine: Wllama | undefined
let loadedModel: BrowserModelId | undefined
let answersSinceStart = 0
let idleTimer: ReturnType<typeof setTimeout> | undefined
let download: AbortController | undefined

/** wllama is only fetched when it is needed: most visitors never do. */
async function getEngine(): Promise<Wllama> {
  if (engine) return engine
  const wllama = await import('@wllama/wllama')
  const logger: typeof Logger = wllama.LoggerWithoutDebug
  const created = new wllama.Wllama({ default: wasmUrl }, { logger, suppressNativeLog: true, allowOffline: true })
  created.setCompat(null) // it would load code from another site
  return (engine ??= created)
}

async function unload(): Promise<void> {
  clearTimeout(idleTimer)
  const old = engine
  engine = undefined
  loadedModel = undefined
  answersSinceStart = 0
  await old?.exit()
}

function unloadLater(): void {
  clearTimeout(idleTimer)
  idleTimer = setTimeout(() => void inTurn(unload), IDLE_MS)
}

async function findFile(id: BrowserModelId, includeInvalid = false) {
  const { modelManager } = await getEngine()
  return (await modelManager.getModels({ includeInvalid })).find(({ url }) => url === modelOf(id).url)
}

/** Which models are completely downloaded. The browser may have cleared one. */
export async function downloadedModels(): Promise<BrowserModelId[]> {
  const { modelManager } = await getEngine()
  const urls = (await modelManager.getModels()).map(({ url }) => url)
  return BROWSER_MODELS.filter(({ url }) => urls.includes(url)).map(({ id }) => id)
}

/** Downloads a model, checks that it runs here, and turns it on. A cancelled
    download carries on from the same place next time. */
export async function downloadModel(id: BrowserModelId): Promise<void> {
  if (download) return
  const controller = (download = new AbortController())
  const { url, bytes } = modelOf(id)
  setState({ phase: 'downloading', model: id, loaded: 0, total: bytes })
  try {
    const { modelManager } = await getEngine()
    try {
      await modelManager.getModelOrDownload(
        { url },
        {
          signal: controller.signal,
          progressCallback: ({ loaded, total }) => {
            if (!controller.signal.aborted) setState({ phase: 'downloading', model: id, loaded, total })
          },
        },
      )
    } catch (cause) {
      controller.signal.throwIfAborted()
      throw new Error(await whyNoDownload(bytes), { cause })
    }
    controller.signal.throwIfAborted()
    await inTurn(() => load(id))
    unloadLater()
    changeAiSettings({ isBrowserOn: true, browserModel: id })
  } finally {
    download = undefined
    setState({ phase: 'idle' })
  }
}

export const cancelDownload = () => download?.abort()

async function whyNoDownload(bytes: number): Promise<string> {
  const space = await navigator.storage?.estimate?.().catch(() => undefined)
  const free = (space?.quota ?? Infinity) - (space?.usage ?? 0)
  return free < bytes
    ? 'There is not enough space for this model. Free up some space on this device and try again.'
    : 'The model could not be downloaded. Check your connection and try again. It carries on where it stopped.'
}

export async function deleteModel(id: BrowserModelId): Promise<void> {
  await inTurn(async () => {
    const file = await findFile(id, true)
    if (loadedModel === id) await unload()
    await file?.remove()
  })
  if (readAiSettings().browserModel === id) changeAiSettings({ isBrowserOn: false })
}

async function load(id: BrowserModelId): Promise<Wllama> {
  if (loadedModel === id && engine && answersSinceStart < ANSWERS_BEFORE_RESTART) return engine
  await unload()
  const file = await findFile(id)
  if (!file) {
    changeAiSettings({ isBrowserOn: false })
    throw new Error("The browser model is not on this device any more. Download it again in Settings.")
  }
  const wllama = await getEngine()
  setState({ phase: 'loading', model: id })
  try {
    await wllama.loadModel(file, {
      n_ctx: CONTEXT_TOKENS,
      n_gpu_layers: 0,
      n_parallel: 1,
      // No copies of earlier prompts: Gabay never goes back to one.
      n_ctx_checkpoints: 0,
      cache_idle_slots: false,
    })
    loadedModel = id
    return wllama
  } catch (cause) {
    await unload().catch(() => {})
    throw new Error('This browser could not start the model. Close other tabs, use the lighter model, or try Chrome or Edge on a laptop.', { cause })
  } finally {
    setState({ phase: 'idle' })
  }
}

/** The model does one thing at a time, so everything waits in line. */
let line: Promise<unknown> = Promise.resolve()

function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const result = line.then(work)
  line = result.catch(() => {})
  return result
}

export function completeInBrowser(request: ChatRequest, signal?: AbortSignal): Promise<ChatAnswer> {
  return inTurn(async () => {
    signal?.throwIfAborted()
    const wllama = await load(readAiSettings().browserModel)
    signal?.throwIfAborted()
    clearTimeout(idleTimer)
    answersSinceStart++
    try {
      // Without thinking first: that takes minutes on a laptop.
      const answer = await wllama.createChatCompletion({ ...request, abortSignal: signal, chat_template_kwargs: { enable_thinking: false } })
      const choice = answer.choices[0]
      return { text: choice?.message.content ?? '', wasCutOff: choice?.finish_reason === 'length' }
    } catch (cause) {
      signal?.throwIfAborted()
      await unload().catch(() => {}) // after a crash inside the engine, only a fresh one works
      throw new Error('The browser model stopped. The text may be too long for it, or this device is short on memory. Please try again.', { cause })
    } finally {
      unloadLater()
    }
  })
}
