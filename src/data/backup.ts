import { useLiveQuery } from 'dexie-react-hooks'
import { isBackupOld, isReminderDue, markOf, type LastBackup, type SubjectCopy } from '../lib/backup.js'
import { isSampleSubject } from '../lib/schedule.js'
import { db, LAST_BACKUP, startBackupClock } from './db.js'

/** Reading everything for a backup, and putting it back. */

const contents = [db.sources, db.notes, db.pending, db.cards, db.reviews, db.rewrites]

/** Read in one step, so a review saved meanwhile is in all of it or none of it. */
export function readCopies(): Promise<SubjectCopy[]> {
  return db.transaction('r', [db.subjects, ...contents], async () => {
    const subjects = await db.subjects.toArray()
    return Promise.all(
      subjects.map(async (subject) => {
        const where = { subjectId: subject.id }
        const [sources, notes, pending, cards, reviews, rewrites] = await Promise.all([
          db.sources.where(where).toArray(),
          db.notes.where(where).toArray(),
          db.pending.where(where).toArray(),
          db.cards.where(where).toArray(),
          db.reviews.where(where).toArray(),
          db.rewrites.where(where).toArray(),
        ])
        return { subject, sources, notes, pending, cards, reviews, rewrites }
      }),
    )
  })
}

/** Adds these subjects, each in place of the one here with the same id. If any
    part fails, nothing changes. `bulkAdd` fails when an id already belongs to
    another subject, where `bulkPut` would quietly overwrite it. */
export function restoreCopies(copies: SubjectCopy[], now: Date): Promise<void> {
  return db.transaction('rw', [db.subjects, ...contents, db.settings], async () => {
    for (const { subject } of copies) {
      await Promise.all(contents.map((table) => table.where({ subjectId: subject.id }).delete()))
    }
    await db.subjects.bulkPut(copies.map(({ subject }) => subject))
    await db.sources.bulkAdd(copies.flatMap(({ sources }) => sources))
    await db.notes.bulkAdd(copies.flatMap(({ notes }) => notes))
    await db.pending.bulkAdd(copies.flatMap(({ pending }) => pending))
    await db.cards.bulkAdd(copies.flatMap(({ cards }) => cards))
    await db.reviews.bulkAdd(copies.flatMap(({ reviews }) => reviews))
    await db.rewrites.bulkAdd(copies.flatMap(({ rewrites }) => rewrites))
    await startBackupClock(now)
  })
}

const ownOf = (copies: SubjectCopy[]) => copies.filter(({ subject }) => !isSampleSubject(subject.id))

/** Remembers what was backed up, to notice later that something changed. */
export async function markBackup(copies: SubjectCopy[], now: Date): Promise<void> {
  await db.settings.put({ key: LAST_BACKUP, value: { at: now.getTime(), mark: markOf(ownOf(copies)) } })
}

/** The last backup, if it is time for a new one, or `null`. Everything is only
    read when the last one is old. */
export async function findReminder(now: Date): Promise<LastBackup | null> {
  const last = (await db.settings.get(LAST_BACKUP))?.value
  if (typeof last !== 'object' || !isBackupOld(last, now)) return null
  const own = ownOf(await readCopies())
  return own.length > 0 && isReminderDue(last, markOf(own), now) ? last : null
}

export const useReminder = () => useLiveQuery(() => findReminder(new Date()))

export const useCopies = () => useLiveQuery(readCopies)
