import { countOf } from '../../lib/countOf'
import { pageRanges } from '../../lib/pageRanges'
import type { SourcePage } from '../../lib/types'
import { hasNoText, type DraftSource } from './draftSource'
import { startReading, stopReading } from './picturesBeingRead'

interface PicturePagesProps {
  source: DraftSource
  onChange: (change: (source: DraftSource) => DraftSource) => void
}

/** Pages without text would be missing from the notes, so the student hears it
    before building, and can have the printed text in them read. */
export function PicturePages({ source, onChange }: PicturePagesProps) {
  const { id, file, name, pages, tried = [], progress, pictureProblem } = source
  const empty = pages.filter(hasNoText).map(({ page }) => page)
  const left = empty.filter((page) => !tried.includes(page))
  const read = pages.filter((page) => tried.includes(page.page) && !hasNoText(page))
  if (empty.length === 0 && read.length === 0) return null

  return (
    <div className="picture-pages">
      {empty.length > 0 && !progress && <p className="form-problem">{warningFor(empty, pages.length, tried.length > 0, Boolean(file))}</p>}
      {pictureProblem && (
        <p className="form-problem" role="alert">
          {pictureProblem}
        </p>
      )}
      {progress && (
        <div className="form-row">
          <p role="status">
            Reading picture {Math.min(progress.done + 1, progress.total)} of {progress.total}…
          </p>
          <button type="button" className="quiet-button" onClick={() => stopReading(id)}>
            Stop
          </button>
        </div>
      )}
      {file && left.length > 0 && !progress && (
        <>
          <button type="button" className="button button-quiet" aria-label={`Read the pictures in ${name}`} onClick={() => void startReading(source, left, onChange)}>
            Read the pictures
          </button>
          <p className="picture-hint">Works on printed text, not handwriting. It runs in your browser and downloads about 7 MB the first time.</p>
        </>
      )}
      {read.length > 0 && !progress && <ReadText pages={read} />}
    </div>
  )
}

function ReadText({ pages }: { pages: SourcePage[] }) {
  return (
    <>
      <p>Gabay read {countOf(pages.length, 'page')} from pictures. Check the numbers and code, because it can get them wrong.</p>
      <details>
        <summary>See the text</summary>
        {pages.map(({ page, text }) => (
          <div key={page}>
            <strong>p. {page}</strong>
            <pre>{text}</pre>
          </div>
        ))}
      </details>
    </>
  )
}

function warningFor(empty: number[], total: number, wasTried: boolean, isPdf: boolean): string {
  const [has, they] = empty.length === 1 ? ['has', 'It'] : ['have', 'They']
  const where = `p. ${pageRanges(empty)}`
  if (wasTried) return `${countOf(empty.length, 'page')} still ${has} no text: ${where}. ${they} won't be in your notes.`
  const what = `${empty.length} of ${countOf(total, 'page')} ${has} no text Gabay can read: ${where}. ${they} may be pictures, and won't be in your notes.`
  return isPdf ? what : `${what} Save it as a PDF in PowerPoint and add that, and Gabay can read printed text in the pictures.`
}
