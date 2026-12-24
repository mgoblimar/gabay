import { Link } from 'react-router'
import { useAllNotes, useReviews, useSubjects } from '../../data/db'
import { weakestTopics } from '../../lib/score'
import { ScoreLabel } from './ScoreLabel'
import './map.css'

const SHOWN = 3

/** For the home page: what to work on next, from every subject. Shows nothing until a topic is weak. */
export function WeakTopics() {
  const subjects = useSubjects()
  const notes = useAllNotes()
  const reviews = useReviews()
  if (!subjects || !notes || !reviews) return null

  const topics = weakestTopics(notes, reviews, SHOWN)
  if (topics.length === 0) return null
  return (
    <section className="weak-topics" aria-labelledby="weak-topics">
      <h2 id="weak-topics">Weakest topics</h2>
      <ol>
        {topics.map((topic) => (
          <li key={topic.note.id}>
            <Link className="note-link" to={`/note/${topic.note.id}`}>
              {topic.note.title}
            </Link>
            <ScoreLabel topic={topic} />
            <small>{subjects.find(({ id }) => id === topic.note.subjectId)?.name}</small>
          </li>
        ))}
      </ol>
    </section>
  )
}
