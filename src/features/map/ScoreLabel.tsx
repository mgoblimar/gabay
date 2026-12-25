import { scoreText, type TopicScore } from '../../lib/score'

/** "Weak: 40% Good", on the highlighter color of its level. The words carry the meaning
    and the color repeats it. */
export function ScoreLabel({ topic }: { topic: TopicScore }) {
  return (
    <span className="score-label" data-level={topic.level}>
      {scoreText(topic)}
    </span>
  )
}
