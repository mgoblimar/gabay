import { useSyncExternalStore } from 'react'

/** Which subjects are being built right now. Kept outside React because a
    build carries on while the student visits other pages. */
export interface BuildState {
  isRunning: boolean
  error?: string
}

const IDLE: BuildState = { isRunning: false }
const states = new Map<string, BuildState>()
const listeners = new Set<() => void>()

export const getBuildState = (subjectId: string): BuildState => states.get(subjectId) ?? IDLE

export function setBuildState(subjectId: string, state: BuildState): void {
  states.set(subjectId, state)
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useBuildState = (subjectId: string) => useSyncExternalStore(subscribe, () => getBuildState(subjectId))
