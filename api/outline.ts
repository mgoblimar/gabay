import { askModel } from '../server/ai.js'
import { aiMode, handle } from '../server/handler.js'
import { mockOutline } from '../server/mock.js'
import { outlinePrompt } from '../server/prompts/outline.js'
import { Outline, OutlineRequest } from '../src/lib/schemas.js'

/** Step 1 of a build: which topics are in this material? */
export function POST(request: Request): Promise<Response> {
  return handle(request, OutlineRequest, async (body) =>
    aiMode() === 'mock' ? mockOutline(body) : askModel({ name: 'outline', schema: Outline, ...outlinePrompt(body) }),
  )
}
