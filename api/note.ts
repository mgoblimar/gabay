import { askModel } from '../server/ai.js'
import { aiMode, handle } from '../server/handler.js'
import { mockNote } from '../server/mock.js'
import { notePrompt } from '../server/prompts/note.js'
import { NoteDraft, NoteRequest } from '../src/lib/schemas.js'

/** Step 2 of a build, once per topic: write that topic's note. */
export function POST(request: Request): Promise<Response> {
  return handle(request, NoteRequest, async (body) =>
    aiMode() === 'mock' ? mockNote(body) : askModel({ name: 'note', schema: NoteDraft, ...notePrompt(body) }),
  )
}
