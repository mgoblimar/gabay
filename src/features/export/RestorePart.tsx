import { useRef, useState } from 'react'
import { BackupProblem, readBackup, type Backup } from '../../lib/backup'
import { countOf } from '../../lib/countOf'
import { RestorePlan } from './RestorePlan'

/** Far more than a whole degree's notes. Larger files would freeze the page. */
const MAX_MB = 200

type Step = { name: 'waiting' | 'reading' } | { name: 'problem'; text: string } | { name: 'chosen'; backup: Backup } | { name: 'done'; count: number }

/** Choose a file, see what is in it, then decide. */
export function RestorePart() {
  const [step, setStep] = useState<Step>({ name: 'waiting' })
  const input = useRef<HTMLInputElement>(null)

  async function read(file: File | undefined): Promise<void> {
    if (!file) return
    if (file.size > MAX_MB * 1024 * 1024) return setStep({ name: 'problem', text: `This file is larger than ${MAX_MB} MB, so it isn't a Gabay backup.` })
    setStep({ name: 'reading' })
    try {
      setStep({ name: 'chosen', backup: readBackup(await file.text()) })
    } catch (cause) {
      if (!(cause instanceof BackupProblem)) console.error('Could not read the backup', cause)
      setStep({ name: 'problem', text: cause instanceof BackupProblem ? cause.message : 'This file could not be read. Try choosing it again.' })
    }
  }

  const close = (next: Step) => {
    setStep(next)
    input.current?.focus()
  }

  return (
    <section className="restore" aria-labelledby="restore">
      <h2 id="restore">Restore a backup</h2>
      <p>You see what is in the file first. Nothing changes until you press Restore.</p>
      <label className="button button-quiet restore-file">
        Choose a backup file
        <input
          ref={input}
          type="file"
          accept=".json,application/json"
          disabled={step.name === 'reading'}
          onChange={(event) => {
            void read(event.target.files?.[0])
            event.target.value = '' // so the same file can be chosen again
          }}
        />
      </label>
      <p role="status" className="export-status">
        {step.name === 'reading' && 'Reading the backup…'}
        {step.name === 'done' && `Done. ${countOf(step.count, 'subject')} ${step.count === 1 ? 'was' : 'were'} restored.`}
      </p>
      {step.name === 'problem' && (
        <p className="export-problem" role="alert">
          {step.text}
        </p>
      )}
      {step.name === 'chosen' && (
        <RestorePlan backup={step.backup} onClose={() => close({ name: 'waiting' })} onDone={(count) => close({ name: 'done', count })} />
      )}
    </section>
  )
}
