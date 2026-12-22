// @vitest-environment node
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, vi } from 'vitest'
import { db, deleteSubject, saveNewBuild } from '../../data/db'
import { requestCards, requestNote, requestOutline } from '../../lib/api'
import { Outline, type NoteDraft, type OutlineTopic } from '../../lib/schemas'
import type { Note, PendingTopic, Source, Subject } from '../../lib/types'
import { getBuildState } from './buildState'
import { runPending, startBuild, toNote } from './buildVault'

vi.mock('../../lib/api')
const outlineMock = vi.mocked(requestOutline)
const noteMock = vi.mocked(requestNote)
const cardsMock = vi.mocked(requestCards)

const subject: Subject = { id: 's1', name: 'Networks', mode: 'cs', examFormat: '' }
const source: Source = {
  id: 'src1',
  subjectId: 's1',
  name: 'Lecture',
  pages: [1, 2, 3, 4, 5].map((page) => ({ page, text: `page ${page}` })),
}
const topic = (title: string, chunks = [1]): OutlineTopic => ({ title, summary: 's', priority: 2, chunks })
const draft = (text = 'Hello', chunk = 1): NoteDraft => ({ paragraphs: [{ text, isCode: false, chunk }], keyTerms: [] })
const waiting = (title: string): PendingTopic => ({
  id: title,
  subjectId: 's1',
  topic: topic(title),
  chunks: [{ n: 1, sourceId: 'src1', page: 1, text: 'page 1' }],
  status: 'waiting',
})
const titles = async () => (await db.notes.toArray()).map((note) => note.title).toSorted()
const build = () => startBuild({ subject, sources: [source] })

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  outlineMock.mockReset().mockResolvedValue({ topics: [topic('TCP/IP'), topic('DNS', [2])] })
  cardsMock.mockReset().mockResolvedValue({ cards: [{ paragraph: 1, kind: 'definition', question: 'q', answer: 'a' }] })
  noteMock.mockReset().mockImplementation(async () => draft())
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.restoreAllMocks()
})

test('builds one note per topic and leaves nothing pending', async () => {
  await build()
  expect(await titles()).toEqual(['DNS', 'TCP-IP'])
  expect(await db.pending.count()).toBe(0)
  const dns = noteMock.mock.calls.map(([body]) => body).find((body) => body.topic.title === 'DNS')!
  expect(dns.chunks).toEqual([{ n: 2, text: 'page 2' }])
  expect(dns.titles.toSorted()).toEqual(['DNS', 'TCP-IP'])
})

test('never writes more than 3 notes at once', async () => {
  outlineMock.mockResolvedValue({ topics: Array.from({ length: 8 }, (_, i) => topic(`Topic ${i}`)) })
  let active = 0
  let most = 0
  noteMock.mockImplementation(async () => {
    most = Math.max(most, ++active)
    await new Promise((resolve) => setTimeout(resolve, 5))
    active--
    return draft()
  })
  await build()
  expect(most).toBe(3)
  expect(await db.notes.count()).toBe(8)
})

test('one failed topic is marked failed and the others are saved', async () => {
  noteMock.mockImplementation(async ({ topic: { title } }) => {
    if (title === 'DNS') throw new Error('The AI took too long.')
    return draft()
  })
  await build()
  expect(await titles()).toEqual(['TCP-IP'])
  expect(await db.pending.toArray()).toMatchObject([{ status: 'failed', error: 'The AI took too long.', topic: { title: 'DNS' } }])
})

test('runPending finishes topics left by a closed tab, failed ones too', async () => {
  await saveNewBuild({ subject, sources: [source], pending: [waiting('DNS'), { ...waiting('UDP'), status: 'failed', error: 'x' }] })
  await runPending('s1')
  expect(await titles()).toEqual(['DNS', 'UDP'])
})

test('running twice at once does not create duplicate notes', async () => {
  await saveNewBuild({ subject, sources: [source], pending: [waiting('DNS')] })
  await Promise.all([runPending('s1'), runPending('s1')])
  expect(noteMock).toHaveBeenCalledTimes(1)
  expect(await db.notes.count()).toBe(1)
})

