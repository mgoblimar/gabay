import 'fake-indexeddb/auto'
import { screen, waitFor, within } from '@testing-library/react'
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

const press = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))
async function retype(name: string, text: string): Promise<void> {
  const box = await screen.findByRole('textbox', { name })
  await userEvent.clear(box)
  await userEvent.type(box, text)
}

test('a wrong paragraph can be corrected, and its cards are shown to check too', async () => {
  const note = (await db.notes.get('sample-cs-note-4'))!
  const { id } = note.paragraphs[0]!
  await db.cards.where({ noteId: note.id }).modify({ paragraphId: note.paragraphs[1]!.id })
  const [card] = await db.cards.where({ noteId: note.id }).toArray()
  await db.cards.update(card!.id, { paragraphId: id })
  open(note.id)
  await userEvent.click((await screen.findAllByRole('button', { name: 'Edit this paragraph' }))[0]!)
  expect(screen.getByRole('textbox', { name: 'Paragraph' })).toHaveFocus()
  await userEvent.clear(screen.getByRole('textbox', { name: 'Paragraph' }))
  await press('Save')
  expect(screen.getByRole('alert')).toHaveTextContent("A paragraph can't be empty.")
  await userEvent.type(screen.getByRole('textbox', { name: 'Paragraph' }), 'See [[[[queues]] for the opposite.')
  await press('Save')
  expect(await screen.findByText('1 card came from this paragraph. Check it too.')).toBeInTheDocument()
  expect(within(screen.getByRole('region', { name: 'Cards from this paragraph' })).getByRole('button', { name: 'Edit card' })).toBeInTheDocument()
  const body = document.getElementById(id)!
  expect(within(body).getByRole('link', { name: 'queues' })).toBeInTheDocument()
  expect(within(body).getByRole('button', { name: 'Edit this paragraph' })).toHaveFocus()
})

test('cancel leaves the paragraph as it was', async () => {
  open('sample-cs-note-4')
  const before = (await db.notes.get('sample-cs-note-4'))!
  await userEvent.click((await screen.findAllByRole('button', { name: 'Edit this paragraph' }))[0]!)
  await retype('Paragraph', 'Nonsense')
  await press('Cancel')
  expect(screen.queryByText(/Nonsense/)).toBeNull()
  expect(await db.notes.get('sample-cs-note-4')).toEqual(before)
  expect(screen.queryByText(/came from this paragraph/)).toBeNull()
})

test('code can be corrected too', async () => {
  const note = (await db.notes.toArray()).find(({ paragraphs }) => paragraphs.some(({ isCode }) => isCode))!
  open(note.id)
  await userEvent.click((await screen.findAllByRole('button', { name: 'Edit this code' }))[0]!)
  await retype('Code', '  x = 1')
  await press('Save')
  expect((await screen.findAllByLabelText('Code example'))[0]).toHaveTextContent('x = 1')
  expect((await db.notes.get(note.id))!.paragraphs.find(({ isCode }) => isCode)!.text).toBe('  x = 1')
})

test('the summary and the key terms can be corrected', async () => {
  open('sample-cs-note-4')
  await press('Edit summary')
  await retype('Summary', 'A better summary.')
  await press('Save')
  await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Summary' })).toBeNull())
  expect(await screen.findByText('A better summary.')).toBeInTheDocument()

  await press('Edit key terms')
  await retype('Term 1', 'FILO')
  await userEvent.clear(screen.getByRole('textbox', { name: 'Term 2' }))
  await press('Save')
  expect(screen.getByRole('alert')).toHaveTextContent('Term 2 needs both a term and a meaning. Clear both to remove it.')
  await userEvent.clear(screen.getByRole('textbox', { name: 'Meaning 2' }))
  const count = (await db.notes.get('sample-cs-note-4'))!.keyTerms.length
  await press('Save')
  await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Term 1' })).toBeNull())
  expect(await screen.findByText('FILO')).toBeInTheDocument()
  expect((await db.notes.get('sample-cs-note-4'))!.keyTerms).toHaveLength(count - 1)
})

test('a missed card opens a paragraph that can be corrected there', async () => {
  const [card] = await db.cards.where({ noteId: 'sample-cs-note-4' }).toArray()
  open(`sample-cs-note-4?card=${card!.id}`)
  const answer = await screen.findByRole('region', { name: 'The paragraph that answers your card' })
  await userEvent.click(within(answer).getByRole('button', { name: /^Edit this/ }))
  expect(screen.getByRole('textbox', { name: /Paragraph|Code/ })).toHaveFocus()
  await press('Cancel')
  expect(screen.getByRole('link', { name: 'Back to review' })).toBeInTheDocument()
})
