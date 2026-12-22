import { useSyncExternalStore } from 'react'

/** How many requests are waiting for the AI server to wake up. Kept outside
    React because a build carries on while the student visits other pages. */
let waiting = 0
const listeners = new Set<() => void>()

function change(by: number): void {
  waiting += by
  listeners.forEach((listener) => listener())
}

export const isAiStarting = () => waiting > 0

/** Marks the AI as starting until `pause` is over. */
export async function whileStarting(pause: Promise<void>): Promise<void> {
  change(1)
  try {
    await pause
  } finally {
    change(-1)
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useAiStarting = () => useSyncExternalStore(subscribe, isAiStarting)
