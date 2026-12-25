import { useState } from 'react'
import { reviewCard, useAllNotes, useCards, useSubjects } from '../../data/db'
import { examDaysOf, localDay, rate, reviewQueue } from '../../lib/schedule'
import type { Card, Rating } from '../../lib/types'

/** One note's cards, one subject's, or everything if both are missing. */
export interface ReviewScope {
  noteId?: string
  subjectId?: string
}

/** What is due now. A note or subject the student asked for has no daily limit.
    `undefined` means still loading. */
export function useReviewQueue({ noteId, subjectId }: ReviewScope = {}, justRated?: Card) {
  const saved = useCards()
  const notes = useAllNotes()
  const subjects = useSubjects()
  if (!saved || !notes || !subjects) return undefined

  const today = localDay(new Date())
  const exams = examDaysOf(subjects)
  const cards = saved
    .filter((card) => (!noteId || card.noteId === noteId) && (!subjectId || card.subjectId === subjectId))
    .map((card) => newerOf(card, justRated))
  const limit = noteId || subjectId ? Infinity : undefined
  return { cards, notes, subjects, exams, today, queue: reviewQueue(cards, notes, today, limit, exams) }
}

/** Storage reports a change a moment late. Until then we use the card we just
    rated, so it doesn't flash up again. */
function newerOf(card: Card, justRated: Card | undefined): Card {
  const isNewer = justRated?.id === card.id && (justRated.reviewedAt ?? 0) > (card.reviewedAt ?? 0)
  return isNewer ? justRated : card
}

/** The card on screen and what happens to it. Which cards are left always comes
    from storage, so refreshing or opening a note loses nothing. */
export function useReview(scope: ReviewScope) {
  const [justRated, setJustRated] = useState<Card>()
  const [openId, setOpenId] = useState<string>()
  const [turn, setTurn] = useState(0)
  const review = useReviewQueue(scope, justRated)

  // The open card stays until the student is done with it, even if the queue changes order.
  const card = review?.queue.find(({ id }) => id === openId) ?? review?.queue[0]
  if (card && card.id !== openId) setOpenId(card.id)

  /** Returns the review's id, or nothing if this was a second tap. */
  async function rateCard(rating: Rating): Promise<string | undefined> {
    if (!card) return undefined
    const now = new Date()
    const reviewId = await reviewCard(card, rating, now)
    if (reviewId) setJustRated(rate(card, rating, now))
    return reviewId
  }

  function next(): void {
    setOpenId(undefined)
    setTurn((current) => current + 1)
  }

  return review && { ...review, card, turn, rateCard, next }
}
