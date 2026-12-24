import type { z } from 'zod'
import type { ApiResult } from '../src/lib/apiResult.js'
import { countChars, MAX_BUILD_CHARS } from '../src/lib/chunks.js'
import { AiError } from './ai.js'
import { allowRequest, returnRequest } from './limits.js'

type AiMode = 'live' | 'mock' | 'off'

export function aiMode(): AiMode {
  const { AI_MODE, AI_BASE_URL, AI_MODEL } = process.env
  if (AI_MODE === 'mock') return 'mock'
  return AI_MODE === 'live' && AI_BASE_URL && AI_MODEL ? 'live' : 'off'
}

interface HasText {
  text: string
}

/** The checks every AI route shares. `run` only sees a request that passed them. */
export async function handle<In extends { chunks: HasText[] } | HasText, Out>(
  request: Request,
  input: z.ZodType<In>,
  run: (body: In) => Promise<Out>,
): Promise<Response> {
  const visitor = visitorOf(request)
  try {
    if (aiMode() === 'off') throw new AiError(503, "Gabay's AI is switched off right now. Everything already in your vault still works.")
    if (!allowRequest(visitor, Date.now())) {
      throw new AiError(429, 'That was a lot of requests. Please wait ten minutes and try again.')
    }
    const body = input.safeParse(await request.json().catch(() => null))
    if (!body.success) throw new AiError(400, 'Gabay could not read that request. Refresh the page and try again.')
    const sent: { chunks: HasText[] } | HasText = body.data
    if (countChars('chunks' in sent ? sent.chunks : [sent]) > MAX_BUILD_CHARS) {
      throw new AiError(413, 'That is too much text for one vault. Remove a file and try again.')
    }
    return reply({ success: true, data: await run(body.data) }, 200)
  } catch (error) {
    if (error instanceof AiError) {
      if (error.code === 'starting') returnRequest(visitor)
      return reply({ success: false, error: error.message, ...(error.code && { code: error.code }) }, error.status)
    }
    console.error('Unexpected error', error)
    return reply({ success: false, error: 'Something went wrong on our side. Please try again.' }, 500)
  }
}

function reply<T>(result: ApiResult<T>, status: number): Response {
  return Response.json(result, { status })
}

function visitorOf(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
}
