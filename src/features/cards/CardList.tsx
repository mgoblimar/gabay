import { useRef, useState } from 'react'
import type { Card } from '../../lib/types'
import { CardText } from '../review/CardText'
import { CardEditor } from './CardEditor'
import { CardTools } from './CardTools'
import './cards.css'

/** Cards with their answers, to check and correct. */
export function CardList({ cards }: { cards: Card[] }) {
  const list = useRef<HTMLUListElement>(null)
  return (
    <ul ref={list} tabIndex={-1} className="card-list" aria-label="Cards">
      {cards.map((card) => (
        <CardItem key={card.id} card={card} onDeleted={() => list.current?.focus()} />
      ))}
    </ul>
  )
}

function CardItem({ card, onDeleted }: { card: Card; onDeleted: () => void }) {
  const [isEditing, setIsEditing] = useState(false)
  const item = useRef<HTMLLIElement>(null)
  const { question, code, choices, answer, rationale } = card

  function close(): void {
    setIsEditing(false)
    item.current?.focus()
  }

  return (
    <li ref={item} tabIndex={-1}>
      {isEditing ? (
        <CardEditor card={card} onClose={close} />
      ) : (
        <>
          <p className="card-question">
            <CardText text={question} />
          </p>
          {code && (
            <pre className="note-code" tabIndex={0} aria-label="Code in the question">
              <code>{code}</code>
            </pre>
          )}
          <p>
            <strong>{choices ? 'Right answer: ' : 'Answer: '}</strong>
            <CardText text={answer} />
          </p>
          {choices && <p>Other choices: {choices.filter((choice) => choice !== answer).join(' / ')}</p>}
          {rationale && <p>{rationale}</p>}
          <CardTools card={card} onEdit={() => setIsEditing(true)} onDeleted={onDeleted} />
        </>
      )}
    </li>
  )
}
