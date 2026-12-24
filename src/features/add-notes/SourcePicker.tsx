import { useEffect, useState } from 'react'
import { ExtractError, extractFile, extractPaste } from '../../lib/extract'
import { downloadFromDrive, isDriveReady, loadGoogle, pickFromDrive } from './drive'
import { newDraft, type DraftSource } from './draftSource'

interface Problem {
  id: string
  text: string
}

interface SourcePickerProps {
  onAdd: (source: DraftSource) => void
  /** Says when files start and finish being read, so a build can wait for them. */
  onReading: (isReading: boolean) => void
}

/** Choose, drop or paste. A file that can't be read never blocks the others. */
export function SourcePicker({ onAdd, onReading }: SourcePickerProps) {
  const [reading, setReading] = useState(0)
  const [problems, setProblems] = useState<Problem[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const [isPasting, setIsPasting] = useState(false)
  const [isPicking, setIsPicking] = useState(false)

  useEffect(() => onReading(reading > 0), [reading, onReading])

  // Ready before the click, because browsers block a sign-in window that opens too long after one.
  useEffect(() => {
    if (isDriveReady()) loadGoogle().catch((cause: unknown) => console.error('Google is not ready yet', cause)) // the click tries again
  }, [])

  const addProblem = (cause: unknown, name = '') => {
    const isKnown = cause instanceof ExtractError
    if (!isKnown) console.error('Could not read file', cause)
    const reason = isKnown ? cause.message : 'This file could not be read. Try again or paste the text.'
    setProblems((all) => [...all, { id: crypto.randomUUID(), text: name ? `${name}: ${reason}` : reason }])
  }

  const readFile = async (name: string, getFile: () => File | Promise<File>, link?: string) => {
    setReading((count) => count + 1)
    try {
      const file = await getFile()
      onAdd(newDraft(file.name, await extractFile(file), link))
    } catch (cause) {
      addProblem(cause, name)
    } finally {
      setReading((count) => count - 1)
    }
  }

  const readFiles = (files: FileList | null) => {
    setProblems([])
    for (const file of files ?? []) void readFile(file.name, () => file)
  }

  const readFromDrive = async () => {
    setProblems([])
    setIsPicking(true)
    try {
      const { token, files } = await pickFromDrive()
      for (const file of files) void readFile(file.name, () => downloadFromDrive(file, token), file.url)
    } catch (cause) {
      addProblem(cause)
    } finally {
      setIsPicking(false)
    }
  }

  return (
    <>
      <label
        className="drop-area"
        data-dragging={isDragging}
        onDragOver={(event) => {
          event.preventDefault()
          setIsDragging(true)
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault()
          setIsDragging(false)
          readFiles(event.dataTransfer.files)
        }}
      >
        <input
          type="file"
          multiple
          accept=".pdf,.pptx"
          onChange={(event) => {
            readFiles(event.target.files)
            event.target.value = '' // so the same file can be chosen again
          }}
        />
        <strong>Choose files or drop them here</strong>
        <span>PDF or .pptx, up to 50 MB each. In a PDF, you should be able to select the text.</span>
      </label>
      <p className="drop-status" role="status">
        {reading > 0 && 'Reading your files…'}
      </p>
      {problems.length > 0 && (
        <ul className="form-problem" role="alert">
          {problems.map(({ id, text }) => (
            <li key={id}>{text}</li>
          ))}
        </ul>
      )}
      {isDriveReady() && (
        <button type="button" className="button button-quiet" disabled={isPicking} onClick={() => void readFromDrive()}>
          Pick from Google Drive
        </button>
      )}
      {isPasting ? (
        <PasteBox
          onClose={() => setIsPasting(false)}
          onAdd={(name, text) => onAdd(newDraft(name, extractPaste(text)))}
        />
      ) : (
        <button type="button" className="quiet-button" onClick={() => setIsPasting(true)}>
          Paste text instead
        </button>
      )}
    </>
  )
}

function PasteBox({ onAdd, onClose }: { onAdd: (name: string, text: string) => void; onClose: () => void }) {
  const [name, setName] = useState('')
  const [text, setText] = useState('')
  return (
    <div className="paste-box">
      <label>
        Name for this text
        <input value={name} placeholder="Pasted notes" autoFocus onChange={(event) => setName(event.target.value)} />
      </label>
      <label>
        Text
        <textarea rows={8} value={text} onChange={(event) => setText(event.target.value)} />
      </label>
      <div className="form-row">
        <button
          type="button"
          className="button button-quiet"
          disabled={text.trim() === ''}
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
