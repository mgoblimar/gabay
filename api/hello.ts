import { runOnServer } from '../server/ai.js'
import { aiMode, handle } from '../server/handler.js'
import { mockHello } from '../server/mock.js'
import { helloJob } from '../src/lib/ai/jobs.js'
import { HelloRequest } from '../src/lib/schemas.js'

/** "Test connection" in Settings: a real answer of a few words. */
export function POST(request: Request): Promise<Response> {
  return handle(request, HelloRequest, async (body) => (aiMode() === 'mock' ? mockHello() : runOnServer(helloJob, body)))
}
