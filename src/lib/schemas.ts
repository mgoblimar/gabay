import { z } from 'zod'

/** The shapes the browser and the server agree on.
    AI answers are checked against these before anything is saved. */

export const CourseMode = z.enum(['cs', 'nursing'])
export type CourseMode = z.infer<typeof CourseMode>

/** 3 = study first */
export const Priority = z.literal([1, 2, 3])
export type Priority = z.infer<typeof Priority>

const filledText = z.string().trim().min(1)

/** Not trimmed: spaces at the start matter in code. */
const noteText = z.string().refine((text) => text.trim() !== '')

export const OutlineTopic = z.object({
  title: filledText,
  summary: filledText,
  priority: Priority,
  chunks: z.array(z.number().int()),
})
export type OutlineTopic = z.infer<typeof OutlineTopic>

export const MAX_TOPICS = 20
/** No topics is a fair answer for pages with only exercises. */
export const Outline = z.object({ topics: z.array(OutlineTopic).max(MAX_TOPICS) })
export type Outline = z.infer<typeof Outline>

export const KeyTerm = z.object({ term: filledText, meaning: filledText })
export type KeyTerm = z.infer<typeof KeyTerm>

export const NoteDraft = z.object({
  paragraphs: z.array(z.object({ text: noteText, isCode: z.boolean(), chunk: z.number().int() })).min(1),
  keyTerms: z.array(KeyTerm),
})
export type NoteDraft = z.infer<typeof NoteDraft>

const RequestChunk = z.object({ n: z.number().int().positive(), text: z.string() })

export const OutlineRequest = z.object({
  mode: CourseMode,
  examFormat: z.string().max(500),
  existingTitles: z.array(z.string().max(80)).max(500),
  chunks: z.array(RequestChunk).min(1),
})
export type OutlineRequest = z.infer<typeof OutlineRequest>

export const NoteRequest = z.object({
  mode: CourseMode,
  examFormat: z.string().max(500),
  topic: OutlineTopic,
  titles: z.array(z.string().max(80)).max(500),
  chunks: z.array(RequestChunk).min(1),
})
export type NoteRequest = z.infer<typeof NoteRequest>