test('topics added while a build is running are written too', async () => {
  await saveNewBuild({ subject, sources: [source], pending: [waiting('DNS')] })
  let release = () => {}
  noteMock.mockImplementationOnce(() => new Promise((resolve) => { release = () => resolve(draft()) }))
  const first = runPending('s1')
  await vi.waitFor(() => expect(noteMock).toHaveBeenCalledTimes(1))
  await saveNewBuild({ subject, sources: [], pending: [waiting('UDP')] })
  const second = runPending('s1')
  release()
  await Promise.all([first, second])
  expect(await titles()).toEqual(['DNS', 'UDP'])
})

test('deleting the subject during a build leaves no stray notes', async () => {
  noteMock.mockImplementation(async () => {
    await deleteSubject('s1')
    return draft()
  })
  await build()
  expect(await db.notes.count()).toBe(0)
})

test('a second upload keeps old notes and may link to them', async () => {
  const old: Note = { id: 'old', subjectId: 's1', title: 'Routing', summary: 's', priority: 1, paragraphs: [], keyTerms: [] }
  await db.notes.put(old)
  outlineMock.mockResolvedValue({ topics: [topic('routing'), topic('DNS')] })
  noteMock.mockImplementation(async () => draft('See [[Routing]].'))
  await build()
  expect(outlineMock.mock.calls[0]![0].existingTitles).toEqual(['Routing'])
  expect(await db.notes.get('old')).toEqual(old)
  expect(await titles()).toEqual(['DNS', 'Routing', 'routing (2)'])
  const dns = (await db.notes.toArray()).find((note) => note.title === 'DNS')!
  expect(dns.paragraphs[0]!.text).toBe('See [[Routing]].')
})

test("a paragraph citing an unknown page uses the topic's first page", () => {
  const pending = { ...waiting('DNS'), chunks: [{ n: 7, sourceId: 'src1', page: 3, text: '' }] }
  expect(toNote(draft('Hi', 99), pending, []).paragraphs[0]).toMatchObject({ sourceId: 'src1', page: 3 })
})

test('dead links and links to itself are unwrapped, code is left alone', () => {
  const paragraphs = [
    { text: 'See [[Nope]], [[DNS]] and [[tcp]].', isCode: false, chunk: 1 },
    { text: 'if [[ -f x ]]', isCode: true, chunk: 1 },
  ]
  const note = toNote({ paragraphs, keyTerms: [] }, waiting('DNS'), ['DNS', 'TCP'])
  expect(note.paragraphs.map((p) => p.text)).toEqual(['See Nope, DNS and [[TCP|tcp]].', 'if [[ -f x ]]'])
})

test('a topic citing no real pages is dropped; none left is an error', async () => {
  outlineMock.mockResolvedValue({ topics: [topic('Ghost', [99]), topic('DNS', [99, 2, 2])] })
  await build()
  expect(await titles()).toEqual(['DNS'])
  expect(noteMock.mock.calls[0]![0].chunks).toHaveLength(1)

  outlineMock.mockResolvedValue({ topics: [topic('Ghost', [99])] })
  await expect(build()).rejects.toThrow('Gabay could not find topics in these files. Try different pages or paste the text.')
})

test('a failed save reaches the caller', async () => {
  vi.spyOn(db.pending, 'bulkPut').mockRejectedValueOnce(new Error('QuotaExceededError'))
  await expect(build()).rejects.toThrow(
    'Your browser could not save this vault. Free up space or leave private mode, then try again.',
  )
  expect(await db.subjects.count()).toBe(0)
})

test('over 150,000 characters is refused before any request', async () => {
  const big = { ...source, pages: [{ page: 1, text: 'x'.repeat(150_001) }] }
  await expect(startBuild({ subject, sources: [big] })).rejects.toThrow('That is too much text for one build.')
  expect(outlineMock).not.toHaveBeenCalled()
})

test('says when topics are saved, before the notes are written', async () => {
  const onSaved = vi.fn(async () => expect(await db.pending.count()).toBe(2))
  await startBuild({ subject, sources: [source], onSaved })
  expect(onSaved).toHaveBeenCalledTimes(1)
})

test('a save that fails while writing notes is remembered for the progress page', async () => {
  vi.spyOn(db.notes, 'put').mockRejectedValue(new Error('QuotaExceededError'))
  await expect(build()).rejects.toThrow('could not save')
  expect(getBuildState('s1')).toEqual({ isRunning: false, error: expect.stringContaining('could not save') })
})

test('two builds into one subject at the same time get different titles', async () => {
  outlineMock.mockResolvedValue({ topics: [topic('Stacks')] })
  await Promise.all([build(), startBuild({ subject, sources: [{ ...source, id: 'src2' }] })])
  expect(await titles()).toEqual(['Stacks', 'Stacks (2)'])
})

