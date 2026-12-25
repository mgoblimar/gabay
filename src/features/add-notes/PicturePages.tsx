import { useEffect, useRef, useState } from 'react'
import { countOf } from '../../lib/countOf'
import { ExtractError } from '../../lib/extract'
import { readPictures } from '../../lib/extract/readPictures'
import { pageRanges } from '../../lib/pageRanges'
import type { SourcePage } from '../../lib/types'
import { hasNoText, type DraftSource } from './draftSource'

interface PicturePagesProps {
  source: DraftSource
  onChange: (change: (source: DraftSource) => DraftSource) => void
}

/** Pages without text would be missing from the notes, so the student hears it
    before building, and can have the printed text in them read. */
export function PicturePages({ source, onChange }: PicturePagesProps) {
  const [tried, setTried] = useState<number[]>([])
  const [progress, setProgress] = useState<{ done: number; total: number }>()
  const [error, setError] = useState('')
  const stop = useRef<AbortController>(null)
  useEffect(() => () => stop.current?.abort(), [])

  const { file, name, pages } = source
  const empty = pages.filter(hasNoText).map(({ page }) => page)
  const left = empty.filter((page) => !tried.includes(page))
  const read = pages.filter((page) => tried.includes(page.page) && !hasNoText(page))
  if (empty.length === 0 && read.length === 0) return null

  const readAll = async () => {
    if (!file) return
    const controller = new AbortController()
    stop.current = controller
    setError('')
    setProgress({ done: 0, total: left.length })
    onChange((current) => ({ ...current, isBeingRead: true }))
    const onPage = (page: SourcePage) => {
      setTried((all) => [...all, page.page])
      setProgress((now) => now && { ...now, done: now.done + 1 })
      onChange((current) => ({ ...current, pages: current.pages.map((old) => (old.page === page.page ? page : old)) }))
    }
    try {
      await readPictures(file, left, { signal: controller.signal, onPage })
    } catch (cause) {
      if (!(cause instanceof ExtractError)) console.error('Could not read the pictures', cause)
      setError(cause instanceof ExtractError ? cause.message : 'The pictures could not be read. Try again or paste the text.')
    } finally {
      setProgress(undefined)
      onChange((current) => ({ ...current, isBeingRead: false }))
    }
  }

  return (
    <div className="picture-pages">
      {empty.length > 0 && !progress && <p className="form-problem">{warningFor(empty, pages.length, tried.length > 0, Boolean(file))}</p>}
      {error && (
        <p className="form-problem" role="alert">
          {error}
        </p>
      )}
      {progress && (
        <div className="form-row">
          <p role="status">
            Reading picture {Math.min(progress.done + 1, progress.total)} of {progress.total}…
          </p>
          <button type="button" className="quiet-button" onClick={() => stop.current?.abort()}>
            Stop
          </button>
        </div>
      )}
      {file && left.length > 0 && !progress && (
        <>
          <button type="button" className="button button-quiet" aria-label={`Read the pictures in ${name}`} onClick={() => void readAll()}>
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
