import { countOf } from './countOf.js'
import { sortNotes } from './sortNotes.js'
import type { Note, Review } from './types.js'

/** How well a topic is known, worked out from its reviews. Nothing here is stored. */

const COUNTED_REVIEWS = 10
/** One or two answers say more about luck than about the topic. */
export const MIN_ANSWERS = 3
const OKAY_FROM = 0.5
const STRONG_FROM = 0.8

export type ScoreLevel = 'weak' | 'okay' | 'strong' | 'unreviewed'

export interface TopicScore {
  note: Note
  /** The share of Good answers, from 0 to 1. Missing until there are enough answers. */
  score: number | undefined
  level: ScoreLevel
  /** How many answers count. */
  answers: number
}

/** Misreading or slipping doesn't mean the topic is unknown. */
const isCounted = ({ reason }: Review) => reason !== 'misread' && reason !== 'careless'

/** The share of Good answers over the last 10 counted reviews of one note.
    `undefined` means there are too few to say. */
export function topicScore(reviews: Review[]): number | undefined {
  const latest = reviews
    .filter(isCounted)
    .toSorted((a, b) => b.reviewedAt - a.reviewedAt)
    .slice(0, COUNTED_REVIEWS)
  if (latest.length < MIN_ANSWERS) return undefined
  return latest.filter((review) => review.rating === 'good').length / latest.length
}

export function scoreLevel(score: number | undefined): ScoreLevel {
  if (score === undefined) return 'unreviewed'
  if (score < OKAY_FROM) return 'weak'
  return score < STRONG_FROM ? 'okay' : 'strong'
}

const LEVEL_NAMES = { weak: 'Weak', okay: 'Okay', strong: 'Strong' } as const

/** "Weak: 0% Good". The verdict comes first, and Good is the button's own name:
    "0% weak" reads as "not weak", and "0% right" would be untrue after Hard. */
export function scoreText({ score, level, answers }: TopicScore): string {
  if (score !== undefined && level !== 'unreviewed') return `${LEVEL_NAMES[level]}: ${percentOf(score)}% Good`
  return answers === 0 ? 'No score yet' : `Score after ${countOf(MIN_ANSWERS - answers, 'more answer')}`
}

/** With at most 10 reviews, rounding never crosses 50% or 80%. A test checks every case. */
export const percentOf = (score: number) => Math.round(score * 100)

/** Weakest first and topics without a score last. A tie goes to the more important topic. */
export function scoreTopics(notes: Note[], reviews: Review[]): TopicScore[] {
  return sortNotes(notes)
    .map((note) => {
      const own = reviews.filter((review) => review.noteId === note.id)
      const score = topicScore(own)
      return { note, score, level: scoreLevel(score), answers: own.filter(isCounted).length }
    })
    .toSorted((a, b) => (a.score ?? 2) - (b.score ?? 2)) // 2 is above any real score
}

export const isWeakOrOkay = ({ level }: TopicScore) => level === 'weak' || level === 'okay'

/** The topics to work on next. */
export function weakestTopics(notes: Note[], reviews: Review[], count: number): TopicScore[] {
  return scoreTopics(notes, reviews).filter(isWeakOrOkay).slice(0, count)
}
