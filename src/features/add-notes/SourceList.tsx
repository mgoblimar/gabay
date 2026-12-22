import { MAX_BUILD_CHARS } from '../../lib/chunks'
import { countOf } from '../../lib/countOf'
import { isBadLink, totalChars, type DraftSource } from './draftSource'

interface SourceListProps {
  sources: DraftSource[]
  onChange: (sources: DraftSource[]) => void
}

export function SourceList({ sources, onChange }: SourceListProps) {
  if (sources.length === 0) return null
  const used = totalChars(sources)
  const isOver = used > MAX_BUILD_CHARS
  const setLink = (id: string, link: string) =>
    onChange(sources.map((source) => (source.id === id ? { ...source, link } : source)))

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
                onClick={() => onChange(sources.filter((other) => other.id !== source.id))}
              >
                Remove
              </button>
            </div>
            <LinkField id={source.id} link={source.link} onChange={(link) => setLink(source.id, link)} />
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
