import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { deleteSubject, useNotes, usePending, useSubjects } from '../../data/db'
import { countOf } from '../../lib/countOf'
import { examDaysOf, reviewQueue } from '../../lib/schedule'
import { sortNotes } from '../../lib/sortNotes'
import type { Card, Day, Subject } from '../../lib/types'
import { useBuildState } from '../add-notes/buildState'
import { WeakTopics } from '../map/WeakTopics'
import { useReviewQueue } from '../review/useReview'
import { BackupReminder } from './BackupReminder'
import { ExamDate } from './ExamDate'
import './home.css'

const MODE_NAMES = { cs: 'Computer Science', nursing: 'Nursing', other: undefined } as const
const STUDY_FIRST = 3

export function HomePage() {
  const subjects = useSubjects()
  const review = useReviewQueue()

  useEffect(() => {
    document.title = 'Your vault · Gabay'
  }, [])

  if (!subjects || !review) return null // still loading
  const dueCount = review.queue.length
  return (
    <div className="home">
      <header className="home-head">
        <h1>Your vault</h1>
        {subjects.length > 0 && (
          <div className="home-actions">
            {dueCount > 0 && (
              <Link className="button" to="/review">
                Review {countOf(dueCount, 'card')}
              </Link>
            )}
            <Link className={dueCount > 0 ? 'button button-quiet' : 'button'} to="/add">
              Add notes
            </Link>
          </div>
        )}
      </header>
      {subjects.length === 0 ? (
        <p className="home-intro">
          Give Gabay your lecture files and it writes linked notes from them.{' '}
          <Link className="button" to="/add">
            Add your first notes
          </Link>
        </p>
      ) : (
        <p className="home-intro">Each subject lists its topics in the order to study them.</p>
      )}
      <BackupReminder />
      <WeakTopics />
      {subjects.map((subject) => (
        <SubjectSection
          key={subject.id}
          subject={subject}
          cards={review.cards.filter((card) => card.subjectId === subject.id)}
          today={review.today}
        />
      ))}
    </div>
  )
}

function SubjectSection({ subject, cards, today }: { subject: Subject; cards: Card[]; today: Day }) {
  const notes = sortNotes(useNotes(subject.id) ?? [])
  const dueCount = reviewQueue(cards, notes, today, Infinity, examDaysOf([subject])).length
  const headingId = `subject-${subject.id}`

  return (
    <section className="subject" aria-labelledby={headingId}>
      <header className="subject-head">
        <h2 id={headingId}>{subject.name}</h2>
        {MODE_NAMES[subject.mode] && <p>{MODE_NAMES[subject.mode]}</p>}
        {notes[0] && (
          <Link className="button button-quiet" to={`/note/${notes[0].id}`}>
            Start with {notes[0].title}
          </Link>
        )}
        {dueCount > 0 && (
          <Link className="button button-quiet" to={`/review/subject/${subject.id}`}>
            Review this subject ({countOf(dueCount, 'card')})
          </Link>
        )}
        <ExamDate subject={subject} cards={cards} today={today} />
      </header>
      <ul className="subject-topics">
        {notes.map((note) => (
          <li key={note.id}>
            <div className="subject-topic-title">
              <Link to={`/note/${note.id}`}>{note.title}</Link>
              {note.priority === STUDY_FIRST && <span className="study-first">Study first</span>}
            </div>
            <p>{note.summary}</p>
          </li>
        ))}
      </ul>
      <UnfinishedTopics subjectId={subject.id} />
      <DeleteSubject subject={subject} noteCount={notes.length} />
    </section>
  )
}

function UnfinishedTopics({ subjectId }: { subjectId: string }) {
  const count = usePending(subjectId)?.length ?? 0
  const { isRunning } = useBuildState(subjectId)
  if (count === 0) return null
  return (
    <Link className="button button-quiet subject-unfinished" to={`/build/${subjectId}`}>
      {isRunning ? `Writing ${countOf(count, 'topic')}. See progress` : `Finish ${countOf(count, 'topic')}`}
    </Link>
  )
}

function DeleteSubject({ subject, noteCount }: { subject: Subject; noteCount: number }) {
  const [isAsking, setIsAsking] = useState(false)
  const [error, setError] = useState('')

  const remove = () => {
    deleteSubject(subject.id).catch((cause: unknown) => {
      console.error('Could not delete subject', cause)
      setError('This subject could not be deleted. Refresh the page and try again.')
    })
  }

  if (!isAsking) {
    return (
      <button type="button" className="quiet-button" onClick={() => setIsAsking(true)}>
        Delete subject
      </button>
    )
  }
  return (
    <div className="subject-delete" role="group" aria-label={`Delete ${subject.name}`}>
      <p>
        Delete {subject.name} and its {countOf(noteCount, 'note')}? This can't be undone.
      </p>
      <button type="button" className="quiet-button" autoFocus onClick={() => setIsAsking(false)}>
        Keep it
      </button>
      <button type="button" className="quiet-button" onClick={remove}>
        Yes, delete
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
