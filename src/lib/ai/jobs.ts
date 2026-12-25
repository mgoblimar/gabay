import type { z } from 'zod'
import {
  CardsDraft,
  NoteDraft,
  Outline,
  RewriteDraft,
  type CardsRequest,
  type NoteRequest,
  type OutlineRequest,
  type SimplifyRequest,
} from '../schemas.js'
import { cardsAnswer, cardsPrompt } from './prompts/cards.js'
import { notePrompt } from './prompts/note.js'
import { outlinePrompt } from './prompts/outline.js'
import { noteAnswer, outlineAnswer } from './prompts/pages.js'
import { rewriteAnswer, simplifyPrompt } from './prompts/simplify.js'

/** Everything Gabay asks an AI to do. A provider only has to run a job; it
    doesn't know what a note or a card is. */
export interface Job<In, Raw, Out> {
  /** Also the name of the server route that runs it: /api/<name>. */
  name: string
  /** Small jobs can run in the browser. Big ones need a bigger model. */
  size: 'small' | 'big'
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
