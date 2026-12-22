// @vitest-environment node
import 'fake-indexeddb/auto'
import { beforeEach } from 'vitest'
import type { Note, PendingTopic, Source, Subject } from '../lib/types.js'
import { addSamplesOnce, db, deleteSubject, failTopic, finishTopic, saveNewBuild } from './db.js'
import { sampleVaults } from './samples/index.js'

const subject: Subject = { id: 's1', name: 'Networks', mode: 'cs', examFormat: '' }
const source: Source = { id: 'src1', subjectId: 's1', name: 'Lecture 1', pages: [{ page: 1, text: 'text' }] }
const note: Note = { id: 'n1', subjectId: 's1', title: 'TCP', summary: 's', priority: 2, paragraphs: [], keyTerms: [] }

function pending(id: string): PendingTopic {
  return { id, subjectId: 's1', topic: { title: id, summary: 's', priority: 2, chunks: [1] }, chunks: [], status: 'waiting' }
}

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
})

test('samples are added once and stay deleted', async () => {
  await addSamplesOnce()
  expect(await db.subjects.count()).toBe(2)
  await deleteSubject(sampleVaults[0]!.subject.id)
  await addSamplesOnce()
  expect(await db.subjects.count()).toBe(1)
})

test('finishing a topic swaps pending for a note', async () => {
  await saveNewBuild({ subject, sources: [source], pending: [pending('t1'), pending('t2')] })
  await finishTopic('t1', note)
  expect(await db.notes.toArray()).toEqual([note])
  expect((await db.pending.toArray()).map((t) => t.id)).toEqual(['t2'])
})

test('a topic that was deleted while being written adds no note', async () => {
  await saveNewBuild({ subject, sources: [source], pending: [pending('t1')] })
  await deleteSubject('s1')
  await finishTopic('t1', note)
  expect(await db.notes.count()).toBe(0)
})

test('a failed topic keeps its reason', async () => {
  await saveNewBuild({ subject, sources: [source], pending: [pending('t1')] })
  await failTopic('t1', 'Try again.')
  expect(await db.pending.get('t1')).toMatchObject({ status: 'failed', error: 'Try again.' })
})

test('deleting a subject removes everything in it and nothing else', async () => {
  await addSamplesOnce()
  const notesBefore = await db.notes.count()
  await saveNewBuild({ subject, sources: [source], pending: [pending('t1'), pending('t2')] })
  await finishTopic('t1', note)
  await deleteSubject('s1')
  expect(await db.subjects.count()).toBe(2)
  expect(await db.sources.count()).toBe(2)
  expect(await db.pending.count()).toBe(0)
  expect(await db.notes.count()).toBe(notesBefore)
})
