import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { useSubjects } from '../../data/db'
import { useBigDestination } from '../../lib/ai/settings'
import { useAiStarting } from '../../lib/aiStatus'
import { isExamOver, localDay } from '../../lib/schedule'
import { NeedsBiggerAi } from '../settings/NeedsBiggerAi'
import { missingSteps, toSource } from './draftSource'
import { changeForm, changeSources, clearForm, useAddNotesDraft } from './formStore'
import { SourceList } from './SourceList'
import { SourcePicker } from './SourcePicker'
import { NEW_SUBJECT, SubjectFields } from './SubjectFields'
import { leaveForm, startSearch, useTopicSearches } from './topicSearch'
import './add-notes.css'

export function AddNotesPage() {
  const loadedSubjects = useSubjects()
  const subjects = loadedSubjects ?? []
  const navigate = useNavigate()
  const { sources, subject, reading, allowedFor } = useAddNotesDraft()
  const [searchId, setSearchId] = useState('')
  const search = useTopicSearches().find((candidate) => candidate.id === searchId)
  const isBuilding = search?.status === 'finding'
  const isFound = search?.status === 'found'
  const builtId = search?.input.subject.id
  const destination = useBigDestination()
  const receiver = destination || 'an AI'
  const hasPermission = allowedFor === receiver
  const missing = missingSteps({ sources, name: subject.name, mode: subject.mode, isExamOver: isExamOver(subject.examDay || undefined, localDay(new Date())), hasPermission, isReading: reading > 0 })
  const isSubjectGone = loadedSubjects !== undefined && subject.existingId !== '' && !loadedSubjects.some(({ id }) => id === subject.existingId)

  useEffect(() => {
    document.title = 'Add notes · Gabay'
  }, [])

  useEffect(() => {
    if (isFound) void navigate(`/build/${builtId}`)
  }, [isFound, builtId, navigate])

  useEffect(
    () => () => {
      if (leaveForm(searchId)) clearForm()
    },
    [searchId],
  )

  // It was deleted while the student was on another page.
  useEffect(() => {
    if (isSubjectGone) changeForm(() => ({ subject: NEW_SUBJECT }))
  }, [isSubjectGone])

  const build = (event: FormEvent) => {
    event.preventDefault()
    if (missing.length > 0 || !subject.mode || isBuilding) return
    const id = subject.existingId || crypto.randomUUID()
    setSearchId(
      startSearch({
        subject: {
          id,
          name: subject.name.trim(),
          mode: subject.mode,
          examFormat: subject.examFormat.trim(),
          ...(subject.examDay && { examDay: subject.examDay }),
        },
        sources: sources.map((source) => toSource(source, id)),
      }),
    )
  }

  return (
    <form className="add-notes" onSubmit={build}>
      <h1>Add notes</h1>
      <p className="add-intro">Give Gabay your lecture files. It finds the topics and writes a linked note for each one.</p>
      {!destination && <NeedsBiggerAi what="Writing notes from your files" />}

      <fieldset className="form-step" disabled={isBuilding}>
        <legend>Your files</legend>
        <SourcePicker onAdd={(source) => changeSources((all) => [...all, source])} />
        <SourceList sources={sources} onChange={changeSources} />
      </fieldset>

      <fieldset className="form-step" disabled={isBuilding}>
        <legend>Your subject</legend>
        <SubjectFields draft={subject} subjects={subjects} onChange={(next) => changeForm(() => ({ subject: next }))} />
      </fieldset>

      <label className="permission">
        <input
          type="checkbox"
          checked={hasPermission}
          disabled={isBuilding}
          onChange={(event) => {
            const isAllowed = event.target.checked
            changeForm(() => ({ allowedFor: isAllowed ? receiver : undefined }))
          }}
        />
        The text of these files is sent to {receiver} to write your notes. I'm allowed to use these materials this way.
      </label>

      {search?.error && (
        <p className="form-problem" role="alert">
          {search.error}
        </p>
      )}
      <button type="submit" className="button" disabled={missing.length > 0 || isBuilding || !destination} aria-describedby="build-help">
        {isBuilding ? 'Finding your topics…' : 'Build my vault'}
      </button>
      <BuildHelp missing={missing} isBuilding={isBuilding} />
    </form>
  )
}

function BuildHelp({ missing, isBuilding }: { missing: string[]; isBuilding: boolean }) {
  const isAiStarting = useAiStarting()
  const waiting = isAiStarting
    ? 'Starting the AI. This can take a few minutes. Keep this tab open.'
    : 'Reading everything once to find the topics. Keep this tab open.'
  return (
    <p id="build-help" className="build-help" role="status">
      {isBuilding ? waiting : missing.length > 0 && `Still needed: ${missing.join(', ')}.`}
    </p>
  )
}
