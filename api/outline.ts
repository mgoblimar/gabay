import { askModel } from '../server/ai.js'
import { aiMode, handle } from '../server/handler.js'
import { mockOutline } from '../server/mock.js'
import { outlinePrompt } from '../server/prompts/outline.js'
import { outlineAnswer } from '../server/prompts/pages.js'
import { OutlineRequest } from '../src/lib/schemas.js'

/** Step 1 of a build: which topics are in this material? */
export function POST(request: Request): Promise<Response> {
  return handle(request, OutlineRequest, async (body) => {
    if (aiMode() === 'mock') return mockOutline(body)
    const { schema, toResult } = outlineAnswer(body.chunks)
    return toResult(await askModel({ name: 'outline', schema, ...outlinePrompt(body) }))
  })
}
