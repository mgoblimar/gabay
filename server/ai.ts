import { z } from 'zod'
import type { ApiErrorCode } from '../src/lib/apiResult.js'

/** The only file that talks to the AI. It uses the OpenAI chat format, which
    Gemma on Modal and Meta's API both understand, so changing provider means
    changing environment variables, not code. */

/** One try each. A stuck answer gets stuck again unless the second try varies more. */
const TEMPERATURES = [0.2, 0.7]
const TIMEOUT_MS = 120_000
/** A normal note is about 1,000. The cap ends a runaway answer in about a minute. */
const MAX_ANSWER_TOKENS = 4_000
/** Gemma can lose track of a closing quote, then write spaces until it runs out. */
const STUCK = ' '.repeat(60)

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

interface AskOptions<T> {
  name: string
  schema: z.ZodType<T>
  system: string
  user: string
}

const ChatAnswer = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string().nullable() }), finish_reason: z.string().nullable() })).min(1),
})

export async function askModel<T>({ name, schema, system, user }: AskOptions<T>): Promise<T> {
  const jsonSchema = z.toJSONSchema(schema)
  const body = {
    model: process.env.AI_MODEL,
    max_tokens: MAX_ANSWER_TOKENS,
    stop: [STUCK],
    messages: [
      // The server enforces the schema but doesn't show it to the model, so we do.
      { role: 'system', content: `${system}\n\nInside text, write quotation marks as “ and ”. Only code uses straight ones. Write math in plain text, like 2^d or n/2, never LaTeX.\n\nAnswer with JSON that fits this schema:\n${JSON.stringify(jsonSchema)}` },
      { role: 'user', content: user },
    ],
    response_format: { type: 'json_schema', json_schema: { name, schema: jsonSchema } },
  }

  let wasCutOff = false
  for (const temperature of TEMPERATURES) {
    const answer = await requestAnswer(JSON.stringify({ ...body, temperature }))
    wasCutOff = answer.wasCutOff
    const checked = schema.safeParse(parseJson(answer.text))
    if (checked.success) return checked.data
    console.error(`AI answer for "${name}" had the wrong shape (temperature ${temperature})`, checked.error.issues.slice(0, 3))
  }
  if (wasCutOff) throw new AiError(502, 'The AI answer was too long. Try fewer pages at a time.')
  throw new AiError(502, 'The AI gave an answer Gabay could not use. Please try again.')
}

async function requestAnswer(body: string): Promise<{ text: string; wasCutOff: boolean }> {
  const response = await send(body)
  if (response.status === 503) throw new AiError(503, 'The AI is starting up. This can take a few minutes.', 'starting')
  if (response.status === 400 && /context length/i.test(await response.text())) {
    throw new AiError(413, 'That is too much text for the AI to read at once. Try fewer pages.')
  }
  if (!response.ok) {
    // The provider's own message stays out of logs and answers: it can repeat the key.
    console.error(`AI server answered ${response.status}`)
    throw new AiError(502, 'The AI service had a problem. Please try again in a moment.')
  }

  const answer = ChatAnswer.safeParse(await response.json().catch(() => null))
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

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined // the schema check then fails and we ask once more
  }
}
