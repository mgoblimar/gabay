import { useEffect, useState } from 'react'
import { ExtractError, extractFile, extractPaste } from '../../lib/extract'
import { downloadFromDrive, isDriveReady, loadGoogle, pickFromDrive } from './drive'
import { newDraft, type DraftSource } from './draftSource'
import { changeForm, useAddNotesDraft } from './formStore'
import { PasteBox } from './PasteBox'

interface SourcePickerProps {
  onAdd: (source: DraftSource) => void
}

/** Choose, drop or paste. A file that can't be read never blocks the others. */
export function SourcePicker({ onAdd }: SourcePickerProps) {
  const { reading, problems, pasted } = useAddNotesDraft()
  const [isDragging, setIsDragging] = useState(false)
  const [isPicking, setIsPicking] = useState(false)

  // Ready before the click, because browsers block a sign-in window that opens too long after one.
  useEffect(() => {
    if (isDriveReady()) loadGoogle().catch((cause: unknown) => console.error('Google is not ready yet', cause)) // the click tries again
  }, [])

  const addProblem = (cause: unknown, name = '') => {
    const isKnown = cause instanceof ExtractError
    if (!isKnown) console.error('Could not read file', cause)
    const reason = isKnown ? cause.message : 'This file could not be read. Try again or paste the text.'
    const problem = { id: crypto.randomUUID(), text: name ? `${name}: ${reason}` : reason }
    changeForm((form) => ({ problems: [...form.problems, problem] }))
  }

  const readFile = async (name: string, getFile: () => File | Promise<File>, link?: string) => {
    changeForm((form) => ({ reading: form.reading + 1 }))
    try {
      const file = await getFile()
      onAdd(newDraft(file.name, await extractFile(file), link, file))
    } catch (cause) {
      addProblem(cause, name)
    } finally {
      changeForm((form) => ({ reading: form.reading - 1 }))
    }
  }

  const readFiles = (files: FileList | null) => {
    changeForm(() => ({ problems: [] }))
    for (const file of files ?? []) void readFile(file.name, () => file)
  }

  const readFromDrive = async () => {
    changeForm(() => ({ problems: [] }))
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
        <span>PDF or .pptx, up to 50 MB each. Gabay can also read printed text in PDF pictures.</span>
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
      {pasted ? (
        <PasteBox
          pasted={pasted}
          onChange={(changes) => changeForm((form) => ({ pasted: form.pasted && { ...form.pasted, ...changes } }))}
          onClose={() => changeForm(() => ({ pasted: undefined }))}
          onAdd={(name, text) => onAdd(newDraft(name, extractPaste(text)))}
        />
      ) : (
        <button type="button" className="quiet-button" onClick={() => changeForm(() => ({ pasted: { name: '', text: '' } }))}>
          Paste text instead
        </button>
      )}
    </>
  )
}
