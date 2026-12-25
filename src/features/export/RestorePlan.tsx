import { useEffect, useRef, useState } from 'react'
import { restoreCopies, useCopies } from '../../data/backup'
import { compareCopies, lastReviewDay, type Backup, type ComparedSubject, type SubjectCopy } from '../../lib/backup'
import { countOf } from '../../lib/countOf'
import { dayName } from '../../lib/formatDay'
import { localDay } from '../../lib/schedule'
import { getBuildState, useBuildState } from '../add-notes/buildState'

type Side = ComparedSubject['suggested']

interface RestorePlanProps {
  backup: Backup
  onClose: () => void
  onDone: (count: number) => void
}

/** What the backup would change. The student decides for each subject that differs. */
export function RestorePlan({ backup, onClose, onDone }: RestorePlanProps) {
  const here = useCopies()
  const [picks, setPicks] = useState<Record<string, Side>>({})
  const [isSaving, setIsSaving] = useState(false)
  const [hasFailed, setHasFailed] = useState(false)
  const plan = useRef<HTMLElement>(null)
  const isLoaded = here !== undefined
  useEffect(() => plan.current?.focus(), [isLoaded])

  if (!here) return null // still loading
  const items = compareCopies(backup.copies, here).map((item) => {
    const { id } = item.saved.subject
    const side: Side = getBuildState(id).isRunning ? 'here' : (picks[id] ?? item.suggested)
    return { ...item, side }
  })
  const toRestore = items.filter(({ state, side }) => state === 'new' || (state === 'different' && side === 'backup'))

  async function restore(): Promise<void> {
    if (isSaving) return
    setIsSaving(true)
    setHasFailed(false)
    try {
      const copies = toRestore.map(({ saved }) => saved).filter(({ subject }) => !getBuildState(subject.id).isRunning)
      await restoreCopies(copies, new Date())
      onDone(copies.length)
    } catch (cause) {
      console.error('Could not restore the backup', cause)
      setHasFailed(true)
      setIsSaving(false)
    }
  }

  return (
    <section ref={plan} tabIndex={-1} className="restore-plan" aria-labelledby="restore-plan">
      <h3 id="restore-plan">Backup from {dayName(localDay(new Date(backup.madeAt)))}</h3>
      <ul>
        {items.map((item) => (
          <li key={item.saved.subject.id}>
            <PlannedSubject item={item} side={item.side} onPick={(side) => setPicks({ ...picks, [item.saved.subject.id]: side })} />
          </li>
        ))}
      </ul>
      {hasFailed && (
        <p className="export-problem" role="alert">
          The backup could not be restored. Nothing was changed. Your browser may be out of space.
        </p>
      )}
      <div className="restore-buttons">
        {toRestore.length > 0 && (
          <button type="button" className="button" disabled={isSaving} onClick={() => void restore()}>
            Restore {countOf(toRestore.length, 'subject')}
          </button>
        )}
        <button type="button" className="button button-quiet" disabled={isSaving} onClick={onClose}>
          {toRestore.length > 0 ? 'Cancel' : 'Close'}
        </button>
      </div>
    </section>
  )
}

interface PlannedSubjectProps {
  item: ComparedSubject
  side: Side
  onPick: (side: Side) => void
}

function PlannedSubject({ item: { saved, here, state }, side, onPick }: PlannedSubjectProps) {
  const { id, name } = saved.subject
  const { isRunning } = useBuildState(id)
  if (state !== 'different' || !here) {
    return (
      <>
        <strong>{name}</strong>
        <p>{state === 'same' ? 'Already here. Nothing to do.' : `Will be added: ${sizeOf(saved)}.`}</p>
      </>
    )
  }
  const chosen = isRunning ? 'here' : side
  return (
    <fieldset>
      <legend>{name}</legend>
      <label>
        <input type="radio" name={`restore-${id}`} checked={chosen === 'here'} onChange={() => onPick('here')} />
        <span>
          Keep what's here <small>{describe(here)}</small>
        </span>
      </label>
      <label>
        <input type="radio" name={`restore-${id}`} checked={chosen === 'backup'} disabled={isRunning} onChange={() => onPick('backup')} />
        <span>
          Use the backup <small>{describe(saved)}</small>
        </span>
      </label>
      {isRunning && <p>Its notes are still being written here. It can be replaced when that is finished.</p>}
      {chosen === 'backup' && <p className="restore-loss">What is here now for this subject will be lost, including your answers.</p>}
    </fieldset>
  )
}

const sizeOf = ({ notes, cards }: SubjectCopy) => `${countOf(notes.length, 'note')} and ${countOf(cards.length, 'card')}`

function describe(copy: SubjectCopy): string {
  const day = lastReviewDay(copy)
  const { examDay } = copy.subject
  return `${sizeOf(copy)}, ${day ? `last reviewed on ${dayName(day)}` : 'never reviewed'}${examDay ? `, exam on ${dayName(examDay)}` : ''}`
}
