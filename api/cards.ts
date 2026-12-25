import { runOnServer } from '../server/ai.js'
import { aiMode, handle } from '../server/handler.js'
import { mockCards } from '../server/mock.js'
import { cardsJob } from '../src/lib/ai/jobs.js'
import { CardsRequest } from '../src/lib/schemas.js'

/** Step 3 of a build, once per note: write flashcards about a finished note. */
export function POST(request: Request): Promise<Response> {
  return handle(request, CardsRequest, async (body) => (aiMode() === 'mock' ? mockCards(body) : runOnServer(cardsJob, body)))
}
