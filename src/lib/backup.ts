import { z } from 'zod'
import { CardKind, CourseMode, Language, Priority } from './schemas.js'
import { addDays, daysBetween, localDay } from './schedule.js'
import { safeLink } from './titles.js'
import type { Card, Day, Note, PendingTopic, Review, Rewrite, Source, Subject } from './types.js'

/** The backup file: what is in it, and the checks before any of it is used.
    A change to what is stored needs the same change here. If an old backup can't
    be read any more, raise VERSION and convert the old shape. */

/** 2 added the course "other", which version 1 would have called damaged. */
const VERSION = 2
const REMIND_AFTER_DAYS = 7
/** About 270 years. A larger gap would break the dates. */
const MAX_GAP_DAYS = 100_000
const MAX_TIME = 8.64e15 // the last moment a Date can hold

/** One subject with everything in it. */
export interface SubjectCopy {
  subject: Subject
  sources: Source[]
  notes: Note[]
  pending: PendingTopic[]
  cards: Card[]
  reviews: Review[]
  rewrites: Rewrite[]
}

/** A file that can't be restored. The message is for the student. */
export class BackupProblem extends Error {}

/* Texts are kept exactly as stored: trimming or limits could refuse a student's own backup. */
const isRealDay = (day: string) => /^\d{4}-\d{2}-\d{2}$/.test(day) && addDays(day, 0) === day
const DayShape = z.string().refine(isRealDay)
const Time = z.number().min(0).max(MAX_TIME)
const page = z.number().int()
const inSubject = { id: z.string(), subjectId: z.string() }

const SourceShape = z
  .object({ ...inSubject, name: z.string(), link: z.string().optional(), pages: z.array(z.object({ page, text: z.string() })) })
  .transform(({ link, ...source }): Source => {
    const checked = link && safeLink(link)
    return { ...source, ...(checked && { link: checked }) }
  })

const CopyShape = z
  .object({
    subject: z.object({ id: z.string(), name: z.string(), mode: CourseMode, examFormat: z.string(), examDay: DayShape.optional() }),
    sources: z.array(SourceShape),
    notes: z.array(
      z.object({
        ...inSubject,
        title: z.string(),
        summary: z.string(),
        priority: Priority,
        paragraphs: z.array(z.object({ id: z.string(), text: z.string(), isCode: z.boolean(), sourceId: z.string(), page })),
        keyTerms: z.array(z.object({ term: z.string(), meaning: z.string() })),
      }),
    ),
    pending: z.array(
      z.object({
        ...inSubject,
        topic: z.object({ title: z.string(), summary: z.string(), priority: Priority, chunks: z.array(page) }),
        chunks: z.array(z.object({ n: page, sourceId: z.string(), page, text: z.string() })),
        status: z.enum(['waiting', 'failed']),
        error: z.string().optional(),
      }),
    ),
    cards: z.array(
      z.object({
        ...inSubject,
        noteId: z.string(),
        paragraphId: z.string(),
        kind: CardKind,
        question: z.string(),
        code: z.string().optional(),
        choices: z.array(z.string()).optional(),
        answer: z.string(),
        rationale: z.string().optional(),
        gapDays: z.number().int().min(0).max(MAX_GAP_DAYS),
        dueDate: DayShape,
        startedOn: DayShape.optional(),
        reviewedAt: Time.optional(),
      }),
    ),
    reviews: z.array(
      z.object({
        ...inSubject,
        cardId: z.string(),
        noteId: z.string(),
        rating: z.enum(['again', 'hard', 'good']),
        reason: z.enum(['misread', 'unknown', 'careless']).optional(),
        reviewedAt: Time,
      }),
    ),
    rewrites: z.array(z.object({ paragraphId: z.string(), language: Language, subjectId: z.string(), noteId: z.string(), text: z.string() })),
  })
  .refine(({ subject, ...contents }) => Object.values(contents).every((items) => items.every(({ subjectId }) => subjectId === subject.id)))

const FileHead = z.object({ app: z.literal('gabay-backup'), version: z.number() })
const FileShape = z.object({
  madeAt: Time,
  subjects: z.array(CopyShape).refine((copies) => new Set(copies.map(({ subject }) => subject.id)).size === copies.length),
})

