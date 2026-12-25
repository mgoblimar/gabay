import type { CardContent } from './types.js'

/** A card while the student is changing it. */
export interface CardDraft {
  question: string
  code: string
  /** Not used when there are choices. */
  answer: string
  choices: string[]
  /** The place of the right choice. */
  rightChoice: number
  rationale: string
}

/** The parts of a card a student can change. */
export type CardEdit = Pick<CardContent, 'question' | 'code' | 'choices' | 'answer' | 'rationale'>

export function cardDraft({ question, code = '', answer, choices = [], rationale = '' }: CardContent): CardDraft {
  return { question, code, answer, choices, rightChoice: Math.max(0, choices.indexOf(answer)), rationale }
}

/** Why this card can't be saved, in words for the student. */
export function problemWithCard({ question, answer, choices }: CardDraft): string | undefined {
  if (!question.trim()) return 'Write a question.'
  if (choices.length === 0) return answer.trim() ? undefined : 'Write an answer.'
  const texts = choices.map((choice) => choice.trim())
  if (texts.includes('')) return 'Fill in every choice.'
  return new Set(texts).size < texts.length ? 'Two choices are the same. Change one.' : undefined
}

export function contentOf(draft: CardDraft): CardEdit {
  const choices = draft.choices.map((choice) => choice.trim())
  return {
    question: draft.question.trim(),
    answer: choices[draft.rightChoice] ?? draft.answer.trim(),
    choices: choices.length > 0 ? choices : undefined,
    code: draft.code.trimEnd() || undefined, // spaces at the start matter in code
    rationale: draft.rationale.trim() || undefined,
  }
}
