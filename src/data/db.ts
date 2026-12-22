import Dexie, { type EntityTable } from 'dexie'
import { useLiveQuery } from 'dexie-react-hooks'
import { makeTitlesUnique } from '../lib/titles.js'
import type { Note, PendingTopic, Source, Subject } from '../lib/types.js'
import { sampleVaults } from './samples/index.js'

/** Everything a student makes is stored in their own browser.
    All reads and writes go through this file. */

interface Setting {
  key: string
  value: boolean
}

const SAMPLES_ADDED = 'samplesAdded'

export const db = new Dexie('gabay') as Dexie & {
  subjects: EntityTable<Subject, 'id'>
  sources: EntityTable<Source, 'id'>
  notes: EntityTable<Note, 'id'>
  pending: EntityTable<PendingTopic, 'id'>
  settings: EntityTable<Setting, 'key'>
}

db.version(1).stores({
  subjects: 'id',
  sources: 'id, subjectId',
  notes: 'id, subjectId',
  pending: 'id, subjectId',
  settings: 'key',
})

/** Adds the samples on the first visit only, so a deleted sample stays deleted. */
export function addSamplesOnce(): Promise<void> {
  return db.transaction('rw', db.subjects, db.sources, db.notes, db.settings, async () => {
    if (await db.settings.get(SAMPLES_ADDED)) return
    await db.subjects.bulkPut(sampleVaults.map((vault) => vault.subject))
    await db.sources.bulkPut(sampleVaults.flatMap((vault) => vault.sources))
    await db.notes.bulkPut(sampleVaults.flatMap((vault) => vault.notes))
    await db.settings.put({ key: SAMPLES_ADDED, value: true })
  })
}

interface NewBuild {
  subject: Subject
  sources: Source[]
  pending: PendingTopic[]
}

/** Asks the browser not to clear Gabay's notes when it needs space. It may say
    no, and the notes are saved either way. */
export async function keepStorage(): Promise<void> {
  try {
    await navigator.storage?.persist?.()
  } catch (cause) {
    console.error('The browser would not promise to keep the notes', cause)
  }
}

/** Every title in a subject, written or still waiting. */
export async function titlesIn(subjectId: string): Promise<string[]> {
  const [notes, pending] = await Promise.all([
    db.notes.where({ subjectId }).toArray(),
    db.pending.where({ subjectId }).toArray(),
  ])
  return [...notes.map((note) => note.title), ...pending.map((item) => item.topic.title)]
}

/** Titles are made unique here, in the same step that saves them, because
    another build of this subject may have finished its outline meanwhile. */
export function saveNewBuild({ subject, sources, pending }: NewBuild): Promise<void> {
  return db.transaction('rw', db.subjects, db.sources, db.notes, db.pending, async () => {
    const titles = makeTitlesUnique(pending.map((item) => item.topic.title), await titlesIn(subject.id))
    await db.subjects.put(subject)
    await db.sources.bulkPut(sources)
    await db.pending.bulkPut(pending.map((item, i) => ({ ...item, topic: { ...item.topic, title: titles[i]! } })))
  })
}

/** Swaps a pending topic for its note in one step, so a topic is never both or neither. */
export function finishTopic(pendingId: string, note: Note): Promise<void> {
  return db.transaction('rw', db.pending, db.notes, async () => {
    if (!(await db.pending.get(pendingId))) return // its subject was deleted meanwhile
    await db.notes.put(note)
    await db.pending.delete(pendingId)
  })
}

export async function failTopic(pendingId: string, error: string): Promise<void> {
  await db.pending.update(pendingId, { status: 'failed', error })
}

export async function retryFailedTopics(subjectId: string): Promise<void> {
  await db.pending
    .where({ subjectId })
    .and((topic) => topic.status === 'failed')
    .modify({ status: 'waiting', error: undefined })
}

export function deleteSubject(subjectId: string): Promise<void> {
  return db.transaction('rw', db.subjects, db.sources, db.notes, db.pending, async () => {
    await db.subjects.delete(subjectId)
    await Promise.all([db.sources, db.notes, db.pending].map((table) => table.where({ subjectId }).delete()))
  })
}

/* Live reads: a screen using these updates by itself when the data changes.
   `undefined` means still loading. */

export const useSubjects = () => useLiveQuery(() => db.subjects.toArray())

export const useNotes = (subjectId: string) => useLiveQuery(() => db.notes.where({ subjectId }).toArray(), [subjectId])

export const useSources = (subjectId: string) => useLiveQuery(() => db.sources.where({ subjectId }).toArray(), [subjectId])

export const usePending = (subjectId: string) => useLiveQuery(() => db.pending.where({ subjectId }).toArray(), [subjectId])

/** `null` means there is no such note. */
export const useNote = (noteId: string) => useLiveQuery(async () => (await db.notes.get(noteId)) ?? null, [noteId])
