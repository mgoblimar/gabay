import type { CourseMode } from '../../lib/schemas'
import type { Subject } from '../../lib/types'

export interface SubjectDraft {
  /** Set when adding to a subject that already exists. */
  existingId: string
  name: string
  mode: CourseMode | undefined
  examFormat: string
  /** Empty when there is none. An existing subject's date is changed on the home page. */
  examDay: string
}

export const NEW_SUBJECT: SubjectDraft = { existingId: '', name: '', mode: undefined, examFormat: '', examDay: '' }

const MODES: { value: CourseMode; label: string }[] = [
  { value: 'cs', label: 'Computer Science' },
  { value: 'nursing', label: 'Nursing' },
  { value: 'other', label: 'Other course' },
]

interface SubjectFieldsProps {
  draft: SubjectDraft
  subjects: Subject[]
  onChange: (draft: SubjectDraft) => void
}

export function SubjectFields({ draft, subjects, onChange }: SubjectFieldsProps) {
  const choose = (id: string) => {
    const subject = subjects.find((candidate) => candidate.id === id)
    onChange(subject ? { existingId: id, name: subject.name, mode: subject.mode, examFormat: subject.examFormat, examDay: '' } : NEW_SUBJECT)
  }

  return (
    <>
      {subjects.length > 0 && (
        <label>
          Add to
          <select value={draft.existingId} onChange={(event) => choose(event.target.value)}>
            <option value="">A new subject</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {!draft.existingId && (
        <label>
          Subject name
          <input value={draft.name} maxLength={80} onChange={(event) => onChange({ ...draft, name: event.target.value })} />
        </label>
      )}
      <fieldset className="mode-choice" disabled={draft.existingId !== ''}>
        <legend>Course</legend>
        {MODES.map(({ value, label }) => (
          <label key={value}>
            <input type="radio" name="mode" checked={draft.mode === value} onChange={() => onChange({ ...draft, mode: value })} />
            {label}
          </label>
        ))}
      </fieldset>
      {!draft.existingId && (
        <label>
          <span>
            When is the exam? <small>(optional, so every card comes back before it)</small>
          </span>
          <input type="date" value={draft.examDay} onChange={(event) => onChange({ ...draft, examDay: event.target.value })} />
        </label>
      )}
      <label>
        <span>
          What is the exam like? <small>(optional)</small>
        </span>
        <input
          value={draft.examFormat}
          maxLength={500}
          placeholder="Mostly essay, problem solving, multiple choice"
          onChange={(event) => onChange({ ...draft, examFormat: event.target.value })}
        />
      </label>
    </>
  )
}
