import { useSyncExternalStore } from 'react'

/** Which notes are getting cards right now. Kept outside React because the work
    carries on while the student visits other pages. */
export interface CardMaking {
  isMaking: boolean
  error?: string
}

const IDLE: CardMaking = { isMaking: false }
const states = new Map<string, CardMaking>()
const listeners = new Set<() => void>()

export const getCardMaking = (noteId: string): CardMaking => states.get(noteId) ?? IDLE

export function setCardMaking(noteId: string, state: CardMaking): void {
  states.set(noteId, state)
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useCardMaking = (noteId: string) => useSyncExternalStore(subscribe, () => getCardMaking(noteId))
