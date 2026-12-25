import { askModel } from '../server/ai.js'
import { aiMode, handle } from '../server/handler.js'
import { mockRewrite } from '../server/mock.js'
import { rewriteAnswer, simplifyPrompt } from '../src/lib/ai/prompts/simplify.js'
import { SimplifyRequest } from '../src/lib/schemas.js'

/** "Explain simpler": one paragraph again, in easier words or another language. */
export function POST(request: Request): Promise<Response> {
  return handle(request, SimplifyRequest, async (body) => {
    if (aiMode() === 'mock') return mockRewrite(body)
    return askModel({ name: 'rewrite', schema: rewriteAnswer(body.text), ...simplifyPrompt(body) })
  })
}
