import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, beforeEach, vi } from 'vitest'
import { changeAiSettings, reloadAiSettings } from '../../lib/ai/settings'
import { requestTidy } from '../../lib/api'
import type { PastedText } from './formStore'
import { PasteBox } from './PasteBox'
import { MAX_NOTES_CHARS } from './tidyNotes'

vi.mock('../../lib/api')
const askMock = vi.mocked(requestTidy)
const onAdd = vi.fn<(name: string, text: string) => void>()
const onClose = vi.fn()
function Box() {
  const [pasted, setPasted] = useState<PastedText>({ name: '', text: '' })
  return <PasteBox pasted={pasted} onChange={(changes) => setPasted((all) => ({ ...all, ...changes }))} onAdd={onAdd} onClose={onClose} />
}
const textBox = () => screen.getByLabelText('Text')
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const paste = (text: string) => fireEvent.change(textBox(), { target: { value: text } })

beforeEach(() => {
  localStorage.clear()
  reloadAiSettings()
  onAdd.mockReset()
  askMock.mockReset().mockResolvedValue({ lines: ['Stack is LIFO.', 'Push adds to the top.'] })
  render(<Box />)
})
afterEach(() => {
  vi.restoreAllMocks()
})

test('shows the tidied notes next to the original, and adds only what the student approves', async () => {
  paste('stack LIFO, push adds top')
  expect(screen.getByText(/The text goes to Gabay's AI server/)).toBeInTheDocument()
  await press('Tidy my notes')
  expect(await screen.findByText(/Tidied by AI/)).toBeInTheDocument()
  expect(textBox()).toHaveValue('Stack is LIFO.\nPush adds to the top.')
  expect(screen.getByText('stack LIFO, push adds top')).toBeInTheDocument()
  expect(onAdd).not.toHaveBeenCalled()
  await userEvent.type(textBox(), ' Edited.')
  await press('Add this text')
  expect(onAdd).toHaveBeenCalledWith('Pasted notes', 'Stack is LIFO.\nPush adds to the top. Edited.')
})

test('the original text can come back', async () => {
  paste('stack LIFO')
  await press('Tidy my notes')
  await userEvent.click(await screen.findByRole('button', { name: 'Put my text back' }))
  expect(textBox()).toHaveValue('stack LIFO')
  expect(screen.getByRole('button', { name: 'Tidy my notes' })).toBeEnabled()
})

test('it can be stopped, and the text stays the same', async () => {
  askMock.mockImplementation(() => new Promise(() => {}))
  paste('stack LIFO')
  await press('Tidy my notes')
  expect(screen.getByText('Tidying your notes…')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Add this text' })).toBeDisabled()
  await press('Stop')
  expect(askMock.mock.calls[0]![1]!.signal!.aborted).toBe(true)
  expect(textBox()).toHaveValue('stack LIFO')
})

test('a failure says why and keeps the text', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  askMock.mockRejectedValue(new Error('The browser model stopped.'))
  paste('stack LIFO')
  await press('Tidy my notes')
  expect(await screen.findByRole('alert')).toHaveTextContent('The browser model stopped.')
  expect(textBox()).toHaveValue('stack LIFO')
})

test('very long text asks for less at a time', () => {
  paste('a'.repeat(MAX_NOTES_CHARS + 1))
  expect(screen.getByRole('button', { name: 'Tidy my notes' })).toBeDisabled()
  expect(screen.getByText(/2,000 words at a time/)).toBeInTheDocument()
})

test('without any AI, pasting works as before', async () => {
  changeAiSettings({ bigger: 'none' })
  paste('stack LIFO')
  await vi.waitFor(() => expect(screen.queryByRole('button', { name: 'Tidy my notes' })).toBeNull())
  await press('Add this text')
  expect(onAdd).toHaveBeenCalledWith('Pasted notes', 'stack LIFO')
})
