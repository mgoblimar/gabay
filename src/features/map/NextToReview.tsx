import { Link } from 'react-router'
import { isWeakOrOkay } from '../../lib/score'
import { ScoreLabel } from './ScoreLabel'
import type { MapTopic } from './mapTopics'

/** The page's one main button: the weakest topic the student can work on now. */
export function NextToReview({ topics }: { topics: MapTopic[] }) {
  const weak = topics.filter(isWeakOrOkay)
  const next = weak.find(({ dueCount }) => dueCount > 0)

  if (topics.every(({ level }) => level === 'unreviewed')) return <FirstReview topics={topics} />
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

/** Before there is any score. The button stays in this subject and never opens an empty review. */
function FirstReview({ topics }: { topics: MapTopic[] }) {
  const ready = topics.find(({ dueCount }) => dueCount > 0)
  const { note } = ready ?? topics[0]!
  return (
    <div className="map-next">
      <p>
        {ready
          ? 'Review some cards first. Each bubble then shows how much of its topic you know, so the weak ones stand out.'
          : 'There are no scores yet, and no cards for today. Read a topic while you wait.'}
      </p>
      <Link className="button" to={ready ? `/review/${note.id}` : `/note/${note.id}`}>
        {ready ? 'Start reviewing' : `Read ${note.title}`}
      </Link>
    </div>
  )
}
