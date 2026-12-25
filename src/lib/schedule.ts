import { sortNotes } from './sortNotes.js'
import type { Card, CardContent, Day, Note, Rating } from './types.js'

/** When a card comes back. Good doubles the gap, Hard repeats it, Again starts over.
    A gap counts as at least one day, so Good is always later than Hard. */

/** A big upload makes hundreds of cards. This keeps the first day doable. */
export const NEW_CARDS_A_DAY = 20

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

/** The cards to review today, in order: cards from earlier days, then new ones
    in study order, then the ones missed today. */
export function reviewQueue(cards: Card[], notes: Note[], today: Day, newLimit = NEW_CARDS_A_DAY): Card[] {
  const due = cards.filter((card) => card.startedOn && card.dueDate <= today)
  const wasMissedToday = (card: Card) => localDay(new Date(card.reviewedAt ?? 0)) === today
  const startedToday = cards.filter((card) => card.startedOn === today).length

  return [
    ...due.filter((card) => !wasMissedToday(card)).toSorted((a, b) => a.dueDate.localeCompare(b.dueDate) || a.id.localeCompare(b.id)),
    ...newInStudyOrder(cards, notes).slice(0, Math.max(0, newLimit - startedToday)),
    ...due.filter(wasMissedToday).toSorted((a, b) => (a.reviewedAt ?? 0) - (b.reviewedAt ?? 0)),
  ]
}

/** The student's own notes come first; the samples are only there to try things out. */
const isSample = (card: Card) => card.subjectId.startsWith('sample-')

function newInStudyOrder(cards: Card[], notes: Note[]): Card[] {
  const place = new Map(sortNotes(notes).map((note, index) => [note.id, index]))
  const placeOf = (card: Card) => place.get(card.noteId) ?? place.size
  return cards.filter((card) => !card.startedOn).toSorted((a, b) => Number(isSample(a)) - Number(isSample(b)) || placeOf(a) - placeOf(b) || a.id.localeCompare(b.id))
}

/** For when today's queue is empty. New cards held back by the daily limit come tomorrow. */
export function nextReviewDay(cards: Card[], today: Day): Day | undefined {
  const days = cards.map((card) => (card.startedOn ? card.dueDate : addDays(today, 1)))
  return days.toSorted()[0]
}
