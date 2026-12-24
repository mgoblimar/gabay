import { sortNotes } from './sortNotes.js'
import type { Note, Review } from './types.js'

/** How well a topic is known, worked out from its reviews. Nothing here is stored. */

const COUNTED_REVIEWS = 10
const OKAY_FROM = 0.5
const STRONG_FROM = 0.8

export type ScoreLevel = 'weak' | 'okay' | 'strong' | 'unreviewed'

export interface TopicScore {
  note: Note
  /** The share of Good answers, from 0 to 1. Missing when nothing counts yet. */
  score: number | undefined
  level: ScoreLevel
}

/** Misreading or slipping doesn't mean the topic is unknown. */
const isCounted = ({ reason }: Review) => reason !== 'misread' && reason !== 'careless'

/** The share of Good answers over the last 10 counted reviews of one note. */
export function topicScore(reviews: Review[]): number | undefined {
  const latest = reviews
    .filter(isCounted)
    .toSorted((a, b) => b.reviewedAt - a.reviewedAt)
    .slice(0, COUNTED_REVIEWS)
  if (latest.length === 0) return undefined
  return latest.filter((review) => review.rating === 'good').length / latest.length
}

export function scoreLevel(score: number | undefined): ScoreLevel {
  if (score === undefined) return 'unreviewed'
  if (score < OKAY_FROM) return 'weak'
  return score < STRONG_FROM ? 'okay' : 'strong'
}

/** With at most 10 reviews, rounding never crosses 50% or 80%. A test checks every case. */
export const percentOf = (score: number) => Math.round(score * 100)

/** Weakest first and topics without a score last. A tie goes to the more important topic. */
export function scoreTopics(notes: Note[], reviews: Review[]): TopicScore[] {
  return sortNotes(notes)
    .map((note) => {
      const score = topicScore(reviews.filter((review) => review.noteId === note.id))
      return { note, score, level: scoreLevel(score) }
    })
    .toSorted((a, b) => (a.score ?? 2) - (b.score ?? 2)) // 2 is above any real score
}

export const isWeakOrOkay = ({ level }: TopicScore) => level === 'weak' || level === 'okay'

/** The topics to work on next. */
export function weakestTopics(notes: Note[], reviews: Review[], count: number): TopicScore[] {
  return scoreTopics(notes, reviews).filter(isWeakOrOkay).slice(0, count)
}
