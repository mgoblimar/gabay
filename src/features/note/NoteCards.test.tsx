import 'fake-indexeddb/auto'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, vi } from 'vitest'
import { addSamplesOnce, db, reviewCard } from '../../data/db'
import { formatDay } from '../../lib/formatDay'
import { addDays, localDay } from '../../lib/schedule'
import type { Note } from '../../lib/types'
import { setCardMaking } from '../add-notes/cardMaking'
import { makeCards } from '../add-notes/makeCards'
import { NoteCards } from './NoteCards'

vi.mock('../add-notes/makeCards', () => ({ makeCards: vi.fn(async () => {}) }))

let note: Note
beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  await addSamplesOnce()
  note = (await db.notes.get('sample-cs-note-4'))!
})
afterEach(() => setCardMaking('sample-cs-note-4', { isMaking: false }))

const open = () => render(<MemoryRouter><NoteCards note={note} /></MemoryRouter>)

test('a note with due cards leads to reviewing them', async () => {
  open()
  expect(await screen.findByRole('link', { name: 'Review these 5 cards' })).toHaveAttribute('href', '/review/sample-cs-note-4')
})

test('when nothing is due it says when the cards come back', async () => {
  const today = localDay(new Date())
  for (const card of await db.cards.where({ noteId: note.id }).toArray()) await reviewCard(card, 'good', new Date())
  open()
  expect(await screen.findByText(`5 cards. The next review is ${formatDay(addDays(today, 2), today)}.`)).toBeInTheDocument()
  expect(screen.queryByRole('link')).toBeNull()
})

test('a note without cards offers to make them', async () => {
  await db.cards.clear()
  open()
  await userEvent.click(await screen.findByRole('button', { name: 'Make cards' }))
  expect(makeCards).toHaveBeenCalledWith(note)
})

test('says when cards are being made and why it failed', async () => {
  await db.cards.clear()
  setCardMaking(note.id, { isMaking: true })
  open()
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Making cards'))
  expect(screen.queryByRole('button')).toBeNull()
  setCardMaking(note.id, { isMaking: false, error: 'The AI took too long.' })
  expect(await screen.findByRole('alert')).toHaveTextContent('The AI took too long.')
  expect(screen.getByRole('button', { name: 'Make cards' })).toBeInTheDocument()
})

test('all cards of a note can be seen, changed and deleted', async () => {
  open()
  const press = async (name: string, inside?: HTMLElement) => userEvent.click(await (inside ? within(inside) : screen).findByRole('button', { name }))
  await screen.findByRole('link', { name: 'Review these 5 cards' })
  expect(screen.queryByRole('list', { name: 'Cards' })).toBeNull() // the answers stay hidden at first
  await press('See all 5 cards')
  const list = screen.getByRole('list', { name: 'Cards' })
  const [first] = within(list).getAllByRole('listitem')
  await press('Edit card', first)
  const answer = within(first!).getByRole('textbox', { name: 'Answer' })
  await userEvent.clear(answer)
  await press('Save', first)
  expect(within(first!).getByRole('alert')).toHaveTextContent('Write an answer.')
  await userEvent.type(answer, 'My own answer')
  await press('Save', first)
  await waitFor(() => expect(within(first!).queryByRole('textbox')).toBeNull())
  expect(await within(first!).findByText('My own answer')).toBeInTheDocument()

  await press('Delete card', first)
  expect(first).toHaveTextContent("Delete this card? This can't be undone.")
  await press('Keep it', first)
  expect(await db.cards.where({ noteId: note.id }).count()).toBe(5)
  await press('Delete card', first)
  await press('Yes, delete', first)
  await waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(4))
  expect(screen.queryByText('My own answer')).toBeNull()
})
