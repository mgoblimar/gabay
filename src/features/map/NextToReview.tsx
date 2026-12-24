import { Link } from 'react-router'
import { isWeakOrOkay } from '../../lib/score'
import { ScoreLabel } from './ScoreLabel'
import type { MapTopic } from './mapTopics'

/** The page's one main button: the weakest topic the student can work on now. */
export function NextToReview({ topics }: { topics: MapTopic[] }) {
  const weak = topics.filter(isWeakOrOkay)
  const next = weak.find(({ dueCount }) => dueCount > 0)

  if (topics.every(({ level }) => level === 'unreviewed')) {
    return (
      <div className="map-next">
        <p>Review some cards first. Each bubble then shows how much of its topic you know, so the weak ones stand out.</p>
        <Link className="button" to="/review">
          Start reviewing
        </Link>
      </div>
    )
  }
  if (!weak[0]) return <p className="map-next">No weak topics right now. Every topic you reviewed is at 80% or more.</p>
  if (!next) {
    return (
      <div className="map-next">
        <p>Your weak topics have no cards for today. Read the weakest one again while you wait.</p>
        <Link className="button" to={`/note/${weak[0].note.id}`}>
          Read {weak[0].note.title}
        </Link>
      </div>
    )
  }
  return (
    <div className="map-next">
      <p>
        {next === weak[0] ? 'Your weakest topic is' : 'Your weakest topic with cards today is'} <strong>{next.note.title}</strong>{' '}
        <ScoreLabel topic={next} />
      </p>
      <Link className="button" to={`/review/${next.note.id}`}>
        Review these
      </Link>
    </div>
  )
}
