import type { Dispatch, SetStateAction } from 'react'
import { MAX_BUILD_CHARS } from '../../lib/chunks'
import { countOf } from '../../lib/countOf'
import { isBadLink, totalChars, type DraftSource } from './draftSource'
import { PicturePages } from './PicturePages'

interface SourceListProps {
  sources: DraftSource[]
  onChange: Dispatch<SetStateAction<DraftSource[]>>
}

export function SourceList({ sources, onChange }: SourceListProps) {
  if (sources.length === 0) return null
  const used = totalChars(sources)
  const isOver = used > MAX_BUILD_CHARS
  // From the latest list, because reading pictures changes it in the background.
  const change = (id: string, next: (source: DraftSource) => DraftSource) =>
    onChange((all) => all.map((source) => (source.id === id ? next(source) : source)))

  return (
    <>
      <ul className="source-list">
        {sources.map((source) => (
          <li key={source.id}>
            <div className="source-head">
              <strong>{source.name}</strong>
              <span>{countOf(source.pages.length, 'page')}</span>
              <button
                type="button"
                className="quiet-button"
                aria-label={`Remove ${source.name}`}
                onClick={() => onChange((all) => all.filter((other) => other.id !== source.id))}
              >
                Remove
              </button>
            </div>
            <PicturePages source={source} onChange={(next) => change(source.id, next)} />
            <LinkField id={source.id} link={source.link} onChange={(link) => change(source.id, (old) => ({ ...old, link }))} />
          </li>
        ))}
      </ul>
      <div className="text-limit">
        <progress max={MAX_BUILD_CHARS} value={Math.min(used, MAX_BUILD_CHARS)} aria-label="Text used" />
        <span>
          {used.toLocaleString('en-US')} of {MAX_BUILD_CHARS.toLocaleString('en-US')} characters
        </span>
        {isOver && <p className="form-problem">That is over the limit. Remove a file and add it in a second build.</p>}
      </div>
    </>
  )
}

function LinkField({ id, link, onChange }: { id: string; link: string; onChange: (link: string) => void }) {
  const isBad = isBadLink(link)
  const errorId = `${id}-link-error`
  return (
    <label>
      <span>
        Link to original <small>(optional, for finding it again in Drive or Classroom)</small>
      </span>
      <input
        type="url"
        value={link}
        placeholder="https://"
        aria-invalid={isBad}
        aria-describedby={isBad ? errorId : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {isBad && (
        <span id={errorId} className="form-problem">
          Use a web link that starts with https://
        </span>
      )}
    </label>
  )
}
