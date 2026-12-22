import { db, failTopic, finishTopic, keepStorage, retryFailedTopics, saveNewBuild, titlesIn } from '../../data/db'
import { requestNote, requestOutline } from '../../lib/api'
import { countChars, inParts, MAX_BUILD_CHARS, toChunks, type Chunk } from '../../lib/chunks'
import { cleanLinks } from '../../lib/links'
import { MAX_SUMMARY_CHARS, type NoteDraft, type OutlineTopic } from '../../lib/schemas'
import { cleanTitle } from '../../lib/titles'
import type { Note, PendingTopic, Source, Subject } from '../../lib/types'
import { setBuildState } from './buildState'
import { makeCards } from './makeCards'

/** Turns sources into notes in three steps: one request per 20 or so pages lists
    the topics, then each topic gets one request for its note and one for its
    cards. Topics are saved in between, so
    closing the tab loses nothing that was finished. */

const NOTES_AT_ONCE = 3
const MAX_TITLES = 500
/** About two full pages. Less than that is usually a figure or a title page. */
const MIN_SKIPPED_CHARS = 3_000
const SAVE_FAILED = 'Your browser could not save this vault. Free up space or leave private mode, then try again.'

export interface BuildInput {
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

  const topics = await listTopics(subject, chunks)
  const pending = toPending(topics, chunks, subject.id)
  if (pending.length === 0) {
    throw new Error('Gabay could not find topics in these files. Try different pages or paste the text.')
  }
  await stored(() => saveNewBuild({ subject, sources, pending }))
  void keepStorage() // not awaited: some browsers ask the student first
  const run = runPending(subject.id)
  onSaved?.()
  await run
}

/** Asks part by part, in order, so each part knows which topics already exist.
    The AI can skip a whole chapter, so we check, and ask once more about those pages. */
async function listTopics(subject: Subject, chunks: Chunk[]): Promise<OutlineTopic[]> {
  const savedTitles = await stored(() => titlesIn(subject.id))
  let topics: OutlineTopic[] = []

  async function addTopicsFrom(pages: Chunk[]): Promise<void> {
    const outline = await requestOutline({
      mode: subject.mode,
      examFormat: subject.examFormat,
      existingTitles: [...savedTitles, ...topics.map((topic) => cleanTitle(topic.title))].slice(-MAX_TITLES),
      chunks: pages.map(forRequest),
    })
    topics = [...topics, ...outline.topics]
  }

  for (const part of inParts(chunks)) {
    await addTopicsFrom(part)
    const skipped = part.filter(({ n }) => !topics.some((topic) => topic.chunks.includes(n)))
    if (countChars(skipped) >= MIN_SKIPPED_CHARS) await addTopicsFrom(skipped)
  }
  return topics
}

/** Titles are cleaned here and made unique when saved, before any note is
    written, so notes can link to each other whatever order they finish in. */
function toPending(topics: OutlineTopic[], chunks: Chunk[], subjectId: string): PendingTopic[] {
  const withPages = mergeSameTitles(topics).map((topic) => ({ topic, chunks: chunks.filter((chunk) => topic.chunks.includes(chunk.n)) }))
  return withPages.filter((item) => item.chunks.length > 0).map((item) => ({
    id: crypto.randomUUID(),
    subjectId,
    topic: {
      ...item.topic,
      summary: item.topic.summary.slice(0, MAX_SUMMARY_CHARS),
      chunks: item.chunks.map((chunk) => chunk.n),
    },
    chunks: item.chunks,
    status: 'waiting',
  }))
}

/** The AI sometimes lists a topic twice. One note with all the pages beats two halves. */
function mergeSameTitles(topics: OutlineTopic[]): OutlineTopic[] {
  const merged = new Map<string, OutlineTopic>()
  for (const topic of topics) {
    const title = cleanTitle(topic.title)
    const first = merged.get(title.toLowerCase())
    const both = first ? { ...first, chunks: [...first.chunks, ...topic.chunks] } : { ...topic, title }
    merged.set(title.toLowerCase(), both)
  }
  return [...merged.values()]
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
  const note = toNote(draft, pending, titles)
  await stored(() => finishTopic(pending.id, note))
  await makeCards(note)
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
    paragraphs: cleanLinks(draft.paragraphs, linkable).map(({ text, isCode, chunk }) => {
      const source = chunks.find((candidate) => candidate.n === chunk) ?? chunks[0]!
      return {
        id: crypto.randomUUID(),
        text,
        isCode,
        sourceId: source.sourceId,
        page: source.page,
      }
    }),
  }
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
