import { useEffect } from 'react'
import { Link, useParams } from 'react-router'
import { examAhead } from '../../lib/schedule'
import { CardView } from './CardView'
import { ReviewDone } from './ReviewDone'
import { useReview } from './useReview'
import './review.css'

/** One card at a time: everything that is due, or the cards of one note or subject. */
export function ReviewPage() {
  const { noteId, subjectId } = useParams()
  const review = useReview({ noteId, subjectId })

  useEffect(() => {
    document.title = 'Review · Gabay'
  }, [])

  if (!review) return null // still loading
  const { card, cards, notes, subjects, exams, queue, today, turn, rateCard, next } = review
  if (!card) {
    const about = notes.find(({ id }) => id === noteId)?.title ?? subjects.find(({ id }) => id === subjectId)?.name
    return <ReviewDone cards={cards} notes={notes} exams={exams} today={today} scope={{ noteId, subjectId }} about={about} />
  }
  const from = noteId ? '&in=note' : subjectId ? '&in=subject' : ''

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
        examDay={examAhead(exams, card.subjectId, today)}
        whereTo={`/note/${card.noteId}?card=${card.id}${from}`}
        onRate={rateCard}
        onNext={next}
      />
    </div>
  )
}
