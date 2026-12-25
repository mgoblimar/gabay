import { askModel } from '../server/ai.js'
import { aiMode, handle } from '../server/handler.js'
import { mockNote } from '../server/mock.js'
import { notePrompt } from '../src/lib/ai/prompts/note.js'
import { noteAnswer } from '../src/lib/ai/prompts/pages.js'
import { NoteRequest } from '../src/lib/schemas.js'

/** Step 2 of a build, once per topic: write that topic's note. */
export function POST(request: Request): Promise<Response> {
  return handle(request, NoteRequest, async (body) => {
    if (aiMode() === 'mock') return mockNote(body)
    const { schema, toResult } = noteAnswer(body.chunks)
    return toResult(await askModel({ name: 'note', schema, ...notePrompt(body) }))
  })
}
