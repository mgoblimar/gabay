import { useRef, useState, type ReactNode } from 'react'
import type { Card, Note, Paragraph } from '../../lib/types'
import { ReadFromHere } from '../reading/ReadButtons'
import { Simplify } from '../simplify/Simplify'
import { AnswerParagraph } from './AnswerParagraph'
import { NoteText } from './NoteText'

interface NoteRowProps {
  note: Note
  paragraph: Paragraph
  /** The subject's notes, for links. */
  notes: Note[]
  /** The missed card, if this paragraph answers it. */
  missed: (Card & { backTo: string }) | undefined
  /** The page reference beside the paragraph. */
  children: ReactNode
}

/** One paragraph with what a student can do with it: hear it, or get it in simpler words. */
export function NoteRow({ note, paragraph, notes, missed, children }: NoteRowProps) {
  const [isSimplifying, setIsSimplifying] = useState(false)
  const button = useRef<HTMLButtonElement>(null)

  const explain = !paragraph.isCode && (
    <button
      ref={button}
      type="button"
      className={missed ? 'button button-quiet' : 'quiet-button'}
      aria-expanded={isSimplifying}
      onClick={() => setIsSimplifying(!isSimplifying)}
    >
      Explain simpler
    </button>
  )
  const close = () => {
    setIsSimplifying(false)
    button.current?.focus()
  }

  return (
    <div className="note-row">
      {missed ? (
        <AnswerParagraph key={missed.id} paragraphId={paragraph.id} question={missed.question} backTo={missed.backTo} action={explain}>
          <NoteText paragraph={paragraph} notes={notes} />
        </AnswerParagraph>
      ) : (
        <NoteText paragraph={paragraph} notes={notes}>
          <span className="note-tools">
            <ReadFromHere blockId={paragraph.id} />
            {explain}
          </span>
        </NoteText>
      )}
      {isSimplifying && <Simplify note={note} paragraph={paragraph} onClose={close} />}
      {children}
    </div>
  )
}
