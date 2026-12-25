import { useState } from 'react'
import { setExamDay } from '../../data/db'
import { countOf } from '../../lib/countOf'
import { dayName, formatDay } from '../../lib/formatDay'
import { daysBetween, isExamOver, newCardPlan } from '../../lib/schedule'
import type { Card, Day, Subject } from '../../lib/types'
import { EditForm } from '../editing/EditForm'
import { useEditing } from '../editing/useEditing'

interface ExamDateProps {
  subject: Subject
  cards: Card[]
  today: Day
}

/** When the exam is, what that means for today, and a way to change it. */
export function ExamDate({ subject, cards, today }: ExamDateProps) {
  const { isEditing, button, open, close } = useEditing()
  const { examDay } = subject
  if (isEditing) return <EditExamDate subject={subject} today={today} onClose={close} />

  const isOver = isExamOver(examDay, today)
  return (
    <div className="exam-date">
      {examDay && (isOver ? <ExamOver /> : <ExamAhead examDay={examDay} cards={cards} today={today} />)}
      <button ref={button} type="button" className="quiet-button" onClick={open}>
        {!examDay ? 'Add exam date' : isOver ? 'Add next exam date' : 'Change exam date'}
      </button>
    </div>
  )
}

function ExamOver() {
  return (
    <>
      <strong>Exam done</strong>
      <p>Its cards left your daily review. Add the next exam date to bring them back.</p>
    </>
  )
}

function ExamAhead({ examDay, cards, today }: { examDay: Day; cards: Card[]; today: Day }) {
  const daysLeft = daysBetween(today, examDay)
  const plan = newCardPlan(cards, examDay, today)
  return (
    <>
      <strong>{daysLeft === 0 ? 'Exam today' : `Exam ${formatDay(examDay, today)}`}</strong>
      {daysLeft > 1 && <p>{daysLeft} days left</p>}
      {daysLeft > 0 && plan.left > 0 && (
        <p>
          {plan.lastDay === today
            ? `${countOf(plan.left, 'new card')} left, all for today.`
            : `${countOf(plan.left, 'new card')} left: about ${plan.perDay} a day until ${dayName(plan.lastDay)}.`}
        </p>
      )}
    </>
  )
}

function EditExamDate({ subject, today, onClose }: { subject: Subject; today: Day; onClose: () => void }) {
  const [day, setDay] = useState(subject.examDay ?? '')
  const [error, setError] = useState('')

  const remove = () => {
    setExamDay(subject.id, undefined).then(onClose, (cause: unknown) => {
      console.error('Could not remove the exam date', cause)
      setError('The date could not be removed. Refresh the page and try again.')
    })
  }

  return (
    <EditForm
      label={`Exam date of ${subject.name}`}
      problem={day === '' ? 'Choose a date.' : isExamOver(day, today) ? 'That day is over. Choose today or later.' : undefined}
      onSave={() => setExamDay(subject.id, day)}
      onClose={onClose}
    >
      <label className="exam-field">
        When is the exam?
        <input type="date" value={day} onChange={(event) => setDay(event.target.value)} />
      </label>
      {subject.examDay && (
        <button type="button" className="quiet-button" onClick={remove}>
          Remove date
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </EditForm>
  )
}