test('a saved note links to the same topic only once', () => {
  const twice: NoteDraft = {
    paragraphs: [
      { text: 'See [[DNS]].', isCode: false, chunk: 1 },
      { text: 'More in [[DNS]].', isCode: false, chunk: 1 },
    ],
    keyTerms: [],
  }
  expect(toNote(twice, waiting('TCP'), ['TCP', 'DNS']).paragraphs.map((p) => p.text)).toEqual(['See [[DNS]].', 'More in DNS.'])
})

test('a long file is outlined in parts, and each part knows the topics before it', async () => {
  const long = { ...source, pages: [1, 2, 3].map((page) => ({ page, text: `${page}`.repeat(20_000) })) }
  outlineMock.mockImplementation(async ({ chunks }) => ({ topics: [topic(`Topic ${chunks[0]!.n}`, [chunks[0]!.n])] }))
  await startBuild({ subject, sources: [long] })
  expect(outlineMock.mock.calls.map(([body]) => body.chunks.map((c) => c.n))).toEqual([[1], [2], [3]])
  expect(outlineMock.mock.calls[2]![0].existingTitles).toEqual(['Topic 1', 'Topic 2'])
  expect(await titles()).toEqual(['Topic 1', 'Topic 2', 'Topic 3'])
})

test('pages the AI skipped are asked about once more', async () => {
  const pages = [1, 2, 3].map((page) => ({ page, text: `${page}`.repeat(2_000) }))
  outlineMock
    .mockResolvedValueOnce({ topics: [topic('Arrays', [1])] })
    .mockResolvedValueOnce({ topics: [topic('Linked Lists', [2])] })
  await startBuild({ subject, sources: [{ ...source, pages }] })
  expect(outlineMock.mock.calls.map(([body]) => body.chunks.map((c) => c.n))).toEqual([[1, 2, 3], [2, 3]])
  expect(outlineMock.mock.calls[1]![0].existingTitles).toEqual(['Arrays'])
  expect(await titles()).toEqual(['Arrays', 'Linked Lists'])
})

test('a skipped page or so is not worth another request, and no topics is a fair answer', async () => {
  const pages = [1, 2].map((page) => ({ page, text: `${page}`.repeat(2_000) }))
  outlineMock.mockResolvedValueOnce({ topics: [topic('Arrays', [1])] })
  await startBuild({ subject, sources: [{ ...source, pages }] })
  expect(outlineMock).toHaveBeenCalledTimes(1)
  expect(Outline.safeParse({ topics: [] }).success).toBe(true)
})

test('topics with the same title in one build become one note with all their pages', async () => {
  outlineMock.mockResolvedValue({ topics: [topic('Stacks', [1]), topic('DNS', [2]), topic('stacks', [3, 1])] })
  await build()
  expect(await titles()).toEqual(['DNS', 'Stacks'])
  const stacks = noteMock.mock.calls.map(([body]) => body).find((body) => body.topic.title === 'Stacks')!
  expect(stacks.chunks.map((c) => c.n)).toEqual([1, 3])
  expect(stacks.topic.chunks).toEqual([1, 3])
})

test('a very long summary is cut so the server accepts it', async () => {
  outlineMock.mockResolvedValue({ topics: [{ ...topic('DNS'), summary: 'x'.repeat(5_000) }] })
  await build()
  expect(noteMock.mock.calls[0]![0].topic.summary).toHaveLength(2_000)
})

test('asks the browser to keep the notes, and builds even if it says no', async () => {
  const persist = vi.fn().mockRejectedValue(new Error('no'))
  vi.stubGlobal('navigator', { storage: { persist } })
  await build()
  vi.unstubAllGlobals()
  expect(persist).toHaveBeenCalledOnce()
  expect(await titles()).toEqual(['DNS', 'TCP-IP'])
})

test('every new note gets cards', async () => {
  await build()
  const notes = await db.notes.toArray()
  expect((await db.cards.toArray()).map((card) => card.noteId).toSorted()).toEqual(notes.map((note) => note.id).toSorted())
})

test('failed cards never cost the note', async () => {
  cardsMock.mockRejectedValue(new Error('The AI took too long.'))
  await build()
  expect(await titles()).toEqual(['DNS', 'TCP-IP'])
  expect(await db.pending.count()).toBe(0)
  expect(await db.cards.count()).toBe(0)
})
