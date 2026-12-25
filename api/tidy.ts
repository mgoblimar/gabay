import { runOnServer } from '../server/ai.js'
import { aiMode, handle } from '../server/handler.js'
import { mockTidy } from '../server/mock.js'
import { tidyJob } from '../src/lib/ai/jobs.js'
import { TidyRequest } from '../src/lib/schemas.js'

/** "Tidy my notes" for students without the browser model. */
export function POST(request: Request): Promise<Response> {
  return handle(request, TidyRequest, async (body) => (aiMode() === 'mock' ? mockTidy(body) : runOnServer(tidyJob, body)))
}
