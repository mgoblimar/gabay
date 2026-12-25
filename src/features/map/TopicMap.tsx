import { useMemo } from 'react'
import { Link } from 'react-router'
import { percentOf, type TopicScore } from '../../lib/score'
import type { Note } from '../../lib/types'
import { layoutMap, type Bubble } from './layoutMap'
import { useWidth } from './useWidth'
import { wrapTitle } from './wrapTitle'

const LINE_HEIGHT = 17
/** The widest a letter usually is at this text size (14 px in map.css). */
const LETTER_WIDTH = 8
/** Half the height of a full bubble: three lines of title and one of score. */
const HALF_TEXT = 2 * LINE_HEIGHT

interface TopicMapProps {
  notes: Note[]
  topics: TopicScore[]
}

/** The drawing. Screen readers and the Tab key skip it, because the list next to it
    says the same things in order, without 20 extra stops. */
export function TopicMap({ notes, topics }: TopicMapProps) {
  const { ref, width } = useWidth()
  const layout = useMemo(() => (width > 0 ? layoutMap(notes, width) : undefined), [notes, width])

  return (
    <div ref={ref} className="topic-map">
      {layout && (
        <svg width={width} height={layout.height} aria-hidden="true">
          {layout.lines.map(({ from, to }) => (
            <line key={`${from.note.id} ${to.note.id}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
          ))}
          {layout.bubbles.map((bubble) => (
            <TopicBubble key={bubble.note.id} bubble={bubble} topic={topics.find(({ note }) => note.id === bubble.note.id)} />
          ))}
        </svg>
      )}
    </div>
  )
}

function TopicBubble({ bubble: { note, radius, x, y }, topic }: { bubble: Bubble; topic: TopicScore | undefined }) {
  const lines = wrapTitle(note.title, lettersIn(radius))
  const firstLine = y - (lines.length * LINE_HEIGHT) / 2
  return (
    <Link className="bubble" to={`/note/${note.id}`} tabIndex={-1} data-level={topic?.level}>
      <title>{note.title}</title>
      <circle cx={x} cy={y} r={radius} />
      {lines.map((line, i) => (
        <text key={i} className="bubble-title" x={x} y={firstLine + i * LINE_HEIGHT}>
          {line}
        </text>
      ))}
      <text x={x} y={firstLine + lines.length * LINE_HEIGHT}>
        {topic?.score === undefined ? 'No score' : `${percentOf(topic.score)}% Good`}
      </text>
    </Link>
  )
}

/** How many letters fit across the circle where the text block begins (Pythagoras). */
const lettersIn = (radius: number) => Math.floor((2 * Math.sqrt(radius ** 2 - HALF_TEXT ** 2)) / LETTER_WIDTH)
