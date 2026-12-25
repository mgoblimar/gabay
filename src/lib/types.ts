import type { Chunk } from './chunks.js'
import type { CardKind, CourseMode, KeyTerm, Language, OutlineTopic, Priority } from './schemas.js'

/** What the browser stores. */

export interface Subject {
  id: string
  name: string
  mode: CourseMode
  /** Optional, in the student's words: "mostly essay", "problem solving". */
  examFormat: string
  /** One date per subject. Without it, cards follow the usual schedule. */
  examDay?: Day
}

export interface SourcePage {
  page: number
  text: string
}

export interface Source {
  id: string
  subjectId: string
  name: string
  /** Where the student got the file. Only a bookmark: Gabay never opens it. */
  link?: string
  pages: SourcePage[]
}

export interface Paragraph {
  id: string
  text: string
  isCode: boolean
  sourceId: string
  page: number
}

export interface Note {
  id: string
  subjectId: string
  title: string
  summary: string
  priority: Priority
  paragraphs: Paragraph[]
  keyTerms: KeyTerm[]
}

/** A topic from the outline whose note isn't written yet.
    Stored so that closing the tab doesn't lose it. */
export interface PendingTopic {
  id: string
  subjectId: string
  topic: OutlineTopic
  chunks: Chunk[]
  status: 'waiting' | 'failed'
  error?: string
}

/** What a card asks and answers. */
export interface CardContent {
  id: string
  subjectId: string
  noteId: string
  /** The paragraph that answers it, for "Show me where". */
  paragraphId: string
  kind: CardKind
  question: string
  /** Shown as code under the question. */
  code?: string
  /** Nursing cards: four, one of which is the answer. */
  choices?: string[]
  answer: string
  rationale?: string
}

/** A calendar day where the student is, like "2027-01-19". */
export type Day = string

export interface Card extends CardContent {
  /** Days until the next review. Good doubles it. */
  gapDays: number
  dueDate: Day
  /** The day of the first review. A card without it is new. */
  startedOn?: Day
  /** When it was last rated, in milliseconds. */
  reviewedAt?: number
}

export type Rating = 'again' | 'hard' | 'good'
export type MissReason = 'misread' | 'unknown' | 'careless'

export interface Review {
  id: string
  cardId: string
  noteId: string
  subjectId: string
  rating: Rating
  reason?: MissReason
  reviewedAt: number
}

/** A paragraph from "Explain simpler". Kept so the same one isn't asked for twice. */
export interface Rewrite {
  paragraphId: string
  language: Language
  subjectId: string
  noteId: string
  text: string
}
