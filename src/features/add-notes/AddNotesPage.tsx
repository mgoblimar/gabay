import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { useSubjects } from '../../data/db'
import { useAiStarting } from '../../lib/aiStatus'
import { startBuild } from './buildVault'
import { missingSteps, toSource, type DraftSource } from './draftSource'
import { SourceList } from './SourceList'
import { SourcePicker } from './SourcePicker'
import { NEW_SUBJECT, SubjectFields } from './SubjectFields'
import './add-notes.css'

export function AddNotesPage() {
  const subjects = useSubjects() ?? []
  const navigate = useNavigate()
  const [sources, setSources] = useState<DraftSource[]>([])
  const [subject, setSubject] = useState(NEW_SUBJECT)
  const [hasPermission, setHasPermission] = useState(false)
  const [isBuilding, setIsBuilding] = useState(false)
  const [error, setError] = useState('')
  const missing = missingSteps({ sources, name: subject.name, mode: subject.mode, hasPermission })

  useEffect(() => {
    document.title = 'Add notes · Gabay'
  }, [])

  const build = async (event: FormEvent) => {
    event.preventDefault()
    if (missing.length > 0 || !subject.mode || isBuilding) return
    const id = subject.existingId || crypto.randomUUID()
    setIsBuilding(true)
    setError('')
    try {
      await startBuild({
        subject: { id, name: subject.name.trim(), mode: subject.mode, examFormat: subject.examFormat.trim() },
        sources: sources.map((source) => toSource(source, id)),
        onSaved: () => void navigate(`/build/${id}`),
      })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Something went wrong. Please try again.')
    } finally {
      setIsBuilding(false)
    }
  }

  return (
    <form className="add-notes" onSubmit={(event) => void build(event)}>
      <h1>Add notes</h1>
      <p className="add-intro">Give Gabay your lecture files. It finds the topics and writes a linked note for each one.</p>

      <fieldset className="form-step" disabled={isBuilding}>
        <legend>Your files</legend>
        <SourcePicker onAdd={(source) => setSources((all) => [...all, source])} />
        <SourceList sources={sources} onChange={setSources} />
      </fieldset>

      <fieldset className="form-step" disabled={isBuilding}>
        <legend>Your subject</legend>
        <SubjectFields draft={subject} subjects={subjects} onChange={setSubject} />
      </fieldset>

      <label className="permission">
        <input
          type="checkbox"
          checked={hasPermission}
          disabled={isBuilding}
          onChange={(event) => setHasPermission(event.target.checked)}
        />
        The text of these files is sent to Gabay's AI server to write your notes. I'm allowed to use these materials this way.
      </label>

      {error && (
        <p className="form-problem" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="button" disabled={missing.length > 0 || isBuilding} aria-describedby="build-help">
        {isBuilding ? 'Finding your topics…' : 'Build my vault'}
      </button>
      <BuildHelp missing={missing} isBuilding={isBuilding} />
    </form>
  )
}

function BuildHelp({ missing, isBuilding }: { missing: string[]; isBuilding: boolean }) {
  const isAiStarting = useAiStarting()
  const waiting = isAiStarting
    ? 'Starting the AI. This can take a few minutes. Keep this page open.'
    : 'Reading everything once to find the topics. Keep this page open.'
  return (
    <p id="build-help" className="build-help" role="status">
      {isBuilding ? waiting : missing.length > 0 && `Still needed: ${missing.join(', ')}.`}
    </p>
  )
}
