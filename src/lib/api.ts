import type { z } from 'zod'
import { whileStarting } from './aiStatus.js'
import type { ApiResult } from './apiResult.js'
import {
  CardsDraft,
  NoteDraft,
  Outline,
  RewriteDraft,
  type CardsRequest,
  type NoteRequest,
  type OutlineRequest,
  type SimplifyRequest,
} from './schemas.js'

/** Calls to our own server. Every error has a message a student can act on. */

export const WAIT_MS = 20_000
const MAX_WAITS = 60 // 20 minutes

export const requestOutline = (body: OutlineRequest): Promise<Outline> => post('/api/outline', body, Outline)

export const requestNote = (body: NoteRequest): Promise<NoteDraft> => post('/api/note', body, NoteDraft)

export const requestCards = (body: CardsRequest): Promise<CardsDraft> => post('/api/cards', body, CardsDraft)

export const requestRewrite = (body: SimplifyRequest): Promise<RewriteDraft> => post('/api/simplify', body, RewriteDraft)

async function post<T>(url: string, body: unknown, schema: z.ZodType<T>): Promise<T> {
  for (let i = 0; i < MAX_WAITS; i++) {
    const result = await send(url, body)
    if (result?.success) {
      const checked = schema.safeParse(result.data)
      if (checked.success) return checked.data
    }
    if (!result || result.success) throw new Error('The server gave an answer Gabay could not read. Please try again.')
    if (result.code !== 'starting') throw new Error(result.error)
    await whileStarting(new Promise((resolve) => setTimeout(resolve, WAIT_MS)))
  }
  throw new Error('The AI did not start. Please try again later.')
}

/** `null` means the answer wasn't ours, such as an error page from the host. */
async function send(url: string, body: unknown): Promise<ApiResult<unknown> | null> {
  let response: Response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch (cause) {
    throw new Error('Gabay could not reach the server. Check your connection and try again.', { cause })
  }
  const result: unknown = await response.json().catch(() => null)
  return isApiResult(result) ? result : null
}

function isApiResult(value: unknown): value is ApiResult<unknown> {
  if (typeof value !== 'object' || value === null || !('success' in value)) return false
  return value.success === true || ('error' in value && typeof value.error === 'string')
}
