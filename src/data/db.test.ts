// @vitest-environment node
import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { beforeEach } from 'vitest'
import { newCard } from '../lib/schedule.js'
import type { Card, Note, PendingTopic, Source, Subject } from '../lib/types.js'
import { addSamplesOnce, db, deleteCard, deleteSubject, editCard, editNote, editParagraph, explainMiss, failTopic, finishTopic, forgetReview, reviewCard, saveCards, saveNewBuild, saveRewrite, setExamDay } from './db.js'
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

const card: Card = newCard(
  { id: 'c1', subjectId: 's1', noteId: 'n1', paragraphId: 'p1', kind: 'definition', question: 'q', answer: 'a' },
  '2026-12-28',
)
const noon = new Date(2026, 11, 28, 12)

test('the samples come with cards that are ready to review', async () => {
  await addSamplesOnce()
  expect(await db.cards.count()).toBe(sampleVaults.flatMap((vault) => vault.cards).length)
  expect((await db.cards.toArray()).every((c) => c.gapDays === 0 && !c.startedOn)).toBe(true)
})

test('a vault from before cards keeps its notes, and samples still in it get their cards', async () => {
  db.close()
  await Dexie.delete('gabay')
  const old = new Dexie('gabay')
  old.version(1).stores({ subjects: 'id', sources: 'id, subjectId', notes: 'id, subjectId', pending: 'id, subjectId', settings: 'key' })
  await old.table('subjects').bulkPut([subject, sampleVaults[0]!.subject]) // the nursing sample was deleted
  await old.table('notes').put(note)
  await old.table('settings').put({ key: 'samplesAdded', value: true })
  old.close()

  await db.open()
  await addSamplesOnce()
  expect(await db.notes.toArray()).toEqual([note])
  expect(new Set((await db.cards.toArray()).map((c) => c.subjectId))).toEqual(new Set(['sample-cs']))
})

test('a review saves the new due date and the rating together', async () => {
  await db.cards.put(card)
  const id = await reviewCard(card, 'good', noon)
  expect(await db.cards.get('c1')).toMatchObject({ gapDays: 2, dueDate: '2026-12-30' })
  expect(await db.reviews.toArray()).toEqual([
    { id, cardId: 'c1', noteId: 'n1', subjectId: 's1', rating: 'good', reviewedAt: noon.getTime() },
  ])
})

test('a double tap counts once', async () => {
  await db.cards.put(card)
  const ids = await Promise.all([reviewCard(card, 'good', noon), reviewCard(card, 'good', new Date(noon.getTime() + 80))])
  expect(ids[1]).toBeUndefined()
  expect(await db.reviews.count()).toBe(1)
  expect(await db.cards.get('c1')).toMatchObject({ gapDays: 2 })
})

test('the reason for a miss is saved on its review', async () => {
  await db.cards.put(card)
  const id = (await reviewCard(card, 'again', noon))!
  await explainMiss(id, 'misread')
  expect(await db.reviews.get(id)).toMatchObject({ rating: 'again', reason: 'misread' })
})

test('cards are saved once per note, and not for a note that is gone', async () => {
  await saveCards('n1', [card])
  expect(await db.cards.count()).toBe(0)
  await db.notes.put(note)
  await saveCards('n1', [card])
  await reviewCard(card, 'good', noon)
  await saveCards('n1', [card])
  expect((await db.cards.toArray()).map((c) => c.gapDays)).toEqual([2])
})

test('deleting a subject removes its cards and reviews', async () => {
  await addSamplesOnce()
  const before = await db.cards.count()
  await saveNewBuild({ subject, sources: [], pending: [] })
  await db.cards.put(card)
  await reviewCard(card, 'good', noon)
  await deleteSubject('s1')
  expect(await db.cards.count()).toBe(before)
  expect(await db.reviews.count()).toBe(0)
})

test('a simpler version is kept, and goes away with its subject', async () => {
  await addSamplesOnce()
  const [note] = await db.notes.toArray()
  const rewrite = { paragraphId: note!.paragraphs[0]!.id, language: 'taglish' as const, subjectId: note!.subjectId, noteId: note!.id, text: 'Mas simple.' }
  await saveRewrite(rewrite, note!.paragraphs[0]!.text)
  await saveRewrite({ ...rewrite, text: 'Mas simple pa.' }, note!.paragraphs[0]!.text)
  expect(await db.rewrites.toArray()).toEqual([{ ...rewrite, text: 'Mas simple pa.' }])
  await deleteSubject(note!.subjectId)
  expect(await db.rewrites.count()).toBe(0)
  await saveRewrite(rewrite, note!.paragraphs[0]!.text) // an answer that arrives after the subject was deleted
  expect(await db.rewrites.count()).toBe(0)
})

test('a vault from before Explain simpler keeps its cards and reviews', async () => {
  db.close()
  await Dexie.delete('gabay')
  const old = new Dexie('gabay')
  old.version(1).stores({ subjects: 'id', sources: 'id, subjectId', notes: 'id, subjectId', pending: 'id, subjectId', settings: 'key' })
  old.version(2).stores({ cards: 'id, subjectId, noteId', reviews: 'id, subjectId, reviewedAt' })
  await old.table('cards').put(card)
  old.close()

  await db.open()
  expect(await db.cards.toArray()).toEqual([card])
  expect(await db.rewrites.count()).toBe(0)
})

