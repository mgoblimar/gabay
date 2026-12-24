import { percentOf, type TopicScore } from '../../lib/score'

/** "40% weak", on the highlighter color of its level. The words carry the meaning
    and the color repeats it. */
export function ScoreLabel({ topic }: { topic: TopicScore }) {
  return (
    <span className="score-label" data-level={topic.level}>
      {topic.score === undefined ? 'Not reviewed yet' : `${percentOf(topic.score)}% ${topic.level}`}
    </span>
  )
}
