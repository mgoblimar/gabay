import 'fake-indexeddb/auto'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach } from 'vitest'
import { addSamplesOnce, db } from '../../data/db'
import { renderAt } from '../../test/renderAt'
import { NotePage } from './NotePage'

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  await addSamplesOnce()
})

const open = (noteId: string) => renderAt(`/note/${noteId}`, '/note/:noteId', <NotePage />)

test('shows the note, its key terms and the page it came from', async () => {
  open('sample-cs-note-4')
  expect(await screen.findByRole('heading', { level: 1, name: 'Stacks' })).toBeInTheDocument()
  expect(await screen.findByText('LIFO')).toBeInTheDocument()
  expect(await screen.findAllByText('p. 4')).toHaveLength(1)
})

test('lists the notes that link here', async () => {
  open('sample-cs-note-4')
  const linkedFrom = await screen.findByRole('region', { name: 'Linked from' })
  expect(within(linkedFrom).getAllByRole('link').map((link) => link.textContent)).toEqual(['Linked Lists', 'Queues'])
})

test('an unknown note offers a way home', async () => {
  open('nope')
  expect(await screen.findByRole('link', { name: 'Back to your vault' })).toHaveAttribute('href', '/')
})

test('a source link opens the original in a new tab', async () => {
  await db.sources.update('sample-cs-source', { link: 'https://classroom.google.com/c/1' })
  open('sample-cs-note-1')
  const link = await screen.findByRole('link', { name: /open original/i })
  expect(link).toHaveAttribute('href', 'https://classroom.google.com/c/1')
  expect(link).toHaveAttribute('rel', 'noreferrer')
  expect(link).toHaveAttribute('target', '_blank')
})

test('only nursing notes show the study aid notice', async () => {
  const { unmount } = open('sample-nursing-note-1')
  expect(await screen.findByText('Study aid only. Not clinical advice.')).toBeInTheDocument()
  unmount()
  open('sample-cs-note-1')
  await screen.findByRole('heading', { level: 1 })
  expect(screen.queryByText('Study aid only. Not clinical advice.')).toBeNull()
})

test('the end of a note leads to the next topic in study order', async () => {
  open('sample-cs-note-1')
  expect(await screen.findByRole('link', { name: 'Next topic: Stacks' })).toHaveAttribute('href', '/note/sample-cs-note-4')
})

test('the last topic leads back to the vault', async () => {
  open('sample-cs-note-5')
  expect(await screen.findByRole('link', { name: 'Last topic. Back to your vault' })).toHaveAttribute('href', '/')
})

test('an unknown card in the address opens the note as normal', async () => {
  open('sample-cs-note-1?card=nope')
  expect(await screen.findByRole('heading', { level: 1, name: 'Big-O Notation' })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Back to review' })).toBeNull()
})

test('each text paragraph can be explained more simply, right below it', async () => {
  open('sample-cs-note-4')
  const [first] = await screen.findAllByRole('button', { name: 'Explain simpler' })
  expect(first).toHaveAttribute('aria-expanded', 'false')
  await userEvent.click(first!)
  expect(first).toHaveAttribute('aria-expanded', 'true')
  const panel = await screen.findByRole('region', { name: 'Explain simpler' })
  expect(within(panel).getByRole('button', { name: 'Bisaya' })).toBeInTheDocument()
  await userEvent.click(within(panel).getByRole('button', { name: 'Close' }))
  expect(screen.queryByRole('region', { name: 'Explain simpler' })).toBeNull()
  expect(first).toHaveFocus()
})

test('code is not offered in simpler words', async () => {
  const note = (await db.notes.toArray()).find(({ paragraphs }) => paragraphs.some(({ isCode }) => isCode))!
  open(note.id)
  const buttons = await screen.findAllByRole('button', { name: 'Explain simpler' })
  expect(buttons).toHaveLength(note.paragraphs.filter(({ isCode }) => !isCode).length)
})
