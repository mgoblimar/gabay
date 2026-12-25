import { MIN_ANSWERS, type ScoreLevel } from '../../lib/score'

const LEVELS: { level: ScoreLevel; meaning: string }[] = [
  { level: 'weak', meaning: 'Weak, under 50% Good' },
  { level: 'okay', meaning: 'Okay, 50 to 79%' },
  { level: 'strong', meaning: 'Strong, 80% and up' },
  { level: 'unreviewed', meaning: 'No score yet' },
]

export function MapLegend() {
  return (
    <div className="map-legend">
      <ul aria-label="What the colors mean">
        {LEVELS.map(({ level, meaning }) => (
          <li key={level} data-level={level}>
            {meaning}
          </li>
        ))}
      </ul>
      <p>
        The percentage is how often you answered Good in your last 10 answers. A topic gets its score after {MIN_ANSWERS} answers.
        Misread and careless misses don't count. Bigger bubbles matter more. A line means one note links to the other.
      </p>
    </div>
  )
}