export interface Backup {
  madeAt: number
  copies: SubjectCopy[]
}

/** Read back at once, so a backup that can't be restored is never handed out. */
export function makeBackup(copies: SubjectCopy[], now: Date): string {
  const text = JSON.stringify({ app: 'gabay-backup', version: VERSION, madeAt: now.getTime(), subjects: copies })
  readBackup(text)
  return text
}

export function readBackup(text: string): Backup {
  const file = parseJson(text)
  const head = FileHead.safeParse(file)
  if (!head.success) throw new BackupProblem("This isn't a Gabay backup, or it was not downloaded completely. Choose a file named “Gabay backup”.")
  if (head.data.version > VERSION) throw new BackupProblem('This backup was made by a newer version of Gabay. Refresh the page and try again.')
  const { data, error } = FileShape.safeParse(file)
  if (!data) throw new BackupProblem('This backup is damaged, so nothing was restored. Try another copy of it.', { cause: error })
  return { madeAt: data.madeAt, copies: data.subjects }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined // reported as "not a backup"
  }
}

export interface ComparedSubject {
  saved: SubjectCopy
  /** Missing when the subject is not on this device. */
  here?: SubjectCopy
  state: 'new' | 'same' | 'different'
  /** Which side to start with when they differ: the one reviewed last. */
  suggested: 'backup' | 'here'
}

export function compareCopies(saved: SubjectCopy[], here: SubjectCopy[]): ComparedSubject[] {
  return saved.map((copy) => {
    const match = here.find(({ subject }) => subject.id === copy.subject.id)
    if (!match) return { saved: copy, state: 'new', suggested: 'backup' }
    const isSame = inOneForm(copy) === inOneForm(match)
    const isNewer = lastReviewAt(copy) > lastReviewAt(match)
    return { saved: copy, here: match, state: isSame ? 'same' : 'different', suggested: isNewer ? 'backup' : 'here' }
  })
}

const lastReviewAt = ({ reviews }: SubjectCopy) => reviews.reduce((latest, { reviewedAt }) => Math.max(latest, reviewedAt), 0)

export function lastReviewDay(copy: SubjectCopy): Day | undefined {
  const at = lastReviewAt(copy)
  return at > 0 ? localDay(new Date(at)) : undefined
}

/** Equal content gives equal text, whatever the order. Two things that differ
    between devices by themselves don't count: the order of choices, which is
    shuffled for the samples, and the first due date of a card nobody has seen. */
function inOneForm({ cards, ...rest }: SubjectCopy): string {
  const contents = { ...rest, cards: cards.map(inOneCardForm) }
  return JSON.stringify(contents, (key, value: unknown) => {
    if (Array.isArray(value)) return key in contents ? value.map((item) => JSON.stringify(sortKeys(item))).toSorted() : value
    return sortKeys(value)
  })
}

const inOneCardForm = (card: Card): Card => ({
  ...card,
  choices: card.choices?.toSorted(),
  dueDate: card.startedOn ? card.dueDate : '',
})

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys)
  if (typeof value !== 'object' || value === null) return value
  return Object.fromEntries(Object.entries(value).toSorted(([a], [b]) => (a < b ? -1 : 1)).map(([key, item]) => [key, sortKeys(item)]))
}

/** A short number for the content of these subjects, to notice changes since a backup. */
export function markOf(copies: SubjectCopy[]): number {
  const text = copies.map(inOneForm).toSorted().join('\n')
  let hash = 0x811c9dc5 // FNV-1a
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193)
  return hash >>> 0
}

export interface LastBackup {
  /** When it was made. Without a mark: when there was first something to back up. */
  at: number
  mark?: number
}

export const isBackupOld = (last: LastBackup | undefined, now: Date): last is LastBackup =>
  last !== undefined && daysBetween(localDay(new Date(last.at)), localDay(now)) >= REMIND_AFTER_DAYS

export const isReminderDue = (last: LastBackup | undefined, mark: number, now: Date) => isBackupOld(last, now) && last.mark !== mark
