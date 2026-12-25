import { useState } from 'react'
import { useBrowserAi } from '../../lib/ai/browserAi'
import { useSmallDestination } from '../../lib/ai/settings'
import { useAiStarting } from '../../lib/aiStatus'
import { useTask } from '../settings/useTask'
import type { PastedText } from './formStore'
import { MAX_NOTES_CHARS, tidyNotes } from './tidyNotes'

interface PasteBoxProps {
  pasted: PastedText
  onChange: (changes: Partial<PastedText>) => void
  onAdd: (name: string, text: string) => void
  onClose: () => void
}

/** Paste notes, and let the small AI tidy them first. Nothing is added to the
    vault until the student has seen the tidied text. */
export function PasteBox({ pasted, onChange, onAdd, onClose }: PasteBoxProps) {
  const { name, text, original } = pasted
  const [part, setPart] = useState('')
  const { isRunning, done, error, run, cancel } = useTask('Your notes could not be tidied. Please try again.')
  const destination = useSmallDestination()
  const isLoading = useBrowserAi().phase === 'loading'
  const isAiStarting = useAiStarting()
  const isTooLong = text.length > MAX_NOTES_CHARS

  const tidy = () =>
    run(async (signal) => {
      const tidied = await tidyNotes(text, { signal, onPart: (number, total) => setPart(total > 1 ? ` Part ${number} of ${total}.` : '') })
      signal.throwIfAborted()
      onChange({ original: text, text: tidied.text })
      return tidied.kept > 0 ? `${KEPT} ${CHECK}` : CHECK
    })

  return (
    <div className="paste-box">
      <label>
        Name for this text
        <input value={name} placeholder="Pasted notes" autoFocus={text === ''} onChange={(event) => onChange({ name: event.target.value })} />
      </label>
      <label>
        Text
        <textarea rows={8} value={text} readOnly={isRunning} onChange={(event) => onChange({ text: event.target.value })} />
      </label>
      {destination && (
        <div className="tidy">
          <div className="form-row">
            {original === undefined ? (
              <button type="button" className="button button-quiet" disabled={isRunning || isTooLong || text.trim() === ''} onClick={() => void tidy()}>
                Tidy my notes
              </button>
            ) : (
              <button
                type="button"
                className="button button-quiet"
                onClick={() => onChange({ text: original, original: undefined })}
              >
                Put my text back
              </button>
            )}
            {isRunning && (
              <button type="button" className="quiet-button" onClick={cancel}>
                Stop
              </button>
            )}
          </div>
          <p role="status">
            {isRunning
              ? `${isLoading || isAiStarting ? 'Starting the AI…' : 'Tidying your notes…'}${part}`
              : original !== undefined
                ? (done ?? CHECK)
                : isTooLong
                  ? 'To tidy this, paste up to about 2,000 words at a time.'
                  : `Puts each fact on its own line and fixes typos. The text goes to ${destination}.`}
          </p>
          {error && (
            <p className="form-problem" role="alert">
              {error}
            </p>
          )}
          {original !== undefined && (
            <details>
              <summary>Compare with what you pasted</summary>
              <p className="tidy-original">{original}</p>
            </details>
          )}
        </div>
      )}
      <div className="form-row">
        <button
          type="button"
          className="button button-quiet"
          disabled={isRunning || text.trim() === ''}
          onClick={() => {
            onAdd(name.trim() || 'Pasted notes', text)
            onClose()
          }}
        >
          Add this text
        </button>
        <button type="button" className="quiet-button" onClick={onClose}>
          Cancel
        </button>
      </div>
    </div>
  )
}

const CHECK = 'Tidied by AI. Check it before you add it. You can still edit it above.'
const KEPT = 'Some parts stayed as you wrote them, because they look like code or the AI might have changed a fact.'
