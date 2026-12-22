import type { Chunk } from './chunks.js'
import type { CourseMode, KeyTerm, OutlineTopic, Priority } from './schemas.js'

/** What the browser stores. */

export interface Subject {
  id: string
  name: string
  mode: CourseMode
  /** Optional, in the student's words: "mostly essay", "problem solving". */
  examFormat: string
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
