import { useState } from 'react'
import { reviewCard, useAllNotes, useCards } from '../../data/db'
import { localDay, rate, reviewQueue } from '../../lib/schedule'
import type { Card, Rating } from '../../lib/types'

/** What is due now: everything, or one note's cards without the daily limit.
    `undefined` means still loading. */
export function useReviewQueue(noteId?: string, justRated?: Card) {
  const saved = useCards()
  const notes = useAllNotes()
  if (!saved || !notes) return undefined

  const today = localDay(new Date())
  const cards = saved.filter((card) => !noteId || card.noteId === noteId).map((card) => newerOf(card, justRated))
  return { cards, notes, today, queue: reviewQueue(cards, notes, today, noteId ? Infinity : undefined) }
}

/** Storage reports a change a moment late. Until then we use the card we just
    rated, so it doesn't flash up again. */
function newerOf(card: Card, justRated: Card | undefined): Card {
  const isNewer = justRated?.id === card.id && (justRated.reviewedAt ?? 0) > (card.reviewedAt ?? 0)
  return isNewer ? justRated : card
}

/** The card on screen and what happens to it. Which cards are left always comes
    from storage, so refreshing or opening a note loses nothing. */
export function useReview(noteId?: string) {
  const [justRated, setJustRated] = useState<Card>()
  const [openId, setOpenId] = useState<string>()
  const [turn, setTurn] = useState(0)
  const review = useReviewQueue(noteId, justRated)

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
