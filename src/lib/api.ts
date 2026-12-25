import { cardsJob, missedJob, noteJob, outlineJob, simplifyJob, spotJob, tidyJob } from './ai/jobs.js'
import { runJob, type RunOptions } from './ai/runJob.js'
import type { CardsDraft, CardsRequest, MissedDraft, MissedRequest, NoteDraft, NoteRequest, Outline, OutlineRequest, RewriteDraft, SimplifyRequest, SpotDraft, SpotRequest, TidyDraft, TidyRequest } from './schemas.js'

/** What the features ask the AI for, by name. */

export const requestOutline = (body: OutlineRequest): Promise<Outline> => runJob(outlineJob, body)

export const requestNote = (body: NoteRequest): Promise<NoteDraft> => runJob(noteJob, body)

export const requestCards = (body: CardsRequest): Promise<CardsDraft> => runJob(cardsJob, body)

export const requestRewrite = (body: SimplifyRequest): Promise<RewriteDraft> => runJob(simplifyJob, body)

export const requestWhyMissed = (body: MissedRequest, options?: RunOptions): Promise<MissedDraft> => runJob(missedJob, body, options)

export const requestTidy = (body: TidyRequest, options?: RunOptions): Promise<TidyDraft> => runJob(tidyJob, body, options)

export const requestSpot = (body: SpotRequest, options?: RunOptions): Promise<SpotDraft> => runJob(spotJob, body, options)
