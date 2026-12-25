import { useState, type FormEvent } from 'react'
import { useBigDestination } from '../../lib/ai/settings'
import { useAiStarting } from '../../lib/aiStatus'
import { countOf } from '../../lib/countOf'
import { MAX_CHECK_CHARS } from '../../lib/schemas'
import type { Note } from '../../lib/types'
import { CardText } from '../review/CardText'
import { NeedsBiggerAi } from '../settings/NeedsBiggerAi'
import { useTask } from '../settings/useTask'
import { checkLine, linesOf, problemWithLines, type CheckedLine } from './checkLines'
import './check-memory.css'

/** "Check what you remember": the student writes facts from memory, and the AI
    shows which ones may not match the note, next to the note's own line. */
export function CheckMemory({ note }: { note: Note }) {
  const destination = useBigDestination()
  const isAiStarting = useAiStarting()
  const [written, setWritten] = useState('')
  const [checked, setChecked] = useState<CheckedLine[]>([])
  const [progress, setProgress] = useState('')
  const { isRunning, done, error, run, cancel } = useTask('Your lines could not be checked. Please try again.')
  const text = proseOf(note)
  const lines = linesOf(written)
  const problem = problemWithLines(lines)

  if (!text) return null // only code: there is nothing to compare with

  function check(event: FormEvent): void {
    event.preventDefault()
    if (lines.length === 0 || problem) return
    setChecked([])
    void run(async (signal) => {
      const results: CheckedLine[] = []
      for (const [index, line] of lines.entries()) {
        setProgress(`Checking ${index + 1} of ${lines.length}…`)
        results.push(await checkLine(line, text, signal))
        signal.throwIfAborted()
        setChecked([...results])
      }
      return summaryOf(results)
    })
  }

  return (
    <section className="note-cards check-memory" aria-labelledby="check-memory">
      <h2 id="check-memory">Check what you remember</h2>
      {!destination ? (
        <NeedsBiggerAi what="Checking what you remember" />
      ) : text.length > MAX_CHECK_CHARS ? (
        <p>This note is too long for the AI to check at once.</p>
      ) : (
        <form onSubmit={check}>
          <label>
            Without looking, write what you remember. One fact per line.
            <textarea rows={4} value={written} readOnly={isRunning} onChange={(event) => setWritten(event.target.value)} />
          </label>
          <div className="check-memory-buttons">
            <button type="submit" className="button button-quiet" disabled={isRunning || lines.length === 0 || problem !== undefined}>
              Check my facts
            </button>
            {isRunning && (
              <button type="button" className="quiet-button" onClick={cancel}>
                Stop
              </button>
            )}
          </div>
          <p role="status" className="check-memory-notice">
            {isRunning
              ? isAiStarting
                ? 'Starting the AI. This can take a few minutes.'
                : progress
              : (problem ?? done ?? `Your lines and this note go to ${destination}. They are not saved.`)}
          </p>
          {error && (
            <p role="alert" className="form-problem">
              {error}
            </p>
          )}
        </form>
      )}
      {checked.length > 0 && <Results checked={checked} />}
    </section>
  )
}

const LABELS: Record<CheckedLine['verdict'], string> = {
  different: 'This may not match your note',
  same: 'No difference found',
  none: 'Not found in this note',
  unsure: 'The AI is not sure. Compare it with the note yourself.',
}

function Results({ checked }: { checked: CheckedLine[] }) {
  return (
    <>
      <ol className="check-memory-results" aria-label="Your facts">
        {checked.map(({ said, verdict, quote, compare }, index) => (
          <li key={index} data-verdict={verdict}>
            <p className="check-memory-said">{said}</p>
            <p className="check-memory-label">{LABELS[verdict]}</p>
            {(verdict === 'different' || verdict === 'unsure') && quote && (
              <p>
                Your note says: <mark>{quote}</mark>
              </p>
            )}
            {verdict === 'different' && (
              <p className="check-memory-compare">
                <CardText text={compare} />
              </p>
            )}
          </li>
        ))}
      </ol>
      <p className="check-memory-notice">Checked by AI, which can miss mistakes. If it differs from the note, trust the note.</p>
    </>
  )
}

function summaryOf(checked: CheckedLine[]): string {
  const different = checked.filter(({ verdict }) => verdict === 'different').length
  return `Checked ${countOf(checked.length, 'fact')}. ${different === 0 ? 'No clear differences found.' : `${different} may not match your note.`}`
}

/** Code is left out: a remembered fact is about the words. */
const proseOf = (note: Note) =>
  note.paragraphs
    .filter(({ isCode }) => !isCode)
    .map(({ text }) => text)
    .join('\n')
    .trim()
