import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNote } from '../../data/db'
import { useBrowserAi } from '../../lib/ai/browserAi'
import { useSmallDestination } from '../../lib/ai/settings'
import { useAiStarting } from '../../lib/aiStatus'
import { requestWhyMissed } from '../../lib/api'
import type { Card } from '../../lib/types'
import { useTask } from '../settings/useTask'
import { CardText } from './CardText'

/** Compares the student's answer with the paragraph and says where it went wrong.
    The AI needs their answer for that: without it, it only repeats the right one. */
export function WhyMissed({ card, picked }: { card: Card; picked: string | undefined }) {
  const paragraph = useNote(card.noteId)?.paragraphs.find(({ id }) => id === card.paragraphId)
  const destination = useSmallDestination()
  const isLoading = useBrowserAi().phase === 'loading'
  const isAiStarting = useAiStarting()
  const [typed, setTyped] = useState('')
  const { isRunning, done, error, run, cancel } = useTask('This could not be explained. Please try again.')
  const explanation = useRef<HTMLDivElement>(null)
  const chosen = (picked ?? typed).trim()

  // It can grow behind the buttons at the bottom of the page.
  useEffect(() => {
    if (done || error) explanation.current?.scrollIntoView?.({ block: 'nearest' })
  }, [done, error])

  if (!paragraph || !destination) return null // no AI, no button: reviewing works without it

  function explain(event: FormEvent): void {
    event.preventDefault()
    if (!chosen || !paragraph) return
    const { question, code, answer } = card
    void run(async (signal) => (await requestWhyMissed({ question, code, answer, chosen, text: paragraph.text }, { signal })).text)
  }

  return (
    <form className="why-missed" onSubmit={explain}>
      {picked === undefined && (
        <label>
          What did you answer?
          <input value={typed} maxLength={300} autoComplete="off" onChange={(event) => setTyped(event.target.value)} />
        </label>
      )}
      <div className="why-missed-buttons">
        <button type="submit" className="button button-quiet" disabled={isRunning || !chosen}>
          Explain my mistake
        </button>
        {isRunning && (
          <button type="button" className="quiet-button" onClick={cancel}>
            Cancel
          </button>
        )}
      </div>
      <div role="status" ref={explanation} className="why-missed-result">
        {isRunning && <p>{isLoading || isAiStarting ? 'Starting the AI…' : 'Comparing your answer with the note…'}</p>}
        {done && (
          <p className="why-missed-text">
            <CardText text={done} />
          </p>
        )}
        <p className="why-missed-notice">
          {done ? 'Written by AI. If it differs from the note, trust the note.' : `Your answer goes to ${destination}.`}
        </p>
      </div>
      {error && (
        <p role="alert" className="form-problem">
          {error}
        </p>
      )}
    </form>
  )
}
