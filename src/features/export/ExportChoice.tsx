import { useId, useState } from 'react'

interface ExportChoiceProps {
  title: string
  /** One line on what the student gets. */
  gives: string
  /** What to do with the file. */
  steps: string[]
  stepsTitle?: string
  action: string
  isMain?: boolean
  /** Why it can't be exported now. Empty when it can. */
  whyNot: string
  whenFailed?: string
  /** Makes and downloads the file, and gives its name. */
  onSave: () => Promise<string>
}

type Progress = { step: 'ready' | 'working' | 'failed' } | { step: 'saved'; fileName: string }

/** One way out of Gabay: what you get, the button, and how to open it there. */
export function ExportChoice({
  title,
  gives,
  steps,
  stepsTitle = 'How to open it',
  action,
  isMain = false,
  whyNot,
  whenFailed = 'The file could not be made. Try again, or export one subject at a time.',
  onSave,
}: ExportChoiceProps) {
  const [progress, setProgress] = useState<Progress>({ step: 'ready' })
  const id = useId()

  async function save(): Promise<void> {
    if (progress.step === 'working') return // a second tap would download it twice
    setProgress({ step: 'working' })
    try {
      setProgress({ step: 'saved', fileName: await onSave() })
    } catch (cause) {
      console.error('Could not make the export', cause)
      setProgress({ step: 'failed' })
    }
  }

  return (
    <section className="export-choice" aria-labelledby={`${id}-title`}>
      <div>
        <h2 id={`${id}-title`}>{title}</h2>
        <p>{gives}</p>
        <button
          type="button"
          className={isMain ? 'button' : 'button button-quiet'}
          disabled={whyNot !== ''}
          aria-describedby={whyNot ? `${id}-why` : undefined}
          onClick={() => void save()}
        >
          {action}
        </button>
        {whyNot && <p id={`${id}-why`}>{whyNot}</p>}
        <p role="status" className="export-status">
          {progress.step === 'working' && 'Making the file.'}
          {progress.step === 'saved' && `Done. Look in your downloads for ${progress.fileName}`}
        </p>
        {progress.step === 'failed' && (
          <p className="export-problem" role="alert">
            {whenFailed}
          </p>
        )}
      </div>
      <div>
        <h3>{stepsTitle}</h3>
        <ol>
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </div>
    </section>
  )
}
