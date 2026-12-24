import { Link } from 'react-router'
import { usePending } from '../../data/db'
import { countOf } from '../../lib/countOf'
import type { Subject } from '../../lib/types'

/** Says so when a subject has topics that aren't notes yet, so nothing is missing by surprise. */
export function UnwrittenTopics({ subject }: { subject: Subject }) {
  const count = usePending(subject.id)?.length ?? 0
  if (count === 0) return null
  return (
    <p className="export-unwritten">
      Not included: {countOf(count, 'topic')} in {subject.name} {count === 1 ? "isn't" : "aren't"} written yet.{' '}
      <Link to={`/build/${subject.id}`}>See {subject.name}'s progress</Link>
    </p>
  )
}
