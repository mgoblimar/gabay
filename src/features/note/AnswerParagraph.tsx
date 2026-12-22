import { useEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router'
import { CardText } from '../review/CardText'

interface AnswerParagraphProps {
  question: string
  backTo: string
  children: ReactNode
}

/** "Show me where": the paragraph that answers a missed card, highlighted. */
export function AnswerParagraph({ question, backTo, children }: AnswerParagraphProps) {
  const section = useRef<HTMLElement>(null)
  useEffect(() => {
    section.current?.scrollIntoView({ block: 'center' })
    section.current?.focus({ preventScroll: true })
  }, [])

  return (
    <section ref={section} tabIndex={-1} className="note-answer" aria-label="The paragraph that answers your card">
      <p className="note-answer-label">
        This answers: <CardText text={question} />
      </p>
      <div className="note-answer-text">{children}</div>
      <Link className="button" to={backTo}>
        Back to review
      </Link>
    </section>
  )
}
