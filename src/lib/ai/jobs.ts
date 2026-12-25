import type { z } from 'zod'
import {
  CardsDraft,
  HelloResult,
  MissedDraft,
  TidyDraft,
  NoteDraft,
  Outline,
  RewriteDraft,
  SpotDraft,
  type CardsRequest,
  type HelloRequest,
  type MissedRequest,
  type TidyRequest,
  type NoteRequest,
  type OutlineRequest,
  type SimplifyRequest,
  type SpotRequest,
} from '../schemas.js'
import { cardsAnswer, cardsPrompt } from './prompts/cards.js'
import { missedAnswer, missedPrompt } from './prompts/missed.js'
import { notePrompt } from './prompts/note.js'
import { outlinePrompt } from './prompts/outline.js'
import { noteAnswer, outlineAnswer } from './prompts/pages.js'
import { capitalized, tidyAnswer, tidyPrompt } from './prompts/tidy.js'
import { rewriteAnswer, simplifyPrompt } from './prompts/simplify.js'
import { spotAnswer, spotPrompt } from './prompts/spot.js'

/** Everything Gabay asks an AI to do. A provider only has to run a job; it
    doesn't know what a note or a card is. */
export interface Job<In, Raw, Out> {
  /** Also the name of the server route that runs it: /api/<name>. */
  name: string
  /** Small jobs can run in the browser. Big ones need a bigger model. */
  size: 'small' | 'big'
  /** For jobs with a short answer. */
  maxTokens?: number
  prompt: (input: In) => { system: string; user: string }
  /** The shape the model must fill in, and how to turn it into the result. */
  answer: (input: In) => { schema: z.ZodType<Raw>; toResult: (raw: Raw) => Out }
  /** The finished result, for checking what our own server sends back. */
  result: z.ZodType<Out>
}

/** Lets TypeScript work out a job's types from its functions. */
const defineJob = <In, Raw, Out>(job: Job<In, Raw, Out>): Job<In, Raw, Out> => job

export const outlineJob = defineJob({
  name: 'outline',
  size: 'big',
  prompt: outlinePrompt,
  answer: ({ chunks }: OutlineRequest) => outlineAnswer(chunks),
  result: Outline,
})

export const noteJob = defineJob({
  name: 'note',
  size: 'big',
  prompt: notePrompt,
  answer: ({ chunks }: NoteRequest) => noteAnswer(chunks),
  result: NoteDraft,
})

export const cardsJob = defineJob({
  name: 'cards',
  size: 'big',
  prompt: cardsPrompt,
  answer: ({ mode, chunks }: CardsRequest) => cardsAnswer(mode, chunks),
  result: CardsDraft,
})

export const simplifyJob = defineJob({
  name: 'simplify',
  size: 'big',
  prompt: simplifyPrompt,
  answer: ({ text }: SimplifyRequest) => ({ schema: rewriteAnswer(text), toResult: (draft: RewriteDraft) => draft }),
  result: RewriteDraft,
})

/** "Why did I miss it?": one or two sentences about one missed card. */
export const missedJob = defineJob({
  name: 'missed',
  size: 'small',
  maxTokens: 250,
  prompt: missedPrompt,
  answer: (input: MissedRequest) => ({ schema: missedAnswer(input), toResult: (draft: MissedDraft) => draft }),
  result: MissedDraft,
})

/** "Tidy my notes": rough notes as clear lines, with nothing added or lost. */
export const tidyJob = defineJob({
  name: 'tidy',
  size: 'small',
  maxTokens: 400,
  prompt: tidyPrompt,
  answer: ({ text }: TidyRequest) => ({ schema: tidyAnswer(text), toResult: ({ lines }: TidyDraft) => ({ lines: lines.map(capitalized) }) }),
  result: TidyDraft,
})

/** "Check what you remember": one sentence against the note. It is big because the
    browser model missed 7 of 18 mistakes and called 2 of 18 correct lines wrong. */
export const spotJob = defineJob({
  name: 'spot',
  size: 'big',
  maxTokens: 300,
  prompt: spotPrompt,
  answer: (input: SpotRequest) => spotAnswer(input),
  result: SpotDraft,
})

/** The smallest possible job, for "Test connection" in Settings. */
export const helloJob = defineJob({
  name: 'hello',
  size: 'small',
  maxTokens: 50,
  prompt: ({ text }: HelloRequest) => ({ system: 'Answer with isReady set to true.', user: text }),
  answer: () => ({ schema: HelloResult, toResult: (result: HelloResult) => result }),
  result: HelloResult,
})
