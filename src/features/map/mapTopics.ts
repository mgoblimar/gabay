import { nextReviewDay, reviewQueue, type ExamDays } from '../../lib/schedule'
import { scoreTopics, type TopicScore } from '../../lib/score'
import type { Card, Day, Note, Review } from '../../lib/types'
import { findLinks } from './layoutMap'

/** A topic's score, plus what the student can do about it today. */
export interface MapTopic extends TopicScore {
  /** Cards that `/review/:noteId` would show now. */
  dueCount: number
  nextDay: Day | undefined
  linkedWith: string[]
}

/** One subject's topics, weakest first. */
export function mapTopics(notes: Note[], reviews: Review[], cards: Card[], today: Day, exams: ExamDays): MapTopic[] {
  const links = findLinks(notes)
  const titleOf = (id: string) => notes.find((note) => note.id === id)!.title
  return scoreTopics(notes, reviews).map((topic) => {
    const { id } = topic.note
    const own = cards.filter((card) => card.noteId === id)
    return {
      ...topic,
      dueCount: reviewQueue(own, notes, today, Infinity, exams).length,
      nextDay: nextReviewDay(own, today, exams),
      linkedWith: links.filter((pair) => pair.includes(id)).map(([a, b]) => titleOf(a === id ? b : a)),
    }
  })
}
