import { useState } from 'react'
import { deleteCard } from '../../data/db'
import type { Card } from '../../lib/types'
import './cards.css'

interface CardToolsProps {
  card: Card
  onEdit: () => void
  onDeleted?: () => void
}

/** "Edit card" and "Delete card". Only shown where the answer is visible too. */
export function CardTools({ card, onEdit, onDeleted }: CardToolsProps) {
  const [isAsking, setIsAsking] = useState(false)
  const [hasProblem, setHasProblem] = useState(false)

  async function remove(): Promise<void> {
    try {
      await deleteCard(card.id)
    } catch (cause) {
      console.error('Could not delete the card', cause)
      setHasProblem(true)
      return
    }
    onDeleted?.()
  }

  if (!isAsking) {
    return (
      <div className="card-tools">
        <button type="button" className="quiet-button" onClick={onEdit}>
          Edit card
        </button>
        <button type="button" className="quiet-button" onClick={() => setIsAsking(true)}>
          Delete card
        </button>
      </div>
    )
  }
  return (
    <div className="card-tools" role="group" aria-label="Delete this card">
      <p>Delete this card? This can't be undone.</p>
      <button type="button" className="quiet-button" autoFocus onClick={() => setIsAsking(false)}>
        Keep it
      </button>
      <button type="button" className="quiet-button" onClick={() => void remove()}>
        Yes, delete
      </button>
      {hasProblem && (
        <p className="form-problem" role="alert">
          This card could not be deleted. Refresh the page and try again.
        </p>
      )}
    </div>
  )
}
