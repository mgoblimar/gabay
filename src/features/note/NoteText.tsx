import { Link } from 'react-router'
import { parseLinks } from '../../lib/links'
import type { Note, Paragraph } from '../../lib/types'

interface NoteTextProps {
  paragraph: Paragraph
  /** The subject's notes, used to turn [[Title]] into a link. */
  notes: Note[]
}

/** One paragraph of a note. React escapes the text, so HTML in it stays text. */
export function NoteText({ paragraph, notes }: NoteTextProps) {
  if (paragraph.isCode) {
    return (
      <pre id={paragraph.id} className="note-code" tabIndex={0} aria-label="Code example">
        <code>{paragraph.text}</code>
      </pre>
    )
  }

  return (
    <p id={paragraph.id}>
      {parseLinks(paragraph.text).map((part, index) => {
        if (part.kind === 'text') return part.text
        if (part.kind === 'code') return <code key={index}>{part.text}</code>
        const target = notes.find((note) => note.title === part.title)
        if (!target) return part.label
        return (
          <Link key={index} className="note-link" to={`/note/${target.id}`}>
            {part.label}
          </Link>
        )
      })}
    </p>
  )
}
