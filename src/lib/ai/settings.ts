import { useSyncExternalStore } from 'react'
import { z } from 'zod'

/** Which AI this student uses. Kept in this browser only: the key for their own
    server is never sent to Gabay's server. */

const Server = z.object({ url: z.string(), model: z.string() })

const AiSettings = z.object({
  /** On once a browser model has been downloaded. Small jobs then use it. */
  isBrowserOn: z.boolean(),
  browserModel: z.enum(['qwen-2b', 'qwen-0.8b']),
  /** Who does the big jobs, and the small ones when the browser model is off. */
  bigger: z.enum(['hosted', 'local', 'own', 'none']),
  local: Server,
  own: Server.extend({ key: z.string() }),
})
export type AiSettings = z.infer<typeof AiSettings>
export type Bigger = AiSettings['bigger']

export const DEFAULT_AI: AiSettings = {
  isBrowserOn: false,
  browserModel: 'qwen-2b',
  bigger: 'hosted',
  local: { url: 'http://localhost:11434/v1', model: '' },
  own: { url: '', model: '', key: '' },
}

const STORAGE_KEY = 'gabay-ai'
const listeners = new Set<() => void>()
let current: AiSettings | undefined

function load(): AiSettings {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    return AiSettings.safeParse(saved).data ?? DEFAULT_AI
  } catch (cause) {
    console.error('The AI settings could not be read', cause)
    return DEFAULT_AI
  }
}

export const readAiSettings = (): AiSettings => (current ??= load())

/** If storage is blocked, the choice still works until the page is closed. */
export function changeAiSettings(change: Partial<AiSettings>): void {
  current = { ...readAiSettings(), ...change }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current))
  } catch (cause) {
    console.error('The AI settings could not be saved', cause)
  }
  listeners.forEach((listener) => listener())
}

/** Reads storage again, for when another tab changed it. */
export function reloadAiSettings(): void {
  current = undefined
  listeners.forEach((listener) => listener())
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY || event.key === null) reloadAiSettings()
  })
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useAiSettings = () => useSyncExternalStore(subscribe, readAiSettings)

const DESTINATIONS: Record<Bigger, string> = {
  hosted: "Gabay's AI server",
  local: 'the AI on your own computer',
  own: 'your own AI server',
  none: '',
}

/** Where the text of a big job goes, in words. Empty when no bigger AI is chosen. */
export const useBigDestination = () => DESTINATIONS[useAiSettings().bigger]

/** Where the text of a small job goes: nowhere, with the browser model. */
export function useSmallDestination(): string {
  const { isBrowserOn, bigger } = useAiSettings()
  return isBrowserOn ? 'the small AI on this device' : DESTINATIONS[bigger]
}
