import { z } from 'zod'

/** Asks any AI for one JSON answer and checks it. Every provider goes through
    here, so a small model in the browser is checked as strictly as a big one. */

/** One try each. A stuck answer gets stuck again unless the second try varies more. */
const TEMPERATURES = [0.2, 0.7]
/** A normal note is about 1,000. The cap ends a runaway answer in about a minute. */
const MAX_ANSWER_TOKENS = 4_000
/** Gemma can lose track of a closing quote, then write spaces until it runs out. */
const STUCK = ' '.repeat(60)

export interface Question<T> {
  name: string
  schema: z.ZodType<T>
  system: string
  user: string
  /** For short answers. A small model that rambles is then cut off early. */
  maxTokens?: number
}

/** The OpenAI chat format, which every provider understands. */
export interface ChatRequest {
  max_tokens: number
  temperature: number
  stop: string[]
  messages: { role: 'system' | 'user'; content: string }[]
  response_format: { type: 'json_schema'; json_schema: { name: string; schema: Record<string, unknown> } }
}

export interface ChatAnswer {
  text: string
  wasCutOff: boolean
}

/** What a provider has to do: send one request and return the text. */
export type Complete = (request: ChatRequest) => Promise<ChatAnswer>

/** The AI answered twice, and neither answer was usable. The message is safe to show. */
export class AnswerError extends Error {}

export async function askJson<T>({ name, schema, system, user, maxTokens = MAX_ANSWER_TOKENS }: Question<T>, complete: Complete): Promise<T> {
  const jsonSchema = z.toJSONSchema(schema)
  const request = {
    max_tokens: maxTokens,
    stop: [STUCK],
    messages: [
      // Providers enforce the schema but don't show it to the model, so we do.
      { role: 'system' as const, content: `${system}\n\nInside text, write quotation marks as “ and ”. Only code uses straight ones. Write math in plain text, like 2^d or n/2, never LaTeX.\n\nAnswer with JSON that fits this schema:\n${JSON.stringify(jsonSchema)}` },
      { role: 'user' as const, content: user },
    ],
    response_format: { type: 'json_schema' as const, json_schema: { name, schema: jsonSchema } },
  }

  let wasCutOff = false
  for (const temperature of TEMPERATURES) {
    const answer = await complete({ ...request, temperature })
    wasCutOff = answer.wasCutOff
    const checked = schema.safeParse(parseJson(answer.text))
    if (checked.success) return checked.data
    console.error(`AI answer for "${name}" had the wrong shape (temperature ${temperature})`, checked.error.issues.slice(0, 3))
  }
  throw new AnswerError(
    wasCutOff ? 'The AI answer was too long. Try fewer pages at a time.' : 'The AI gave an answer Gabay could not use. Please try again.',
  )
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined // the schema check then fails and we ask once more
  }
}
