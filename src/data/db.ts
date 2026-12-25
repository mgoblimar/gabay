import Dexie, { type EntityTable, type Table } from 'dexie'
import { useLiveQuery } from 'dexie-react-hooks'
import type { LastBackup } from '../lib/backup.js'
import type { CardEdit } from '../lib/cardDraft.js'
import { cleanLinks } from '../lib/links.js'
import { isSampleSubject, localDay, newCard, rate, startOf } from '../lib/schedule.js'
import { makeTitlesUnique } from '../lib/titles.js'
import type { Card, Day, MissReason, Note, PendingTopic, Rating, Review, Rewrite, Source, Subject } from '../lib/types.js'
import { sampleVaults } from './samples/index.js'

/** Everything a student makes is stored in their own browser.
    All reads and writes go through this file, and backup.ts for whole copies. */

interface Setting {
  key: string
  value: boolean | LastBackup
}

const SAMPLES_ADDED = 'samplesAdded'
export const LAST_BACKUP = 'lastBackup'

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

/** From the first own notes on, the backup reminder counts the days. Runs inside
    a transaction with `subjects` and `settings`. */
export async function startBackupClock(now: Date): Promise<void> {
  if (await db.settings.get(LAST_BACKUP)) return
  const ids = await db.subjects.toCollection().primaryKeys()
  if (ids.every(isSampleSubject)) return
  await db.settings.put({ key: LAST_BACKUP, value: { at: now.getTime() } })
}

/** Adds the samples on the first visit only, so a deleted sample stays deleted. */
export function addSamplesOnce(): Promise<void> {
  return db.transaction('rw', db.subjects, db.sources, db.notes, db.cards, db.settings, async () => {
    await startBackupClock(new Date()) // for notes from before there were backups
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
  return db.transaction('rw', db.subjects, db.sources, db.notes, db.pending, db.settings, async () => {
    const titles = makeTitlesUnique(pending.map((item) => item.topic.title), await titlesIn(subject.id))
    const examDay = subject.examDay ?? (await db.subjects.get(subject.id))?.examDay // set on the home page meanwhile
    await db.subjects.put({ ...subject, ...(examDay && { examDay }) })
    await db.sources.bulkPut(sources)
    await db.pending.bulkPut(pending.map((item, i) => ({ ...item, topic: { ...item.topic, title: titles[i]! } })))
    await startBackupClock(new Date())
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

/** Cards keep their own dates, so an exam date can be moved or removed freely. */
export function setExamDay(subjectId: string, examDay: Day | undefined): Promise<void> {
  return db.transaction('rw', db.subjects, async () => {
    const { examDay: _old, ...subject } = await found(db.subjects.get(subjectId))
    await db.subjects.put({ ...subject, ...(examDay && { examDay }) })
  })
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

/** Takes back one answer, for when the card was wrong and not the student. */
export async function forgetReview(reviewId: string): Promise<void> {
  await db.reviews.delete(reviewId)
}

/** `madeFrom` is the paragraph's text when the AI was asked. If the student has
    changed it since, the answer explains the old text and is dropped. */
export function saveRewrite(rewrite: Rewrite, madeFrom: string): Promise<void> {
  return db.transaction('rw', db.notes, db.rewrites, async () => {
    const note = await db.notes.get(rewrite.noteId)
    const isCurrent = note?.paragraphs.some(({ id, text }) => id === rewrite.paragraphId && text === madeFrom)
    if (isCurrent) await db.rewrites.put(rewrite)
  })
}

/* Corrections. They fail when the note or card is gone, so the screen can say so. */

export function editNote(noteId: string, changes: Partial<Pick<Note, 'summary' | 'keyTerms'>>): Promise<void> {
  return db.transaction('rw', db.notes, async () => {
    await db.notes.put({ ...(await found(db.notes.get(noteId))), ...changes })
  })
}

/** Links are checked like the AI's are. The paragraph's simpler versions
    explain its old text, so they go. */
export function editParagraph(noteId: string, paragraphId: string, typed: string): Promise<void> {
  return db.transaction('rw', db.notes, db.pending, db.rewrites, async () => {
    const note = await found(db.notes.get(noteId))
    const titles = (await titlesIn(note.subjectId)).filter((title) => title !== note.title)
    const paragraphs = note.paragraphs.map((paragraph) => {
      if (paragraph.id !== paragraphId) return paragraph
      const text = paragraph.isCode ? typed.trimEnd() : typed.trim() // spaces at the start matter in code
      return cleanLinks([{ ...paragraph, text }], titles)[0]!
    })
    await db.notes.put({ ...note, paragraphs })
    await db.rewrites.where({ noteId }).and((rewrite) => rewrite.paragraphId === paragraphId).delete()
  })
}

/** The review date stays: the student still knows the card as well as before. */
export function editCard(cardId: string, edit: CardEdit): Promise<void> {
  return db.transaction('rw', db.cards, async () => {
    await db.cards.put({ ...(await found(db.cards.get(cardId))), ...edit })
  })
}

/** Its answers go too, so a bad card no longer counts against the topic. */
export function deleteCard(cardId: string): Promise<void> {
  return db.transaction('rw', db.cards, db.reviews, async () => {
    const card = await db.cards.get(cardId)
    if (!card) return // already deleted, perhaps in another tab
    await db.cards.delete(cardId)
    await db.reviews.where({ subjectId: card.subjectId }).and((review) => review.cardId === cardId).delete()
  })
}

async function found<T>(item: PromiseLike<T | undefined>): Promise<T> {
  const value = await item
  if (!value) throw new Error('This was deleted, so it could not be changed.')
  return value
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
