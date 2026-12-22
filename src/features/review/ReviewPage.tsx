import { useEffect } from 'react'
import { Link, useParams } from 'react-router'
import { CardView } from './CardView'
import { ReviewDone } from './ReviewDone'
import { useReview } from './useReview'
import './review.css'

/** One card at a time: everything that is due, or one note's cards. */
export function ReviewPage() {
  const { noteId } = useParams()
  const review = useReview(noteId)

  useEffect(() => {
    document.title = 'Review · Gabay'
  }, [])

  if (!review) return null // still loading
  const { card, cards, notes, queue, today, turn, rateCard, next } = review
  if (!card) return <ReviewDone cards={cards} notes={notes} today={today} noteId={noteId} />

  return (
    <div className="review">
      <header className="review-head">
        <p>{notes.find((note) => note.id === card.noteId)?.title}</p>
        <p>{queue.length} left</p>
        <Link className="review-stop" to={noteId ? `/note/${noteId}` : '/'}>
          Stop
        </Link>
      </header>
      <CardView
        key={`${turn}-${card.id}`}
        card={card}
        whereTo={`/note/${card.noteId}?card=${card.id}${noteId ? '&in=note' : ''}`}
        onRate={rateCard}
        onNext={next}
      />
    </div>
  )
}
