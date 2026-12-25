import { Link } from 'react-router'
import { useSources } from '../../data/db'
import type { Note } from '../../lib/types'
import { unusedPages } from './unusedPages'

/** Shown once every note is written, so a skipped page never goes unnoticed. */
export function UnusedPagesList({ subjectId, notes }: { subjectId: string; notes: Note[] }) {
  const files = unusedPages(useSources(subjectId) ?? [], notes)
  if (files.length === 0) return null

  const count = files.reduce((total, file) => total + file.count, 0)
  return (
    <section className="unused-pages" aria-labelledby="unused-pages">
      <h2 id="unused-pages">{count === 1 ? '1 page is' : `${count} pages are`} not in any note</h2>
      <p>
        These are often title pages or pictures. If one matters for your exam, paste its text in <Link to="/add">Add notes</Link>.
      </p>
      <ul className="build-list">
        {files.map(({ id, name, pages }) => (
          <li key={id}>
            <strong>{name}</strong>
            <span>p. {pages}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
