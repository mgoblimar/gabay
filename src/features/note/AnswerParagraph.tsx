import { useEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ReadThis } from '../reading/ReadButtons'
import { CardText } from '../review/CardText'

interface AnswerParagraphProps {
  paragraphId: string
  question: string
  backTo: string
  /** Another button, after the ones that are always here. */
  action: ReactNode
  children: ReactNode
}

/** "Show me where": the paragraph that answers a missed card, highlighted. */
export function AnswerParagraph({ paragraphId, question, backTo, action, children }: AnswerParagraphProps) {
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
      <div className="note-answer-actions">
        <Link className="button" to={backTo}>
          Back to review
        </Link>
        <ReadThis blockId={paragraphId} />
        {action}
      </div>
    </section>
  )
}
