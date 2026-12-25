import { useState, type Ref } from 'react'
import { Link } from 'react-router'
import { explainMiss } from '../../data/db'
import type { Card, MissReason } from '../../lib/types'
import { WhyMissed } from './WhyMissed'

const REASONS: { reason: MissReason; name: string; hint: string }[] = [
  { reason: 'misread', name: 'Misread', hint: 'I read it wrong' },
  { reason: 'unknown', name: "Didn't know", hint: 'I need to study this' },
  { reason: 'careless', name: 'Careless', hint: 'I knew it but slipped' },
]

interface MissedCardProps {
  ref: Ref<HTMLDivElement>
  reviewId: string
  card: Card
  /** The wrong choice, for a card with choices. */
  picked: string | undefined
  whereTo: string
  onNext: () => void
}

/** The reason decides what to do next: read the paragraph, or just carry on.
    Answering is optional, so both ways forward are always there. */
export function MissedCard({ ref, reviewId, card, picked, whereTo, onNext }: MissedCardProps) {
  const [chosen, setChosen] = useState<MissReason>()
  const [hasProblem, setHasProblem] = useState(false)
  const isCareless = chosen === 'careless'

  function choose(reason: MissReason): void {
    setChosen(reason)
    setHasProblem(false)
    explainMiss(reviewId, reason).catch((cause: unknown) => {
      console.error('Could not save the reason', cause)
      setChosen(undefined)
      setHasProblem(true)
    })
  }

  return (
    <>
      <div ref={ref} tabIndex={-1} className="review-reasons" role="group" aria-labelledby="why-missed">
        <h2 id="why-missed">Why did you miss it?</h2>
        <div>
          {REASONS.map(({ reason, name, hint }) => (
            <button key={reason} type="button" aria-pressed={chosen === reason} onClick={() => choose(reason)}>
              {name}
              <small>{hint}</small>
            </button>
          ))}
        </div>
        {hasProblem && (
          <p className="form-problem" role="alert">
            Your reason could not be saved. You can still go on.
          </p>
        )}
      </div>
      <WhyMissed card={card} picked={picked} />
      <div className="review-actions">
        <Link className={isCareless ? 'button button-quiet' : 'button'} to={whereTo}>
          Show me where
        </Link>
        <button type="button" className={isCareless ? 'button' : 'button button-quiet'} onClick={onNext}>
          Next card
        </button>
      </div>
      <p className="review-later">This card comes back at the end.</p>
    </>
  )
}
