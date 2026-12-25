import { useState } from 'react'
import { Link } from 'react-router'
import { useCardsOf, useSubjects } from '../../data/db'
import { useAiStarting } from '../../lib/aiStatus'
import { countOf } from '../../lib/countOf'
import { formatDay } from '../../lib/formatDay'
import { examDaysOf, localDay, nextReviewDay, reviewQueue, type ExamDays } from '../../lib/schedule'
import type { Card, Note } from '../../lib/types'
import { useCardMaking } from '../add-notes/cardMaking'
import { makeCards } from '../add-notes/makeCards'
import { CardList } from '../cards/CardList'

/** The end of a note: review its cards, or make them if it has none. */
export function NoteCards({ note }: { note: Note }) {
  const cards = useCardsOf(note.id)
  const subjects = useSubjects()
  if (!cards || !subjects) return null // still loading
  return (
    <section className="note-cards" aria-labelledby="note-cards">
      <h2 id="note-cards">Cards</h2>
      {cards.length > 0 ? (
        <>
          <ReviewCards note={note} cards={cards} exams={examDaysOf(subjects)} />
          <AllCards cards={cards} />
        </>
      ) : (
        <MakeCards note={note} />
      )}
    </section>
  )
}

/** Closed at first, because it shows the answers. */
function AllCards({ cards }: { cards: Card[] }) {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <div className="note-all-cards">
      <button type="button" className="quiet-button" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
        {isOpen ? 'Hide the cards' : cards.length === 1 ? 'See the card' : `See all ${cards.length} cards`}
      </button>
      {isOpen && <CardList cards={cards} />}
    </div>
  )
}

function ReviewCards({ note, cards, exams }: { note: Note; cards: Card[]; exams: ExamDays }) {
  const today = localDay(new Date())
  const due = reviewQueue(cards, [note], today, Infinity, exams).length
  if (due === 0) {
    const next = nextReviewDay(cards, today, exams)
    return (
      <p>
        {countOf(cards.length, 'card')}. {next && `The next review is ${formatDay(next, today)}.`}
      </p>
    )
  }
  return (
    <>
      <p>Test yourself on this note. If you miss one, Gabay shows you the paragraph that answers it.</p>
      <Link className="button" to={`/review/${note.id}`}>
        Review {due === 1 ? 'this card' : `these ${due} cards`}
      </Link>
    </>
  )
}

function MakeCards({ note }: { note: Note }) {
  const { isMaking, error } = useCardMaking(note.id)
  const isAiStarting = useAiStarting()
  return (
    <>
      <p role="status">
        {isMaking
          ? `Making cards. ${isAiStarting ? 'Starting the AI. This can take a few minutes.' : 'This takes a few seconds.'}`
          : 'This note has no cards yet. Gabay sends its text to the AI to write some.'}
      </p>
      {error && (
        <p className="form-problem" role="alert">
          {error}
        </p>
      )}
      {!isMaking && (
        <button type="button" className="button" onClick={() => void makeCards(note)}>
          Make cards
        </button>
      )}
    </>
  )
}
