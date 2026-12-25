import { runOnServer } from '../server/ai.js'
import { aiMode, handle } from '../server/handler.js'
import { mockSpot } from '../server/mock.js'
import { spotJob } from '../src/lib/ai/jobs.js'
import { SpotRequest } from '../src/lib/schemas.js'

/** "Check what you remember": one sentence against the note. */
export function POST(request: Request): Promise<Response> {
  return handle(request, SpotRequest, async (body) => (aiMode() === 'mock' ? mockSpot(body) : runOnServer(spotJob, body)))
}
