import { sortNotes } from './sortNotes.js'
import type { Card, CardContent, Day, Note, Rating, Subject } from './types.js'

/** When a card comes back. Good doubles the gap, Hard repeats it, Again starts over.
    A gap counts as at least one day, so Good is always later than Hard. */

/** A big upload makes hundreds of cards. This keeps the first day doable. */
export const NEW_CARDS_A_DAY = 20

/** The days before an exam in which every card is seen once more. */
const LAST_LOOK_DAYS = 3

const DAY_MS = 24 * 60 * 60 * 1000

/** The exam day of each subject that has one. */
export type ExamDays = ReadonlyMap<string, Day>
const NO_EXAMS: ExamDays = new Map()

const twoDigits = (value: number) => String(value).padStart(2, '0')

export function localDay(date: Date): Day {
  return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`
}

/** Counts calendar days, not blocks of 24 hours, so a clock change can't shift a due date. */
export function addDays(day: Day, count: number): Day {
  return localDay(new Date(startOf(day, count)))
}

/** The first millisecond of a day where the student is. */
export function startOf(day: Day, plusDays = 0): number {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number]
  return new Date(year, month - 1, date + plusDays).getTime()
}

export function daysBetween(from: Day, to: Day): number {
  return Math.round((startOf(to) - startOf(from)) / DAY_MS) // a clock change makes a day 23 or 25 hours
}

export function newCard(content: CardContent, today: Day): Card {
  return { ...content, gapDays: 0, dueDate: today }
}

export function gapAfter(gapDays: number, rating: Rating): number {
  if (rating === 'again') return 0
  const gap = Math.max(1, gapDays)
  return rating === 'hard' ? gap : gap * 2
}

export function rate(card: Card, rating: Rating, now: Date): Card {
  const today = localDay(now)
  const gapDays = gapAfter(card.gapDays, rating)
  return { ...card, gapDays, dueDate: addDays(today, gapDays), startedOn: card.startedOn ?? today, reviewedAt: now.getTime() }
}

export function examDaysOf(subjects: Subject[]): ExamDays {
  return new Map(subjects.flatMap(({ id, examDay }) => (examDay ? [[id, examDay] as const] : [])))
}

export const isExamOver = (examDay: Day | undefined, today: Day) => examDay !== undefined && examDay < today

/** The exam that still limits a subject's cards. A past one doesn't. */
export function examAhead(exams: ExamDays, subjectId: string, today: Day): Day | undefined {
  const examDay = exams.get(subjectId)
  return isExamOver(examDay, today) ? undefined : examDay
}

/** The day a card comes back. If that would be on exam day or later, it gets one
    last look in the days before. Worked out each time and never saved, so the
    exam date can change without losing the usual schedule. */
export function dueDay(card: Card, examDay: Day | undefined): Day {
  const { dueDate, startedOn, reviewedAt } = card
  if (!examDay || !startedOn || reviewedAt === undefined || dueDate < examDay) return dueDate

  const reviewedOn = localDay(new Date(reviewedAt))
  const lastDay = addDays(examDay, -1)
  const firstLook = addDays(examDay, -LAST_LOOK_DAYS)
  const hadLastLook = reviewedOn >= firstLook && reviewedOn !== startedOn
  if (hadLastLook || reviewedOn >= lastDay) return dueDate

  // Halved until it fits, so Good is never sooner than Hard would have been.
  let gap = card.gapDays
  while (addDays(reviewedOn, gap) > lastDay) gap = Math.floor(gap / 2)
  const fits = addDays(reviewedOn, gap)
  const earliest = fits > firstLook ? fits : firstLook
  return addDays(earliest, spreadOf(card.id) % (daysBetween(earliest, lastDay) + 1))
}

/** The same number for the same card every time, so its last look doesn't move. */
const spreadOf = (id: string) => [...id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0)

/** In how many days a rating brings the card back. `undefined` means not before the exam. */
export function whenBack(card: Card, rating: Rating, now: Date, examDay: Day | undefined): number | undefined {
  const rated = rate(card, rating, now)
  const day = dueDay(rated, examDay)
  return isBeforeExam(rated, day, examDay) ? daysBetween(localDay(now), day) : undefined
}

/** A card missed on exam day itself still comes back that day. */
const isBeforeExam = (card: Card, day: Day, examDay: Day | undefined) => !examDay || day < examDay || card.gapDays === 0

export interface NewCardPlan {
  /** Cards that were never reviewed. */
  left: number
  perDay: number
  /** How many of today's are still to do. */
  today: number
  lastDay: Day
}

/** Spreads a subject's new cards evenly, ending 2 days before the exam. That
    leaves the day before for second looks. Later than that, all of them are for today. */
export function newCardPlan(cards: Card[], examDay: Day, today: Day): NewCardPlan {
  const left = cards.filter((card) => !card.startedOn).length
  const startedToday = countStarted(cards, today)
  const days = Math.max(1, daysBetween(today, examDay) - 1)
  const perDay = today < examDay ? Math.ceil((left + startedToday) / days) : 0
  return { left, perDay, today: Math.max(0, perDay - startedToday), lastDay: addDays(today, days - 1) }
}

const countStarted = (cards: Card[], day: Day) => cards.filter((card) => card.startedOn === day).length

/** The cards to review today, in order: cards from earlier days, then new ones
    in study order, then the ones missed today. With `Infinity` as the limit the
    student asked for exactly these cards, so they also show after the exam. */
export function reviewQueue(cards: Card[], notes: Note[], today: Day, newLimit = NEW_CARDS_A_DAY, exams = NO_EXAMS): Card[] {
  const isAskedFor = newLimit === Infinity
  const inPlay = isAskedFor ? cards : cards.filter((card) => !isExamOver(exams.get(card.subjectId), today))
  const due = inPlay
    .filter((card) => card.startedOn)
    .map((card) => ({ card, day: dueDay(card, examAhead(exams, card.subjectId, today)) }))
    .filter(({ card, day }) => day <= today && isBeforeExam(card, day, examAhead(exams, card.subjectId, today)))
  const wasMissedToday = ({ card }: { card: Card }) => localDay(new Date(card.reviewedAt ?? 0)) === today
  const older = due.filter((item) => !wasMissedToday(item)).toSorted((a, b) => a.day.localeCompare(b.day) || a.card.id.localeCompare(b.card.id))
  const missed = due.filter(wasMissedToday).toSorted((a, b) => (a.card.reviewedAt ?? 0) - (b.card.reviewedAt ?? 0))

  return [
    ...older.map(({ card }) => card),
    ...(isAskedFor ? newInStudyOrder(inPlay, notes) : newForToday(inPlay, notes, today, newLimit, exams)),
    ...missed.map(({ card }) => card),
  ]
}

/** Subjects with an exam ahead get the number they need, the nearest exam first.
    The others share what is left of the daily limit. */
function newForToday(cards: Card[], notes: Note[], today: Day, limit: number, exams: ExamDays): Card[] {
  const planned = [...exams]
    .filter(([, examDay]) => !isExamOver(examDay, today))
    .toSorted(([, a], [, b]) => a.localeCompare(b))
    .flatMap(([subjectId, examDay]) => {
      const own = cards.filter((card) => card.subjectId === subjectId)
      return newInStudyOrder(own, notes).slice(0, newCardPlan(own, examDay, today).today)
    })
  const others = cards.filter((card) => !exams.has(card.subjectId))
  const room = Math.max(0, limit - countStarted(cards, today) - planned.length)
  return [...planned, ...newInStudyOrder(others, notes).slice(0, room)]
}

/** The student's own notes come first; the samples are only there to try things out. */
export const isSampleSubject = (subjectId: string) => subjectId.startsWith('sample-')

function newInStudyOrder(cards: Card[], notes: Note[]): Card[] {
  const place = new Map(sortNotes(notes).map((note, index) => [note.id, index]))
  const placeOf = (card: Card) => place.get(card.noteId) ?? place.size
  return cards.filter((card) => !card.startedOn).toSorted((a, b) => Number(isSampleSubject(a.subjectId)) - Number(isSampleSubject(b.subjectId)) || placeOf(a) - placeOf(b) || a.id.localeCompare(b.id))
}

/** For when today's queue is empty. New cards held back by the daily limit come
    tomorrow. After a subject's exam its cards don't come back by themselves. */
export function nextReviewDay(cards: Card[], today: Day, exams = NO_EXAMS): Day | undefined {
  const days = cards.map((card) => (card.startedOn ? dueDay(card, exams.get(card.subjectId)) : addDays(today, 1)))
  const comesBack = (card: Card, day: Day) => {
    const examDay = exams.get(card.subjectId)
    return !examDay || (!isExamOver(examDay, today) && day < examDay)
  }
  return days.filter((day, index) => comesBack(cards[index]!, day)).toSorted()[0]
}
