import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import './editing.css'

interface EditFormProps {
  /** What is being changed, for screen readers. */
  label: string
  /** Why it can't be saved yet. Only shown after pressing Save. */
  problem: string | undefined
  onSave: () => Promise<void>
  onClose: (isSaved: boolean) => void
  children: ReactNode
}

/** The frame of every correction: the fields, then Save and Cancel. */
export function EditForm({ label, problem, onSave, onClose, children }: EditFormProps) {
  const form = useRef<HTMLFormElement>(null)
  const [hasTried, setHasTried] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const message = (hasTried && problem) || error

  useEffect(() => form.current?.querySelector<HTMLElement>('textarea, input')?.focus(), [])

  async function save(event: FormEvent): Promise<void> {
    event.preventDefault()
    setHasTried(true)
    setError('')
    if (problem || isSaving) return
    setIsSaving(true)
    try {
      await onSave()
    } catch (cause) {
      console.error('Could not save the change', cause)
      setError('This could not be saved. It may have been deleted, or your browser may be out of space.')
      setIsSaving(false)
      return
    }
    onClose(true)
  }

  return (
    <form ref={form} className="edit-form" aria-label={label} onSubmit={(event) => void save(event)}>
      {children}
      {message && (
        <p className="form-problem" role="alert">
          {message}
        </p>
      )}
      <div className="edit-buttons">
        <button type="submit" className="button">
          Save
        </button>
        <button type="button" className="button button-quiet" onClick={() => onClose(false)}>
          Cancel
        </button>
      </div>
    </form>
  )
}

interface TextFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  isCode?: boolean
  hint?: string
}

/** A box that grows with its text. */
export function TextField({ label, value, onChange, isCode = false, hint }: TextFieldProps) {
  return (
    <div className="edit-field">
      <label>
        {label}
        <textarea rows={2} className={isCode ? 'edit-code' : undefined} spellCheck={!isCode} value={value} onChange={(event) => onChange(event.target.value)} />
      </label>
      {hint && <p className="edit-hint">{hint}</p>}
    </div>
  )
}
