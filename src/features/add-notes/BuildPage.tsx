import { useEffect } from 'react'
import { Link, useParams } from 'react-router'
import { useCardsOf, useNotes, usePending, useSubjects } from '../../data/db'
import { useAiStarting } from '../../lib/aiStatus'
import { countOf } from '../../lib/countOf'
import { sortNotes } from '../../lib/sortNotes'
import type { Note, PendingTopic } from '../../lib/types'
import { useBuildState } from './buildState'
import { runPending } from './buildVault'
import { useCardMaking } from './cardMaking'
import { UnusedPagesList } from './UnusedPagesList'
import './add-notes.css'

/** Shows a build as it happens. It reads from storage, so the student can
    leave, refresh or come back later. */
export function BuildPage() {
  const { subjectId = '' } = useParams()
  const subjects = useSubjects()
  const notes = useNotes(subjectId)
  const pending = usePending(subjectId)
  const { isRunning, error } = useBuildState(subjectId)
  const isAiStarting = useAiStarting()
  const subject = subjects?.find((candidate) => candidate.id === subjectId)

  useEffect(() => {
    document.title = 'Building your vault · Gabay'
  }, [])

  if (!subjects || !notes || !pending) return null // still loading
  if (!subject) {
    return (
      <div className="add-notes">
        <h1>This subject isn't here</h1>
        <p>
          It may have been deleted. <Link to="/">Back to your vault</Link>
        </p>
      </div>
    )
  }

  const ready = sortNotes(notes)
  // A broken save also lands in the build state, which the page shows.
  const finish = () => void runPending(subjectId).catch(() => undefined)

  return (
    <div className="add-notes">
      <p className="build-subject">{subject.name}</p>
      <h1>{headingFor(pending.length, isRunning)}</h1>
      <p className="add-intro" role="status" aria-live="polite">
        {ready.length} of {countOf(ready.length + pending.length, 'note')} ready.
        {isRunning && pending.length === 0 && ' Making the last cards.'}
        {isRunning && isAiStarting && ' Starting the AI. This can take a few minutes.'}
      </p>
      {isRunning && <p>You can read finished notes while the rest are written. Keep this tab open.</p>}
      {error && (
        <p className="form-problem" role="alert">
          {error}
        </p>
      )}
      {!isRunning && pending.length > 0 && (
        <button type="button" className="button" onClick={finish}>
          Finish {countOf(pending.length, 'topic')}
        </button>
      )}
      {pending.length === 0 && ready[0] && (
        <Link className="button" to={`/note/${ready[0].id}`}>
          Start with {ready[0].title}
        </Link>
      )}
      <ul className="build-list">
        {pending.map((item) => (
          <PendingRow key={item.id} item={item} isRunning={isRunning} onRetry={finish} />
        ))}
        {ready.map((note) => (
          <ReadyRow key={note.id} note={note} />
        ))}
      </ul>
      {pending.length === 0 && ready.length > 0 && <UnusedPagesList subjectId={subjectId} notes={ready} />}
    </div>
  )
}

function headingFor(left: number, isRunning: boolean): string {
  if (left === 0) return 'Your notes are ready'
  return isRunning ? 'Writing your notes' : 'Some topics are not finished'
}

function ReadyRow({ note }: { note: Note }) {
  const cardCount = useCardsOf(note.id)?.length ?? 0
  const { isMaking, error } = useCardMaking(note.id)
  const status = isMaking ? 'Making cards' : error ? 'No cards yet. Open the note to make them.' : 'Ready'
  return (
    <li>
      <Link className="note-link" to={`/note/${note.id}`}>
        {note.title}
      </Link>
      <span>{cardCount > 0 ? countOf(cardCount, 'card') : status}</span>
    </li>
  )
}

function PendingRow({ item, isRunning, onRetry }: { item: PendingTopic; isRunning: boolean; onRetry: () => void }) {
  if (item.status === 'failed') {
    return (
      <li className="build-failed">
        <strong>{item.topic.title}</strong>
        <button type="button" className="quiet-button" aria-label={`Retry ${item.topic.title}`} onClick={onRetry}>
          Retry
        </button>
        <p>{item.error}</p>
      </li>
    )
  }
  return (
    <li>
      <strong>{item.topic.title}</strong>
      <span>{isRunning ? 'Being written' : 'Not started'}</span>
    </li>
  )
}
