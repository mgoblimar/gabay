import { useSyncExternalStore } from 'react'
import type { DraftSource } from './draftSource'
import { NEW_SUBJECT, type SubjectDraft } from './SubjectFields'

export interface PastedText {
  name: string
  text: string
  /** What was pasted, once the AI has tidied it. */
  original?: string
}

export interface FileProblem {
  id: string
  text: string
}

/** Everything on the Add notes form. It is kept here, outside React, so a visit
    to another page loses nothing, and files go on being read meanwhile. A
    refresh or closing the tab still empties it. */
export interface AddNotesDraft {
  sources: DraftSource[]
  /** How many files are being downloaded or read. */
  reading: number
  problems: FileProblem[]
  /** Set while the paste box is open. */
  pasted?: PastedText
  subject: SubjectDraft
  /** The AI the student allowed. Another choice in Settings needs a new tick. */
  allowedFor?: string
}

const EMPTY: AddNotesDraft = { sources: [], reading: 0, problems: [], subject: NEW_SUBJECT }

let form = EMPTY
const listeners = new Set<() => void>()

/** Always from the latest form, because files finish in the background. */
export function changeForm(change: (current: AddNotesDraft) => Partial<AddNotesDraft>): void {
  form = { ...form, ...change(form) }
  listeners.forEach((listener) => listener())
}

export const clearForm = () => changeForm(() => ({ ...EMPTY, pasted: undefined, allowedFor: undefined }))

export const changeSources = (change: (sources: DraftSource[]) => DraftSource[]) => changeForm(({ sources }) => ({ sources: change(sources) }))

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useAddNotesDraft = () => useSyncExternalStore(subscribe, () => form)
