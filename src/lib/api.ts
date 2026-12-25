import { cardsJob, noteJob, outlineJob, simplifyJob } from './ai/jobs.js'
import { runJob } from './ai/runJob.js'
import type { CardsDraft, CardsRequest, NoteDraft, NoteRequest, Outline, OutlineRequest, RewriteDraft, SimplifyRequest } from './schemas.js'

/** What the features ask the AI for, by name. */

export const requestOutline = (body: OutlineRequest): Promise<Outline> => runJob(outlineJob, body)

export const requestNote = (body: NoteRequest): Promise<NoteDraft> => runJob(noteJob, body)

export const requestCards = (body: CardsRequest): Promise<CardsDraft> => runJob(cardsJob, body)

export const requestRewrite = (body: SimplifyRequest): Promise<RewriteDraft> => runJob(simplifyJob, body)
