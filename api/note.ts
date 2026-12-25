import { runOnServer } from '../server/ai.js'
import { aiMode, handle } from '../server/handler.js'
import { mockNote } from '../server/mock.js'
import { noteJob } from '../src/lib/ai/jobs.js'
import { NoteRequest } from '../src/lib/schemas.js'

/** Step 2 of a build, once per topic: write that topic's note. */
export function POST(request: Request): Promise<Response> {
  return handle(request, NoteRequest, async (body) => (aiMode() === 'mock' ? mockNote(body) : runOnServer(noteJob, body)))
}
