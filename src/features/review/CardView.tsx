import { useEffect, useRef, useState, type KeyboardEvent, type Ref } from 'react'
import { countOf } from '../../lib/countOf'
import { gapAfter } from '../../lib/schedule'
import type { Card, Rating } from '../../lib/types'
import { CardText } from './CardText'
import { MissedCard } from './MissedCard'

const RATINGS: { rating: Rating; name: string }[] = [
  { rating: 'again', name: 'Again' },
  { rating: 'hard', name: 'Hard' },
  { rating: 'good', name: 'Good' },
]

interface CardViewProps {
  card: Card
  /** The note, opened at the paragraph that answers this card. */
  whereTo: string
  /** Saves a rating. Gives the review's id, or nothing if it was already saved. */
  onRate: (rating: Rating) => Promise<string | undefined>
  onNext: () => void
}

/** Question, then answer, then either the next card or "Why did you miss it?" */
export function CardView({ card, whereTo, onRate, onNext }: CardViewProps) {
  const [isShown, setIsShown] = useState(false)
  const [picked, setPicked] = useState<string>()
  const [missedReview, setMissedReview] = useState<string>()
  const [problem, setProblem] = useState('')
  const step = useRef<HTMLElement>(null)

  const isAnswered = isShown || picked !== undefined
  const isWrong = picked !== undefined && picked !== card.answer
  // Being right by choice still leaves two ratings: it may have been a guess.
  const ratings = picked === undefined ? RATINGS : RATINGS.filter(({ rating }) => rating !== 'again')
  const canRate = isAnswered && !isWrong && !missedReview

  // Each step takes over the keyboard and is read aloud by screen readers.
  // After a wrong choice, focus stays on the result, which comes first.
  const stepName = missedReview && !picked ? 'missed' : isAnswered ? 'answer' : 'question'
  useEffect(() => step.current?.focus(), [stepName])

  async function save(rating: Rating): Promise<void> {
    setProblem('')
    try {
      const reviewId = await onRate(rating)
      if (!reviewId) return // a second tap
      if (rating === 'again') setMissedReview(reviewId)
      else onNext()
    } catch (cause) {
      console.error('Could not save the review', cause)
      setPicked(undefined)
      setProblem('This answer could not be saved. Your browser may be out of space. Please try again.')
    }
  }

  function pick(choice: string): void {
    if (isAnswered) return
    setPicked(choice)
    if (choice !== card.answer) void save('again')
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
    const isOnButton = event.target instanceof Element && event.target.closest('button, a') !== null
    if (!isAnswered && !card.choices && !isOnButton && (event.key === ' ' || event.key === 'Enter')) {
      event.preventDefault() // Space would scroll the page
      setIsShown(true)
      return
    }
    const number = Number(event.key) - 1
    const choice = card.choices?.[number]
    const rating = RATINGS[number]
    if (!isAnswered && choice) pick(choice)
    else if (canRate && rating && ratings.includes(rating)) void save(rating.rating)
  }

  return (
    <div className="review-card" onKeyDown={onKeyDown}>
      <h1 ref={stepName === 'question' ? (step as Ref<HTMLHeadingElement>) : null} tabIndex={-1}>
        <CardText text={card.question} />
      </h1>
      {card.code && (
        <pre className="note-code" tabIndex={0} aria-label="Code in the question">
          <code>{card.code}</code>
        </pre>
      )}

      {card.choices && <Choices choices={card.choices} answer={card.answer} picked={picked} onPick={pick} />}

      {isAnswered && (
        <div
          ref={stepName === 'answer' ? (step as Ref<HTMLDivElement>) : null}
          tabIndex={-1}
          className="review-answer"
          data-result={picked && (isWrong ? 'wrong' : 'right')}
        >
          {picked ? <strong>{isWrong ? 'Not quite' : 'Right'}</strong> : <p><CardText text={card.answer} /></p>}
          {isWrong && <p className="visually-hidden">The right answer is: {card.answer}</p>}
          {card.rationale && <p>{card.rationale}</p>}
        </div>
      )}

      {problem && (
        <p className="form-problem" role="alert">
          {problem}
        </p>
      )}

      {!isAnswered && !card.choices && (
        <div className="review-actions">
          <button type="button" className="button" onClick={() => setIsShown(true)}>
            Show answer
          </button>
        </div>
      )}

      {canRate && (
        <div className="review-actions" role="group" aria-label="How well did you know it?">
          {ratings.map(({ rating, name }) => (
            <button key={rating} type="button" className="button button-quiet review-rating" onClick={() => void save(rating)}>
              {name}
              <small>{gapName(gapAfter(card.gapDays, rating))}</small>
            </button>
          ))}
        </div>
      )}

      {missedReview && (
        <MissedCard ref={stepName === 'missed' ? (step as Ref<HTMLDivElement>) : null} reviewId={missedReview} card={card} picked={picked} whereTo={whereTo} onNext={onNext} />
      )}

      {!missedReview && !isWrong && (
        <p className="review-keys">
          {isAnswered ? `Keys: ${ratings.map((item) => `${RATINGS.indexOf(item) + 1} ${item.name}`).join(', ')}` : card.choices ? 'Keys: 1 to 4 choose' : 'Key: Space shows the answer'}
        </p>
      )}
    </div>
  )
}

const gapName = (days: number) => (days === 0 ? 'today' : countOf(days, 'day'))

interface ChoicesProps {
  choices: string[]
  answer: string
  picked: string | undefined
  onPick: (choice: string) => void
}

function Choices({ choices, answer, picked, onPick }: ChoicesProps) {
  return (
    <ol className="review-choices" aria-label="Choices">
      {choices.map((choice) => {
        if (picked === undefined) {
          return (
            <li key={choice}>
              <button type="button" onClick={() => onPick(choice)}>
                {choice}
              </button>
            </li>
          )
        }
        const result = choice === answer ? 'right' : choice === picked ? 'wrong' : undefined
        return (
          <li key={choice} data-result={result}>
            <span>{choice}</span>
            {result && <strong>{result === 'right' ? 'Right answer' : 'Your choice'}</strong>}
          </li>
        )
      })}
    </ol>
  )
}
