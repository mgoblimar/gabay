import { runOnServer } from '../server/ai.js'
import { aiMode, handle } from '../server/handler.js'
import { mockMissed } from '../server/mock.js'
import { missedJob } from '../src/lib/ai/jobs.js'
import { MissedRequest } from '../src/lib/schemas.js'

/** "Why did I miss it?" for students without the browser model. */
export function POST(request: Request): Promise<Response> {
  return handle(request, MissedRequest, async (body) => (aiMode() === 'mock' ? mockMissed(body) : runOnServer(missedJob, body)))
}
