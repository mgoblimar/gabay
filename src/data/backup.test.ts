import 'fake-indexeddb/auto'
import { beforeEach } from 'vitest'
import { makeBackup, readBackup, type SubjectCopy } from '../lib/backup.js'
import { newCard } from '../lib/schedule.js'
import { findReminder, markBackup, readCopies, restoreCopies } from './backup.js'
import { addSamplesOnce, db, deleteSubject, editNote, reviewCard, saveNewBuild, saveRewrite, setExamDay } from './db.js'

const NOON = new Date(2026, 11, 26, 12)
const later = (days: number) => new Date(2026, 11, 26 + days, 12)
const subject = (id: string) => ({ id, name: `Subject ${id}`, mode: 'cs' as const, examFormat: '' })
const wipe = () => Promise.all(db.tables.map((table) => table.clear()))

/** A subject that was built, corrected and reviewed through the real functions. */
async function useGabay(id: string): Promise<void> {
  const noteId = `${id}-n`
  const paragraph = { id: `${id}-p`, text: 'Text', isCode: false, sourceId: `${id}-src`, page: 1 }
  const topic = { title: 'Later', summary: 's', priority: 1 as const, chunks: [1] }
  await saveNewBuild({
    subject: subject(id),
    sources: [{ id: `${id}-src`, subjectId: id, name: 'a.pdf', pages: [{ page: 1, text: 'Text' }] }],
    pending: [{ id: `${id}-t`, subjectId: id, topic, chunks: [], status: 'waiting' }],
  })
  await db.notes.put({ id: noteId, subjectId: id, title: 'Note', summary: 's', priority: 2, paragraphs: [paragraph], keyTerms: [] })
  const card = newCard({ id: `${id}-c`, subjectId: id, noteId, paragraphId: paragraph.id, kind: 'definition', question: 'Q', answer: 'A' }, '2026-12-26')
  await db.cards.put(card)
  await reviewCard(card, 'good', NOON)
  await saveRewrite({ paragraphId: paragraph.id, language: 'bisaya', subjectId: id, noteId, text: 'Simple' }, 'Text')
  await editNote(noteId, { summary: 'corrected' })
  await setExamDay(id, '2027-01-08')
}
const everything = async () => Object.fromEntries(await Promise.all(db.tables.filter(({ name }) => name !== 'settings').map(async (table) => [table.name, await table.toArray()])))
const only = (copies: SubjectCopy[], id: string) => copies.filter((copy) => copy.subject.id === id)

beforeEach(wipe)

test('a backup restored on an empty device gives back every table exactly', async () => {
  await addSamplesOnce()
  await useGabay('s1')
  const before = await everything()
  for (const rows of Object.values(before)) expect(rows).not.toHaveLength(0)
  const file = makeBackup(await readCopies(), NOON)
  await wipe()
  await restoreCopies(readBackup(file).copies, NOON)
  expect(await everything()).toEqual(before)
})

test('replacing a subject removes what it had here, and touches no other subject', async () => {
  await useGabay('s1')
  await useGabay('s2')
  const copies = await readCopies()
  await db.notes.put({ id: 'extra', subjectId: 's1', title: 'New here', summary: '', priority: 1, paragraphs: [], keyTerms: [] })
  await editNote('s2-n', { summary: 'changed after the backup' })
  await restoreCopies(only(copies, 's1'), NOON)
  expect(await db.notes.get('extra')).toBeUndefined()
  expect(await db.notes.get('s2-n')).toMatchObject({ summary: 'changed after the backup' })
  expect(only(await readCopies(), 's1')).toEqual(only(copies, 's1'))
})

test('if anything fails, nothing changes', async () => {
  await useGabay('s1')
  await useGabay('s2')
  const copies = await readCopies()
  await deleteSubject('s2')
  await editNote('s1-n', { summary: 'newer' })
  const before = await everything()
  // This file would overwrite a note of another subject.
  const thief = { ...only(copies, 's2')[0]!, notes: [{ ...only(copies, 's2')[0]!.notes[0]!, id: 's1-n' }] }
  await expect(restoreCopies([thief], NOON)).rejects.toThrow()
  expect(await everything()).toEqual(before)
})

describe('the reminder', () => {
  test('comes 7 days after the first own notes, and never for the samples alone', async () => {
    await addSamplesOnce()
    expect(await findReminder(later(100))).toBeNull()
    await useGabay('s1')
    await db.settings.update('lastBackup', { value: { at: NOON.getTime() } })
    expect(await findReminder(later(6))).toBeNull()
    expect(await findReminder(later(7))).toEqual({ at: NOON.getTime() })
  })

  test('starts counting for notes made before backups existed', async () => {
    await db.subjects.put(subject('old'))
    await db.settings.put({ key: 'samplesAdded', value: true })
    await addSamplesOnce()
    expect(await db.settings.get('lastBackup')).toBeDefined()
  })

  test('after a backup it stays away until something changes', async () => {
    await useGabay('s1')
    await markBackup(await readCopies(), NOON)
    expect(await findReminder(later(30))).toBeNull()
    await editNote('s1-n', { summary: 'another correction' })
    expect(await findReminder(later(6))).toBeNull()
    expect(await findReminder(later(7))).toMatchObject({ at: NOON.getTime() })
  })

  test('adding more notes does not start the count again', async () => {
    await useGabay('s1')
    await markBackup(await readCopies(), NOON)
    await useGabay('s2')
    expect(await findReminder(later(7))).toMatchObject({ at: NOON.getTime() })
  })
})
