import { useSyncExternalStore } from 'react'
import { startBuild, type BuildInput } from './buildVault'

/** The first step of a build: finding the topics. Nothing is saved until it is
    done, so its progress is kept here, outside React. That way it carries on,
    and can still say what went wrong, after the student leaves the form. */
export interface TopicSearch {
  id: string
  input: BuildInput
  status: 'finding' | 'found' | 'failed'
  error?: string
  /** True while the form that started it is open. The form shows its progress. */
  isOnForm: boolean
}

let searches: TopicSearch[] = []
const listeners = new Set<() => void>()

function change(next: TopicSearch[]): void {
  searches = next
  listeners.forEach((listener) => listener())
}

const update = (id: string, changes: Partial<TopicSearch>) =>
  change(searches.map((search) => (search.id === id ? { ...search, ...changes } : search)))

export const closeSearch = (id: string) => change(searches.filter((search) => search.id !== id))

export const closeAllSearches = () => change([])

/** Starts finding topics and returns the search's id. */
export function startSearch(input: BuildInput): string {
  const id = crypto.randomUUID()
  change([...searches, { id, input, status: 'finding', isOnForm: true }])
  void run(id, input)
  return id
}

export function retrySearch({ id, input }: TopicSearch): void {
  update(id, { status: 'finding', error: undefined })
  void run(id, input)
}

/** The form closed: a running search moves to the notices, any other is done with.
    Says whether the files are on their way, so the form no longer needs them. */
export function leaveForm(id: string): boolean {
  const search = searches.find((candidate) => candidate.id === id)
  if (search?.status === 'finding') update(id, { isOnForm: false })
  else closeSearch(id)
  return search !== undefined && search.status !== 'failed'
}

async function run(id: string, input: BuildInput): Promise<void> {
  let isSaved = false
  try {
    await startBuild({
      ...input,
      onSaved: () => {
        isSaved = true
        update(id, { status: 'found' })
      },
    })
  } catch (cause) {
    if (isSaved) return // the build page shows problems from here on
    update(id, { status: 'failed', error: cause instanceof Error ? cause.message : 'Something went wrong. Please try again.' })
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useTopicSearches = () => useSyncExternalStore(subscribe, () => searches)
