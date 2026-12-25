import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Card, Note, Paragraph } from '../../lib/types'
import { ReadFromHere } from '../reading/ReadButtons'
import { Simplify } from '../simplify/Simplify'
import { AnswerParagraph } from './AnswerParagraph'
import { CardsToCheck, EditParagraph } from './EditParagraph'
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

/** What is open for this paragraph. One at a time. */
type Panel = 'simplify' | 'edit' | 'cards'

/** One paragraph with what a student can do with it: hear it, get it in simpler
    words, or correct it. */
export function NoteRow({ note, paragraph, notes, missed, children }: NoteRowProps) {
  const [panel, setPanel] = useState<Panel>()
  const simplifyButton = useRef<HTMLButtonElement>(null)
  const editButton = useRef<HTMLButtonElement>(null)
  const wasEditing = useRef(false)
  const isSimplifying = panel === 'simplify'
  const isEditing = panel === 'edit'
  const buttonClass = missed ? 'button button-quiet' : 'quiet-button'

  // The button is gone while editing, so it gets the focus back once it returns.
  useEffect(() => {
    if (wasEditing.current && !isEditing) editButton.current?.focus()
    wasEditing.current = isEditing
  }, [isEditing])

  function closeSimplify(): void {
    setPanel(undefined)
    simplifyButton.current?.focus()
  }

  function closeCards(): void {
    setPanel(undefined)
    editButton.current?.focus()
  }

  const tools = (
    <>
      {!paragraph.isCode && (
        <button
          ref={simplifyButton}
          type="button"
          className={buttonClass}
          aria-expanded={isSimplifying}
          onClick={() => setPanel(isSimplifying ? undefined : 'simplify')}
        >
          Explain simpler
        </button>
      )}
      <button
        ref={editButton}
        type="button"
        className={buttonClass}
        aria-label={paragraph.isCode ? 'Edit this code' : 'Edit this paragraph'}
        onClick={() => setPanel('edit')}
      >
        Edit
      </button>
    </>
  )

  return (
    <div className="note-row">
      {isEditing ? (
        <EditParagraph note={note} paragraph={paragraph} onClose={(isChanged) => setPanel(isChanged ? 'cards' : undefined)} />
      ) : missed ? (
        <AnswerParagraph key={missed.id} paragraphId={paragraph.id} question={missed.question} backTo={missed.backTo} action={tools}>
          <NoteText paragraph={paragraph} notes={notes} />
        </AnswerParagraph>
      ) : (
        <>
          <NoteText paragraph={paragraph} notes={notes}>
            <span className="note-tools">
              <ReadFromHere blockId={paragraph.id} />
              {tools}
            </span>
          </NoteText>
          {paragraph.isCode && <div className="note-tools note-code-tools">{tools}</div>}
        </>
      )}
      {isSimplifying && <Simplify note={note} paragraph={paragraph} onClose={closeSimplify} />}
      {panel === 'cards' && <CardsToCheck noteId={note.id} paragraphId={paragraph.id} onClose={closeCards} />}
      {children}
    </div>
  )
}
