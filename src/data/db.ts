import Dexie, { type EntityTable, type Table } from 'dexie'
import { useLiveQuery } from 'dexie-react-hooks'
import { localDay, newCard, rate, startOf } from '../lib/schedule.js'
import { makeTitlesUnique } from '../lib/titles.js'
import type { Card, Day, MissReason, Note, PendingTopic, Rating, Review, Rewrite, Source, Subject } from '../lib/types.js'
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
  cards: EntityTable<Card, 'id'>
  reviews: EntityTable<Review, 'id'>
  rewrites: Table<Rewrite, [string, string]>
}

db.version(1).stores({
  subjects: 'id',
  sources: 'id, subjectId',
  notes: 'id, subjectId',
  pending: 'id, subjectId',
  settings: 'key',
})

/** Samples opened before Gabay had cards get theirs here. A deleted sample stays deleted. */
db.version(2)
  .stores({ cards: 'id, subjectId, noteId', reviews: 'id, subjectId, reviewedAt' })
  .upgrade(async (tx) => {
    const kept = await tx.table('subjects').toCollection().primaryKeys()
    await tx.table('cards').bulkPut(sampleCards().filter((card) => kept.includes(card.subjectId)))
  })

db.version(3).stores({ rewrites: '[paragraphId+language], subjectId, noteId' })

function sampleCards(): Card[] {
  const today = localDay(new Date())
  return sampleVaults.flatMap((vault) => vault.cards).map((card) => newCard(card, today))
}

/** Adds the samples on the first visit only, so a deleted sample stays deleted. */
export function addSamplesOnce(): Promise<void> {
  return db.transaction('rw', db.subjects, db.sources, db.notes, db.cards, db.settings, async () => {
    if (await db.settings.get(SAMPLES_ADDED)) return
    await db.subjects.bulkPut(sampleVaults.map((vault) => vault.subject))
    await db.sources.bulkPut(sampleVaults.flatMap((vault) => vault.sources))
    await db.notes.bulkPut(sampleVaults.flatMap((vault) => vault.notes))
    await db.cards.bulkPut(sampleCards())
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
  const contents = [db.sources, db.notes, db.pending, db.cards, db.reviews, db.rewrites]
  return db.transaction('rw', [db.subjects, ...contents], async () => {
    await db.subjects.delete(subjectId)
    await Promise.all(contents.map((table) => table.where({ subjectId }).delete()))
  })
}

/** Does nothing if the note is gone or already has cards, so progress is never reset. */
export function saveCards(noteId: string, cards: Card[]): Promise<void> {
  return db.transaction('rw', db.notes, db.cards, async () => {
    if (!(await db.notes.get(noteId)) || (await db.cards.where({ noteId }).count()) > 0) return
    await db.cards.bulkPut(cards)
  })
}

/** Saves one rating and returns the review's id. A second tap on the same card
    finds it already rated, and is ignored. */
export function reviewCard(card: Card, rating: Rating, now: Date): Promise<string | undefined> {
  return db.transaction('rw', db.cards, db.reviews, async () => {
    const saved = await db.cards.get(card.id)
    if (!saved || saved.reviewedAt !== card.reviewedAt) return undefined
    const id = crypto.randomUUID()
    const { id: cardId, noteId, subjectId } = saved
    await db.cards.put(rate(saved, rating, now))
    await db.reviews.put({ id, cardId, noteId, subjectId, rating, reviewedAt: now.getTime() })
    return id
  })
}

export async function explainMiss(reviewId: string, reason: MissReason): Promise<void> {
  await db.reviews.update(reviewId, { reason })
}

export function saveRewrite(rewrite: Rewrite): Promise<void> {
  return db.transaction('rw', db.notes, db.rewrites, async () => {
    if (await db.notes.get(rewrite.noteId)) await db.rewrites.put(rewrite)
  })
}

/* Live reads: a screen using these updates by itself when the data changes.
   `undefined` means still loading. */

export const useSubjects = () => useLiveQuery(() => db.subjects.toArray())

export const useNotes = (subjectId: string) => useLiveQuery(() => db.notes.where({ subjectId }).toArray(), [subjectId])

export const useSources = (subjectId: string) => useLiveQuery(() => db.sources.where({ subjectId }).toArray(), [subjectId])

export const usePending = (subjectId: string) => useLiveQuery(() => db.pending.where({ subjectId }).toArray(), [subjectId])

export const useAllNotes = () => useLiveQuery(() => db.notes.toArray())

export const useCards = () => useLiveQuery(() => db.cards.toArray())

export const useCardsOf = (noteId: string) => useLiveQuery(() => db.cards.where({ noteId }).toArray(), [noteId])

/** Every review from the start of `day` on. */
export const useReviewsSince = (day: Day) => useLiveQuery(() => db.reviews.where('reviewedAt').aboveOrEqual(startOf(day)).toArray(), [day])

export const useRewritesOf = (noteId: string) => useLiveQuery(() => db.rewrites.where({ noteId }).toArray(), [noteId])

export const useReviews = () => useLiveQuery(() => db.reviews.toArray())

export const useAllSources = () => useLiveQuery(() => db.sources.toArray())

/** `null` means there is no such note. */
export const useNote = (noteId: string) => useLiveQuery(async () => (await db.notes.get(noteId)) ?? null, [noteId])
