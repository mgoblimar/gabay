import { runOnServer } from '../server/ai.js'
import { aiMode, handle } from '../server/handler.js'
import { mockRewrite } from '../server/mock.js'
import { simplifyJob } from '../src/lib/ai/jobs.js'
import { SimplifyRequest } from '../src/lib/schemas.js'

/** "Explain simpler": one paragraph again, in easier words or another language. */
export function POST(request: Request): Promise<Response> {
  return handle(request, SimplifyRequest, async (body) => (aiMode() === 'mock' ? mockRewrite(body) : runOnServer(simplifyJob, body)))
}
