import { useState } from 'react'
import { editParagraph, useCardsOf } from '../../data/db'
import { countOf } from '../../lib/countOf'
import type { Note, Paragraph } from '../../lib/types'
import { CardList } from '../cards/CardList'
import { EditForm, TextField } from '../editing/EditForm'

interface EditParagraphProps {
  note: Note
  paragraph: Paragraph
  onClose: (isChanged: boolean) => void
}

export function EditParagraph({ note, paragraph, onClose }: EditParagraphProps) {
  const { id, text, isCode } = paragraph
  const [typed, setTyped] = useState(text)
  const name = isCode ? 'Code' : 'Paragraph'
  return (
    <EditForm
      label={`Edit ${name.toLowerCase()}`}
      problem={typed.trim() ? undefined : `${isCode ? 'Code' : 'A paragraph'} can't be empty.`}
      onSave={() => editParagraph(note.id, id, typed)}
      onClose={(isSaved) => onClose(isSaved && typed !== text)}
    >
      <TextField
        label={name}
        isCode={isCode}
        value={typed}
        onChange={setTyped}
        hint={isCode ? undefined : 'Two square brackets around a topic make a link, like [[Stacks]].'}
      />
    </EditForm>
  )
}

/** After a correction: a card may still teach the mistake. */
export function CardsToCheck({ noteId, paragraphId, onClose }: { noteId: string; paragraphId: string; onClose: () => void }) {
  const cards = useCardsOf(noteId)?.filter((card) => card.paragraphId === paragraphId) ?? []
  if (cards.length === 0) return null
  return (
    <section className="cards-to-check" aria-label="Cards from this paragraph">
      <p role="status">
        {countOf(cards.length, 'card')} came from this paragraph. Check {cards.length === 1 ? 'it' : 'them'} too.
      </p>
      <CardList cards={cards} />
      <button type="button" className="button button-quiet" onClick={onClose}>
        Done
      </button>
    </section>
  )
}
