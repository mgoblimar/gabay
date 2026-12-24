import { Link } from 'react-router'
import { countOf } from '../../lib/countOf'
import { formatDay } from '../../lib/formatDay'
import { isWeakOrOkay } from '../../lib/score'
import type { Day } from '../../lib/types'
import { ScoreLabel } from './ScoreLabel'
import type { MapTopic } from './mapTopics'

/** Everything the map shows, in words and in order. */
export function TopicList({ topics, today }: { topics: MapTopic[]; today: Day }) {
  return (
    <section className="topic-list" aria-labelledby="topic-list">
      <h2 id="topic-list">Topics, weakest first</h2>
      <ol>
        {topics.map((topic) => (
          <li key={topic.note.id}>
            <Link className="note-link" to={`/note/${topic.note.id}`}>
              {topic.note.title}
            </Link>
            <ScoreLabel topic={topic} />
            {isWeakOrOkay(topic) && <NextStep topic={topic} today={today} />}
            {topic.linkedWith.length > 0 && <span className="visually-hidden">Linked with {topic.linkedWith.join(', ')}</span>}
          </li>
        ))}
      </ol>
    </section>
  )
}

/** A link to an empty review would be a dead end, so the row says when the cards return. */
function NextStep({ topic, today }: { topic: MapTopic; today: Day }) {
  if (topic.dueCount > 0) {
    return (
      <Link className="topic-review" to={`/review/${topic.note.id}`}>
        Review {countOf(topic.dueCount, 'card')} <span className="visually-hidden">of {topic.note.title}</span>
      </Link>
    )
  }
  return topic.nextDay ? <small>Cards come back {formatDay(topic.nextDay, today)}</small> : null
}
