import { z } from 'zod'

/** The shapes the browser and the server agree on.
    AI answers are checked against these before anything is saved. */

/** other = any course without cards of its own style */
export const CourseMode = z.enum(['cs', 'nursing', 'other'])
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

export const CardKind = z.enum(['definition', 'output', 'bug', 'big-o', 'situation'])
export type CardKind = z.infer<typeof CardKind>

export const MAX_CARDS = 8
export const CardsDraft = z.object({
  cards: z
    .array(
      z.object({
        /** The number of the paragraph that answers it. */
        paragraph: z.number().int(),
        kind: CardKind,
        question: filledText,
        code: noteText.optional(),
        answer: filledText,
        wrongChoices: z.array(filledText).length(3).optional(),
        rationale: filledText.optional(),
      }),
    )
    .min(1)
    .max(MAX_CARDS),
})
export type CardsDraft = z.infer<typeof CardsDraft>

/* Limits on what a request may hold, so one visitor can't send the AI endless text. */
export const MAX_TITLE_CHARS = 80
export const MAX_SUMMARY_CHARS = 2_000
const MAX_PAGES = 2_000

const RequestChunk = z.object({ n: z.number().int().positive(), text: z.string() })

export const OutlineRequest = z.object({
  mode: CourseMode,
  examFormat: z.string().max(500),
  existingTitles: z.array(z.string().max(MAX_TITLE_CHARS)).max(500),
  chunks: z.array(RequestChunk).min(1).max(MAX_PAGES),
})
export type OutlineRequest = z.infer<typeof OutlineRequest>

export const NoteRequest = z.object({
  mode: CourseMode,
  examFormat: z.string().max(500),
  topic: OutlineTopic.extend({
    title: filledText.max(MAX_TITLE_CHARS),
    summary: filledText.max(MAX_SUMMARY_CHARS),
    chunks: OutlineTopic.shape.chunks.max(MAX_PAGES),
  }),
  titles: z.array(z.string().max(MAX_TITLE_CHARS)).max(500),
  chunks: z.array(RequestChunk).min(1).max(MAX_PAGES),
})
export type NoteRequest = z.infer<typeof NoteRequest>

export const MAX_PARAGRAPHS = 100

/** The chunks here are the paragraphs of a finished note. */
export const CardsRequest = z.object({
  mode: CourseMode,
  examFormat: z.string().max(500),
  title: filledText.max(MAX_TITLE_CHARS),
  chunks: z.array(RequestChunk.extend({ isCode: z.boolean() })).min(1).max(MAX_PARAGRAPHS),
})
export type CardsRequest = z.infer<typeof CardsRequest>

export const Language = z.enum(['english', 'taglish', 'bisaya'])
export type Language = z.infer<typeof Language>

/** Several times a long paragraph. */
const MAX_PARAGRAPH_CHARS = 4_000

export const SimplifyRequest = z.object({
  mode: CourseMode,
  language: Language,
  title: filledText.max(MAX_TITLE_CHARS),
  text: filledText.max(MAX_PARAGRAPH_CHARS),
})
export type SimplifyRequest = z.infer<typeof SimplifyRequest>

export const RewriteDraft = z.object({ text: filledText })
export type RewriteDraft = z.infer<typeof RewriteDraft>

const cardText = filledText.max(2_000)

/** One missed card, and the paragraph (`text`) that answers it. */
export const MissedRequest = z.object({
  question: cardText,
  code: cardText.optional(),
  answer: cardText,
  /** The wrong choice the student picked, or what they typed. */
  chosen: cardText,
  text: filledText.max(MAX_PARAGRAPH_CHARS),
})
export type MissedRequest = z.infer<typeof MissedRequest>

export const MissedDraft = z.object({ text: filledText })
export type MissedDraft = z.infer<typeof MissedDraft>

export const MAX_TIDY_CHARS = 600

/** One part of a student's pasted notes. */
export const TidyRequest = z.object({ text: filledText.max(MAX_TIDY_CHARS) })
export type TidyRequest = z.infer<typeof TidyRequest>

export const TidyDraft = z.object({ lines: z.array(filledText).min(1).max(100) })
export type TidyDraft = z.infer<typeof TidyDraft>

export const MAX_CHECK_CHARS = 20_000
export const MAX_SAID_CHARS = 300

/** One sentence a student remembers (`said`), and the note's text. */
export const SpotRequest = z.object({
  text: filledText.max(MAX_CHECK_CHARS),
  said: filledText.max(MAX_SAID_CHARS),
  /** Asks in another way, to confirm a difference before the student sees it. */
  isSecondLook: z.boolean(),
})
export type SpotRequest = z.infer<typeof SpotRequest>

export const SpotDraft = z.object({
  verdict: z.enum(['same', 'different', 'none']),
  /** The note's own words, or empty if the AI's quote isn't in the note. */
  quote: z.string(),
  compare: z.string(),
})
export type SpotDraft = z.infer<typeof SpotDraft>

export const HelloRequest = z.object({ text: z.literal('Hello') })
export type HelloRequest = z.infer<typeof HelloRequest>

export const HelloResult = z.object({ isReady: z.literal(true) })
export type HelloResult = z.infer<typeof HelloResult>
