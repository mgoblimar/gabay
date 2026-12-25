import { z } from 'zod'
import { AnswerError, askJson, type ChatAnswer, type ChatRequest, type Question } from '../src/lib/ai/askJson.js'
import type { Job } from '../src/lib/ai/jobs.js'
import type { ApiErrorCode } from '../src/lib/apiResult.js'

/** The only server file that talks to the AI. It uses the OpenAI chat format, which
    Gemma on Modal and Meta's API both understand, so changing provider means
    changing environment variables, not code. */

const TIMEOUT_MS = 120_000

/** An error whose message is safe to show a student. */
export class AiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: ApiErrorCode,
  ) {
    super(message)
  }
}

const ChatReply = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string().nullable() }), finish_reason: z.string().nullable() })).min(1),
})

/** Runs one of Gabay's jobs with the hosted AI. */
export async function runOnServer<In, Raw, Out>(job: Job<In, Raw, Out>, input: In): Promise<Out> {
  const { schema, toResult } = job.answer(input)
  return toResult(await askModel({ name: job.name, schema, maxTokens: job.maxTokens, ...job.prompt(input) }))
}

export async function askModel<T>(question: Question<T>): Promise<T> {
  try {
    return await askJson(question, requestAnswer)
  } catch (error) {
    throw error instanceof AnswerError ? new AiError(502, error.message, 'unusable') : error
  }
}

async function requestAnswer(request: ChatRequest): Promise<ChatAnswer> {
  const response = await send(JSON.stringify({ model: process.env.AI_MODEL, ...request }))
  if (response.status === 503) throw new AiError(503, 'The AI is starting up. This can take a few minutes.', 'starting')
  if (response.status === 400 && /context length/i.test(await response.text())) {
    throw new AiError(413, 'That is too much text for the AI to read at once. Try fewer pages.')
  }
  if (!response.ok) {
    // The provider's own message stays out of logs and answers: it can repeat the key.
    console.error(`AI server answered ${response.status}`)
    throw new AiError(502, 'The AI service had a problem. Please try again in a moment.')
  }

  const answer = ChatReply.safeParse(await response.json().catch(() => null))
  const choice = answer.data?.choices[0]
  if (!choice) throw new AiError(502, 'The AI service had a problem. Please try again in a moment.')
  return { text: choice.message.content ?? '', wasCutOff: choice.finish_reason === 'length' }
}

async function send(body: string): Promise<Response> {
  try {
    return await fetch(`${process.env.AI_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...loginHeaders() },
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (error) {
    const isTimeout = error instanceof DOMException && error.name === 'TimeoutError'
    console.error(isTimeout ? 'AI request timed out' : 'AI server could not be reached')
    throw isTimeout
      ? new AiError(504, 'The AI took too long to answer. Please try again.')
      : new AiError(502, 'The AI service could not be reached. Please try again in a moment.')
  }
}

function loginHeaders(): Record<string, string> {
  const { AI_MODAL_KEY, AI_MODAL_SECRET, AI_API_KEY } = process.env
  if (AI_MODAL_KEY && AI_MODAL_SECRET) return { 'Modal-Key': AI_MODAL_KEY, 'Modal-Secret': AI_MODAL_SECRET }
  return AI_API_KEY ? { Authorization: `Bearer ${AI_API_KEY}` } : {}
}
