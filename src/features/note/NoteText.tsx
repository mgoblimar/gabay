import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { placeParts } from '../../lib/reading/script'
import type { Note, Paragraph } from '../../lib/types'
import { MarkedText } from '../reading/SpokenText'
import { useSpoken } from '../reading/useReader'

interface NoteTextProps {
  paragraph: Paragraph
  /** The subject's notes, used to turn [[Title]] into a link. */
  notes: Note[]
  /** Shown after the last word. Code has no room for it. */
  children?: ReactNode
}

/** One paragraph of a note. React escapes the text, so HTML in it stays text. */
export function NoteText({ paragraph, notes, children }: NoteTextProps) {
  const spoken = useSpoken(paragraph.id)
  if (paragraph.isCode) {
    return (
      <pre id={paragraph.id} className="note-code" data-reading={spoken && 'code'} tabIndex={0} aria-label="Code example">
        <code>{paragraph.text}</code>
      </pre>
    )
  }

  return (
    <p id={paragraph.id}>
      {placeParts(paragraph.text).map((part, index) => {
        const words = <MarkedText key={index} text={part.words} start={part.start} spoken={spoken} />
        if (part.kind === 'text') return words
        if (part.kind === 'code') return <code key={index}>{words}</code>
        const target = notes.find((note) => note.title === part.title)
        if (!target) return words
        return (
          <Link key={index} className="note-link" to={`/note/${target.id}`}>
            {words}
          </Link>
        )
      })}
      {children}
    </p>
  )
}
