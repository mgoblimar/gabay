import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { useReviewsSince } from '../../data/db'
import { countOf } from '../../lib/countOf'
import { formatDay } from '../../lib/formatDay'
import { nextReviewDay, type ExamDays } from '../../lib/schedule'
import type { Card, Day, Note, Review } from '../../lib/types'
import { useReviewQueue, type ReviewScope } from './useReview'

interface ReviewDoneProps {
  cards: Card[]
  notes: Note[]
  exams: ExamDays
  today: Day
  scope: ReviewScope
  /** The name of the note or subject that was asked for. */
  about: string | undefined
}

/** Nothing left to review: what was done today, and when to come back. */
export function ReviewDone({ cards, notes, exams, today, scope: { noteId, subjectId }, about }: ReviewDoneProps) {
  const reviews = useReviewsSince(today)
  const leftElsewhere = useReviewQueue()?.queue.length ?? 0
  const heading = useRef<HTMLHeadingElement>(null)
  const isLoaded = reviews !== undefined
  useEffect(() => heading.current?.focus(), [isLoaded])

  if (!reviews) return null
  const topics = topicsOf(reviews, notes).filter(({ note }) => (!noteId || note.id === noteId) && (!subjectId || note.subjectId === subjectId))
  const next = nextReviewDay(cards, today, exams)

  return (
    <div className="review review-done">
      <h1 ref={heading} tabIndex={-1}>
        {headingFor(cards.length, topics.length, about)}
      </h1>
      {cards.length === 0 && <p>Cards are made with your notes. Older notes have a “Make cards” button at the end.</p>}
      {topics.length > 0 && (
        <ul>
          {topics.map(({ note, cardCount, missedCount }) => (
            <li key={note.id}>
              <Link className="note-link" to={`/note/${note.id}`}>
                {note.title}
              </Link>
              <span>
                {countOf(cardCount, 'card')}
                {missedCount > 0 && `, ${missedCount} missed`}
              </span>
            </li>
          ))}
        </ul>
      )}
      {next && <p>{about ? 'These cards come back' : 'Your next review is'} {formatDay(next, today)}.</p>}
      <div className="review-actions">
        {cards.length === 0 ? (
          <Link className="button" to="/add">
            Add notes
          </Link>
        ) : (
          <>
            {leftElsewhere > 0 && (
              <Link className="button" to="/review">
                Review {leftElsewhere} more {leftElsewhere === 1 ? 'card' : 'cards'}
              </Link>
            )}
            <Link className={leftElsewhere > 0 ? 'button button-quiet' : 'button'} to="/">
              Back to your vault
            </Link>
          </>
        )}
      </div>
    </div>
  )
}

function headingFor(cardCount: number, topicCount: number, about: string | undefined): string {
  if (cardCount === 0) return 'No cards yet'
  if (topicCount === 0) return 'Nothing to review today'
  return about ? `Done with ${about}` : 'Done for today'
}

/** Today's reviews per topic, the ones with the most misses first. */
function topicsOf(reviews: Review[], notes: Note[]) {
  return notes
    .map((note) => {
      const own = reviews.filter((review) => review.noteId === note.id)
      const missed = own.filter((review) => review.rating === 'again')
      return { note, cardCount: countCards(own), missedCount: countCards(missed) }
    })
    .filter(({ cardCount }) => cardCount > 0)
    .toSorted((a, b) => b.missedCount - a.missedCount || a.note.title.localeCompare(b.note.title))
}

/** A missed card is reviewed more than once a day but counts once. */
const countCards = (reviews: Review[]) => new Set(reviews.map((review) => review.cardId)).size
