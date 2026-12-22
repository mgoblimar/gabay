import { db, failTopic, finishTopic, retryFailedTopics, saveNewBuild } from '../../data/db'
import { requestNote, requestOutline } from '../../lib/api'
import { countChars, MAX_BUILD_CHARS, toChunks, type Chunk } from '../../lib/chunks'
import { removeDeadLinks } from '../../lib/links'
import type { NoteDraft, OutlineTopic } from '../../lib/schemas'
import { cleanTitle, makeTitlesUnique } from '../../lib/titles'
import type { Note, PendingTopic, Source, Subject } from '../../lib/types'
import { setBuildState } from './buildState'

/** Turns sources into notes in two steps: one request lists the topics, then
    one request per topic writes its note. Topics are saved in between, so
    closing the tab loses nothing that was finished. */

const NOTES_AT_ONCE = 3
const MAX_TITLES = 500
const SAVE_FAILED = 'Your browser could not save this vault. Free up space or leave private mode, then try again.'

interface BuildInput {
  subject: Subject
  sources: Source[]
  /** Called once the topics are saved, before their notes are written. */
  onSaved?: () => void
}

export async function startBuild({ subject, sources, onSaved }: BuildInput): Promise<void> {
  const chunks = toChunks(sources)
  if (countChars(chunks) > MAX_BUILD_CHARS) {
    throw new Error('That is too much text for one build. Remove a file and add it in a second build.')
  }

  const existingTitles = await stored(() => titlesIn(subject.id))
  const { topics } = await requestOutline({
    mode: subject.mode,
    examFormat: subject.examFormat,
    existingTitles: existingTitles.slice(0, MAX_TITLES),
    chunks: chunks.map(forRequest),
  })

  const pending = toPending(topics, chunks, subject.id, existingTitles)
  if (pending.length === 0) {
    throw new Error('Gabay could not find topics in these files. Try different pages or paste the text.')
  }
  await stored(() => saveNewBuild({ subject, sources, pending }))
  const run = runPending(subject.id)
  onSaved?.()
  await run
}

/** Titles are settled here, before any note is written, so notes can link to
    each other by title whatever order they finish in. */
function toPending(topics: OutlineTopic[], chunks: Chunk[], subjectId: string, taken: string[]): PendingTopic[] {
  const usable = topics
    .map((topic) => ({ topic, chunks: chunks.filter((chunk) => topic.chunks.includes(chunk.n)) }))
    .filter((item) => item.chunks.length > 0)
  const titles = makeTitlesUnique(usable.map((item) => cleanTitle(item.topic.title)), taken)
  return usable.map((item, i) => ({
    id: crypto.randomUUID(),
    subjectId,
    topic: { ...item.topic, title: titles[i]!, chunks: item.chunks.map((chunk) => chunk.n) },
    chunks: item.chunks,
    status: 'waiting',
  }))
}

const running = new Map<string, Promise<void>>()

/** Writes every waiting or failed topic of a subject. Calling it again during
    a run joins that run, which also picks up topics added meanwhile. */
export async function runPending(subjectId: string): Promise<void> {
  await stored(() => retryFailedTopics(subjectId))
  const current = running.get(subjectId)
  if (current) return current

  const started = new Set<string>()
  const workers = Array.from({ length: NOTES_AT_ONCE }, () => writeNotes(subjectId, started))
  const run = track(subjectId, Promise.all(workers))
  running.set(subjectId, run)
  return run
}

/** Tells the screens when a run starts, ends or breaks. */
async function track(subjectId: string, work: Promise<unknown>): Promise<void> {
  setBuildState(subjectId, { isRunning: true })
  try {
    await work
    setBuildState(subjectId, { isRunning: false })
  } catch (cause) {
    setBuildState(subjectId, { isRunning: false, error: cause instanceof Error ? cause.message : SAVE_FAILED })
    throw cause
  } finally {
    running.delete(subjectId)
  }
}

/** One worker: takes the next topic until none are waiting. */
async function writeNotes(subjectId: string, started: Set<string>): Promise<void> {
  for (;;) {
    const all = await stored(() => db.pending.where({ subjectId }).toArray())
    const next = all
      .toSorted((a, b) => b.topic.priority - a.topic.priority)
      .find((pending) => pending.status === 'waiting' && !started.has(pending.id))
    if (!next) return

    started.add(next.id) // no await since `find`, so two workers can't take the same topic
    await writeNote(next)
    started.delete(next.id) // allows a retry of a failed topic during this run
  }
}

async function writeNote(pending: PendingTopic): Promise<void> {
  const [subject, titles] = await stored(() => Promise.all([db.subjects.get(pending.subjectId), titlesIn(pending.subjectId)]))
  if (!subject) return // deleted meanwhile, along with its topics

  let draft: NoteDraft
  try {
    draft = await requestNote({
      mode: subject.mode,
      examFormat: subject.examFormat,
      topic: pending.topic,
      titles: titles.slice(0, MAX_TITLES),
      chunks: pending.chunks.map(forRequest),
    })
  } catch (cause) {
    console.error(`Could not write "${pending.topic.title}"`, cause)
    const reason = cause instanceof Error ? cause.message : 'Something went wrong. Please try again.'
    await stored(() => failTopic(pending.id, reason))
    return
  }
  await stored(() => finishTopic(pending.id, toNote(draft, pending, titles)))
}

/** Checks the AI's work: links must lead somewhere and pages must exist. */
export function toNote(draft: NoteDraft, pending: PendingTopic, titles: string[]): Note {
  const { topic, chunks, subjectId } = pending
  const linkable = titles.filter((title) => title !== topic.title)
  return {
    id: crypto.randomUUID(),
    subjectId,
    title: topic.title,
    summary: topic.summary,
    priority: topic.priority,
    keyTerms: draft.keyTerms,
    paragraphs: draft.paragraphs.map(({ text, isCode, chunk }) => {
      const source = chunks.find((candidate) => candidate.n === chunk) ?? chunks[0]!
      return {
        id: crypto.randomUUID(),
        text: isCode ? text : removeDeadLinks(text, linkable),
        isCode,
        sourceId: source.sourceId,
        page: source.page,
      }
    }),
  }
}

async function titlesIn(subjectId: string): Promise<string[]> {
  const [notes, pending] = await Promise.all([
    db.notes.where({ subjectId }).toArray(),
    db.pending.where({ subjectId }).toArray(),
  ])
  return [...notes.map((note) => note.title), ...pending.map((item) => item.topic.title)]
}

const forRequest = ({ n, text }: Chunk) => ({ n, text })

/** Browser storage fails in ways students can't read, so say what to do. */
async function stored<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work()
  } catch (cause) {
    console.error('Browser storage failed', cause)
    throw new Error(SAVE_FAILED, { cause })
  }
}
