import { useState } from 'react'
import { editNote } from '../../data/db'
import type { KeyTerm } from '../../lib/schemas'
import type { Note } from '../../lib/types'
import { EditForm, TextField } from '../editing/EditForm'

interface EditorProps {
  note: Note
  onClose: () => void
}

export function EditSummary({ note, onClose }: EditorProps) {
  const [summary, setSummary] = useState(note.summary)
  return (
    <EditForm
      label="Edit summary"
      problem={summary.trim() ? undefined : "The summary can't be empty."}
      onSave={() => editNote(note.id, { summary: summary.trim() })}
      onClose={onClose}
    >
      <TextField label="Summary" value={summary} onChange={setSummary} />
    </EditForm>
  )
}

export function EditKeyTerms({ note, onClose }: EditorProps) {
  const [terms, setTerms] = useState(note.keyTerms)
  const change = (index: number, changes: Partial<KeyTerm>) => setTerms((all) => all.with(index, { ...all[index]!, ...changes }))
  const trimmed = terms.map(({ term, meaning }) => ({ term: term.trim(), meaning: meaning.trim() }))
  const halfEmpty = trimmed.findIndex(({ term, meaning }) => !term !== !meaning)
  return (
    <EditForm
      label="Edit key terms"
      problem={halfEmpty === -1 ? undefined : `Term ${halfEmpty + 1} needs both a term and a meaning. Clear both to remove it.`}
      onSave={() => editNote(note.id, { keyTerms: trimmed.filter(({ term }) => term) })}
      onClose={onClose}
    >
      {terms.map(({ term, meaning }, index) => (
        <div key={index} className="edit-term">
          <TextField label={`Term ${index + 1}`} value={term} onChange={(value) => change(index, { term: value })} />
          <TextField label={`Meaning ${index + 1}`} value={meaning} onChange={(value) => change(index, { meaning: value })} />
        </div>
      ))}
    </EditForm>
  )
}
