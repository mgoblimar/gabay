import { askModel } from '../server/ai.js'
import { aiMode, handle } from '../server/handler.js'
import { mockCards } from '../server/mock.js'
import { cardsAnswer, cardsPrompt } from '../src/lib/ai/prompts/cards.js'
import { CardsRequest } from '../src/lib/schemas.js'

/** Step 3 of a build, once per note: write flashcards about a finished note. */
export function POST(request: Request): Promise<Response> {
  return handle(request, CardsRequest, async (body) => {
    if (aiMode() === 'mock') return mockCards(body)
    const { schema, toResult } = cardsAnswer(body.mode, body.chunks)
    return toResult(await askModel({ name: 'cards', schema, ...cardsPrompt(body) }))
  })
}