describe('correcting what the AI wrote', () => {
  const paragraph = (id: string, text: string, isCode = false) => ({ id, text, isCode, sourceId: 'src1', page: 1 })
  const written: Note = { ...note, paragraphs: [paragraph('p1', 'TCP is fast.'), paragraph('p2', 'if x:\n    y()', true)] }
  const rewrite = (paragraphId: string) => ({ paragraphId, language: 'taglish' as const, subjectId: 's1', noteId: 'n1', text: 'Simple.' })

  test('an edited paragraph keeps its id and page, and the others stay as they were', async () => {
    await db.notes.put(written)
    await editParagraph('n1', 'p1', '  TCP is reliable. ')
    expect((await db.notes.get('n1'))!.paragraphs).toEqual([paragraph('p1', 'TCP is reliable.'), written.paragraphs[1]])
  })

  test('code keeps the spaces at the start', async () => {
    await db.notes.put(written)
    await editParagraph('n1', 'p2', '    y()\n    z()\n')
    expect((await db.notes.get('n1'))!.paragraphs[1]!.text).toBe('    y()\n    z()')
  })

  test('a typed link works for a written or waiting topic, and is plain words otherwise', async () => {
    await db.notes.bulkPut([written, { ...note, id: 'n2', title: 'UDP' }])
    await db.pending.put(pending('Sockets'))
    await editParagraph('n1', 'p1', 'See [[udp]], [[Sockets]], [[Nothing]] and [[TCP]].')
    expect((await db.notes.get('n1'))!.paragraphs[0]!.text).toBe('See [[UDP|udp]], [[Sockets]], Nothing and TCP.')
  })

  test('an edit removes the simpler versions of that paragraph only', async () => {
    await db.notes.put(written)
    await saveRewrite(rewrite('p1'), 'TCP is fast.')
    await saveRewrite(rewrite('p2'), written.paragraphs[1]!.text)
    await editParagraph('n1', 'p1', 'TCP is reliable.')
    expect((await db.rewrites.toArray()).map(({ paragraphId }) => paragraphId)).toEqual(['p2'])
  })

  test('a simpler version of the old text that arrives after the edit is not kept', async () => {
    await db.notes.put(written)
    await editParagraph('n1', 'p1', 'TCP is reliable.')
    await saveRewrite(rewrite('p1'), 'TCP is fast.')
    expect(await db.rewrites.count()).toBe(0)
  })

  test('the summary and key terms can be changed without touching the rest', async () => {
    await db.notes.put(written)
    await editNote('n1', { summary: 'New.' })
    await editNote('n1', { keyTerms: [{ term: 'ACK', meaning: 'A reply.' }] })
    expect(await db.notes.get('n1')).toEqual({ ...written, summary: 'New.', keyTerms: [{ term: 'ACK', meaning: 'A reply.' }] })
  })

  test('an edited card keeps its review date and its past answers', async () => {
    await db.cards.put(card)
    await reviewCard(card, 'good', noon)
    const before = (await db.cards.get('c1'))!
    await editCard('c1', { question: 'New?', answer: 'Yes', code: undefined, choices: undefined, rationale: 'Because.' })
    expect(await db.cards.get('c1')).toEqual({ ...before, question: 'New?', answer: 'Yes', rationale: 'Because.' })
    expect(await db.reviews.count()).toBe(1)
  })

  test('deleting a card removes its answers and no others', async () => {
    const other = { ...card, id: 'c2' }
    await db.cards.bulkPut([card, other])
    await reviewCard(card, 'again', noon)
    await reviewCard(other, 'good', noon)
    await deleteCard('c1')
    expect((await db.cards.toArray()).map(({ id }) => id)).toEqual(['c2'])
    expect((await db.reviews.toArray()).map(({ cardId }) => cardId)).toEqual(['c2'])
  })

  test('one answer can be taken back', async () => {
    await db.cards.put(card)
    const id = (await reviewCard(card, 'again', noon))!
    await forgetReview(id)
    expect(await db.reviews.count()).toBe(0)
  })

  test('an edit to something that is gone fails, so the screen can say so', async () => {
    await expect(editNote('gone', { summary: 'x' })).rejects.toThrow()
    await expect(editParagraph('gone', 'p1', 'x')).rejects.toThrow()
    await expect(editCard('gone', { question: 'q', answer: 'a' })).rejects.toThrow()
  })
})

describe('the exam date', () => {
  test('can be set, moved and removed, and changes no card', async () => {
    await db.subjects.put(subject)
    await db.cards.put(card)
    await setExamDay('s1', '2027-01-08')
    await setExamDay('s1', '2027-01-09')
    expect(await db.subjects.get('s1')).toEqual({ ...subject, examDay: '2027-01-09' })
    await setExamDay('s1', undefined)
    expect(await db.subjects.get('s1')).toEqual(subject)
    expect(await db.cards.get('c1')).toEqual(card)
  })

  test('survives adding more notes to the subject', async () => {
    await saveNewBuild({ subject: { ...subject, examDay: '2027-01-08' }, sources: [], pending: [] })
    await saveNewBuild({ subject, sources: [], pending: [] })
    expect(await db.subjects.get('s1')).toMatchObject({ examDay: '2027-01-08' })
  })

  test('a subject that is gone is not brought back', async () => {
    await expect(setExamDay('gone', '2027-01-08')).rejects.toThrow()
    expect(await db.subjects.count()).toBe(0)
  })
})
