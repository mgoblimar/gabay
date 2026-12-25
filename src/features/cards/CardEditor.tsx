import { useState } from 'react'
import { editCard } from '../../data/db'
import { cardDraft, contentOf, problemWithCard, type CardDraft, type CardEdit } from '../../lib/cardDraft'
import type { Card } from '../../lib/types'
import { EditForm, TextField } from '../editing/EditForm'
import './cards.css'

interface CardEditorProps {
  card: Card
  /** What was saved, or nothing after Cancel. */
  onClose: (saved?: CardEdit) => void
}

export function CardEditor({ card, onClose }: CardEditorProps) {
  const [draft, setDraft] = useState(() => cardDraft(card))
  const change = (changes: Partial<CardDraft>) => setDraft((current) => ({ ...current, ...changes }))

  return (
    <EditForm
      label="Edit card"
      problem={problemWithCard(draft)}
      onSave={() => editCard(card.id, contentOf(draft))}
      onClose={(isSaved) => onClose(isSaved ? contentOf(draft) : undefined)}
    >
      <TextField label="Question" value={draft.question} onChange={(question) => change({ question })} />
      {card.code !== undefined && <TextField label="Code" isCode value={draft.code} onChange={(code) => change({ code })} />}
      {draft.choices.length > 0 ? (
        <ChoiceFields draft={draft} onChange={change} />
      ) : (
        <TextField label="Answer" value={draft.answer} onChange={(answer) => change({ answer })} />
      )}
      <TextField label="Explanation (optional)" value={draft.rationale} onChange={(rationale) => change({ rationale })} />
    </EditForm>
  )
}

function ChoiceFields({ draft, onChange }: { draft: CardDraft; onChange: (changes: Partial<CardDraft>) => void }) {
  return (
    <fieldset className="choice-fields">
      <legend>Choices. Mark the right one.</legend>
      {draft.choices.map((choice, index) => (
        <div key={index}>
          <input
            type="radio"
            name="right-choice"
            aria-label={`Choice ${index + 1} is right`}
            checked={draft.rightChoice === index}
            onChange={() => onChange({ rightChoice: index })}
          />
          <textarea
            rows={1}
            aria-label={`Choice ${index + 1}`}
            value={choice}
            onChange={(event) => onChange({ choices: draft.choices.with(index, event.target.value) })}
          />
        </div>
      ))}
    </fieldset>
  )
}
