import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, vi } from 'vitest'
import { AnswerError } from '../../lib/ai/askJson'
import { changeAiSettings, DEFAULT_AI } from '../../lib/ai/settings'
import { requestSpot } from '../../lib/api'
import type { SpotDraft } from '../../lib/schemas'
import type { Note, Paragraph } from '../../lib/types'
import { CheckMemory } from './CheckMemory'
import { linesOf } from './checkLines'

vi.mock('../../lib/api')
const spot = vi.mocked(requestSpot)
const same: SpotDraft = { verdict: 'same', quote: 'pop takes the top item off', compare: 'Same.' }
const different: SpotDraft = { ...same, verdict: 'different', compare: 'The note says top, you say bottom.' }

const paragraph = (text: string, isCode = false): Paragraph => ({ id: text, text, isCode, sourceId: 'src', page: 1 })
const noteWith = (...paragraphs: Paragraph[]): Note => ({ id: 'n1', subjectId: 's1', title: 'Stacks', summary: 's', priority: 2, paragraphs, keyTerms: [] })
const note = noteWith(paragraph('pop takes the top item off.'), paragraph('s.pop()', true))

beforeEach(() => {
  changeAiSettings(DEFAULT_AI)
  spot.mockReset().mockResolvedValue(same)
})
afterEach(() => {
  vi.restoreAllMocks()
})

const show = (shown = note) => render(<CheckMemory note={shown} />, { wrapper: MemoryRouter })
async function check(text: string) {
  await userEvent.type(screen.getByRole('textbox'), text)
  await userEvent.click(screen.getByRole('button', { name: 'Check my facts' }))
}

test('shows the note’s line when two looks agree that a fact differs', async () => {
  spot.mockResolvedValue(different)
  show()
  expect(screen.getByText(/go to Gabay's AI server/)).toBeInTheDocument()
  await check('pop takes the bottom item')
  const item = await screen.findByRole('listitem')
  expect(within(item).getByText('This may not match your note')).toBeInTheDocument()
  expect(within(item).getByText('pop takes the top item off')).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('Checked 1 fact. 1 may not match your note.')
  expect(spot.mock.calls.map(([body]) => body)).toEqual([false, true].map((isSecondLook) => ({ text: 'pop takes the top item off.', said: 'pop takes the bottom item', isSecondLook })))
})

test('says it is not sure when the second look disagrees', async () => {
  spot.mockResolvedValueOnce(different)
  show()
  await check('pop takes the newest item')
  expect(await screen.findByText(/The AI is not sure/)).toBeInTheDocument()
  expect(screen.queryByText('This may not match your note')).toBeNull()
})

test('a difference without a real line from the note is not shown as one', async () => {
  spot.mockResolvedValue({ ...different, quote: '' })
  show()
  await check('push is slow')
  expect(await screen.findByText(/The AI is not sure/)).toBeInTheDocument()
  expect(spot).toHaveBeenCalledTimes(1)
})

test('checks each line by itself, and one unusable answer does not stop the rest', async () => {
  spot.mockRejectedValueOnce(new AnswerError('unusable')).mockResolvedValueOnce({ verdict: 'none', quote: '', compare: '' })
  show()
  await check('- pop is fast{enter}2. heaps are trees{enter}pop takes the top')
  const items = await screen.findAllByRole('listitem')
  await screen.findByText(/Checked 3 facts. No clear differences found/)
  expect(items.length).toBeGreaterThan(0)
  expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
    expect.stringMatching(/^pop is fast.*not sure/),
    'heaps are treesNot found in this note',
    'pop takes the topNo difference found',
  ])
})

test('a lost connection says why and keeps the results so far', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  spot.mockResolvedValueOnce(same).mockRejectedValueOnce(new Error('Check your connection.'))
  show()
  await check('one fact{enter}another fact')
  expect(await screen.findByRole('alert')).toHaveTextContent('Check your connection.')
  expect(screen.getAllByRole('listitem')).toHaveLength(1)
})

test('it can be stopped', async () => {
  spot.mockImplementation(() => new Promise(() => {}))
  show()
  await check('pop is fast')
  expect(screen.getByRole('status')).toHaveTextContent('Checking 1 of 1')
  await userEvent.click(screen.getByRole('button', { name: 'Stop' }))
  expect(spot.mock.calls[0]![1]!.signal!.aborted).toBe(true)
  expect(screen.getByRole('button', { name: 'Check my facts' })).toBeEnabled()
})

test('with only the browser model on, it says that it needs a bigger AI', () => {
  changeAiSettings({ isBrowserOn: true, bigger: 'none' })
  show()
  expect(screen.getByText(/needs a bigger AI/)).toBeInTheDocument()
  expect(screen.queryByRole('textbox')).toBeNull()
})

test('too many facts at once are not sent', async () => {
  show()
  await userEvent.click(screen.getByRole('textbox'))
  await userEvent.paste('a fact\n'.repeat(11))
  expect(screen.getByRole('status')).toHaveTextContent('Check up to 10 at a time')
  expect(screen.getByRole('button', { name: 'Check my facts' })).toBeDisabled()
})

test('a note with only code has nothing to check', () => {
  const { container } = show(noteWith(paragraph('x = 1', true)))
  expect(container).toBeEmptyDOMElement()
})

test('splits lines and sentences, but not numbers', () => {
  expect(linesOf('• Pulse is 60. Temp is 36.5 C\n\n2) wash b4\n---')).toEqual(['Pulse is 60.', 'Temp is 36.5 C', 'wash b4'])
})
