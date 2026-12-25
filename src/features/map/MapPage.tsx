import { useEffect } from 'react'
import { Link, useParams } from 'react-router'
import { useAllNotes, useCards, useReviews, useSubjects } from '../../data/db'
import { countOf } from '../../lib/countOf'
import { examDaysOf, localDay } from '../../lib/schedule'
import type { Card, Note, Review, Subject } from '../../lib/types'
import { MapLegend } from './MapLegend'
import { mapTopics } from './mapTopics'
import { NextToReview } from './NextToReview'
import { TopicList } from './TopicList'
import { TopicMap } from './TopicMap'
import './map.css'

/** One subject at a time, because links never cross subjects. */
export function MapPage() {
  const { subjectId } = useParams()
  const subjects = useSubjects()
  const notes = useAllNotes()
  const reviews = useReviews()
  const cards = useCards()

  useEffect(() => {
    document.title = 'Map · Gabay'
  }, [])

  if (!subjects || !notes || !reviews || !cards) return null // still loading
  if (subjects.length === 0) return <EmptyVault />

  const openId = subjectId ?? lastReviewed(reviews) ?? subjects[0]!.id
  const subject = subjects.find(({ id }) => id === openId)
  return (
    <div className="map">
      <header className="map-head">
        <h1>{subject ? `Map of ${subject.name}` : "This subject isn't here"}</h1>
        {!subject && <p>It may have been deleted. Choose another subject.</p>}
        {(subjects.length > 1 || !subject) && <SubjectSwitch subjects={subjects} openId={openId} />}
      </header>
      {subject && <SubjectMap key={subject.id} subject={subject} notes={notes} reviews={reviews} cards={cards} />}
    </div>
  )
}

const lastReviewed = (reviews: Review[]) => reviews.toSorted((a, b) => b.reviewedAt - a.reviewedAt)[0]?.subjectId

/** Links instead of buttons, so the open subject is in the address and Back works. */
function SubjectSwitch({ subjects, openId }: { subjects: Subject[]; openId: string }) {
  return (
    <nav className="map-subjects" aria-label="Subjects">
      {subjects.map(({ id, name }) => (
        <Link key={id} to={`/map/${id}`} aria-current={id === openId ? 'page' : undefined}>
          {name}
        </Link>
      ))}
    </nav>
  )
}

interface SubjectMapProps {
  subject: Subject
  notes: Note[]
  reviews: Review[]
  cards: Card[]
}

function SubjectMap({ subject, notes, reviews, cards }: SubjectMapProps) {
  const own = notes.filter((note) => note.subjectId === subject.id)
  if (own.length === 0) {
    return (
      <p>
        {subject.name} has no finished topics yet. <Link to={`/build/${subject.id}`}>See its progress</Link>
      </p>
    )
  }

  const today = localDay(new Date())
  const topics = mapTopics(own, reviews, cards, today, examDaysOf([subject]))
  const dueCount = topics.reduce((sum, topic) => sum + topic.dueCount, 0)
  return (
    <>
      <NextToReview topics={topics} />
      {dueCount > 0 && (
        <Link className="button button-quiet map-review-all" to={`/review/subject/${subject.id}`}>
          Review this subject ({countOf(dueCount, 'card')})
        </Link>
      )}
      <div className="map-body">
        <div>
          <MapLegend />
          <TopicMap notes={own} topics={topics} />
        </div>
        <TopicList topics={topics} today={today} />
      </div>
    </>
  )
}

function EmptyVault() {
  return (
    <div className="map">
      <h1>No topics to map yet</h1>
      <p>The map shows your topics and how well you know each one.</p>
      <Link className="button" to="/add">
        Add notes
      </Link>
    </div>
  )
}
