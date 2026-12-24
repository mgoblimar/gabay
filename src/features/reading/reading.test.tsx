import 'fake-indexeddb/auto'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, vi } from 'vitest'
import { addSamplesOnce, db } from '../../data/db'
import { FakeSynthesis, FakeUtterance, fakeVoice } from '../../lib/reading/fakeSpeech'
import { renderAt } from '../../test/renderAt'
import { NotePage } from '../note/NotePage'

let synthesis: FakeSynthesis
beforeEach(async () => {
  synthesis = new FakeSynthesis()
  synthesis.voices = [fakeVoice('Zira'), fakeVoice('Google UK', { localService: false })]
  vi.stubGlobal('speechSynthesis', synthesis)
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
  await Promise.all(db.tables.map((table) => table.clear()))
  await addSamplesOnce()
})
afterEach(() => vi.unstubAllGlobals())

const open = (address: string) => renderAt(`/note/${address}`, '/note/:noteId', <NotePage />)
const start = async () => userEvent.click(await screen.findByRole('button', { name: 'Read to me' }))
const bar = () => screen.getByRole('region', { name: 'Read to me' })
const press = (name: string) => userEvent.click(within(bar()).getByRole('button', { name }))
const said = () => synthesis.current?.text
const markedText = (container: HTMLElement) => [...container.querySelectorAll('[data-reading]')].map((piece) => piece.textContent).join('')

test('reads from the title and marks the sentence, then the word', async () => {
  const { container } = open('sample-cs-note-4')
  await start()
  expect(said()).toBe('Stacks')
  act(() => synthesis.finish())
  expect(said()).toBe('A stack only lets you touch its top.')
  expect(markedText(container)).toBe('A stack only lets you touch its top.')
  act(() => synthesis.current?.onboundary?.({ name: 'word', charIndex: 2, charLength: 5 }))
  expect(container.querySelector('[data-reading="word"]')).toHaveTextContent('stack')
  expect(markedText(container)).toBe('A stack only lets you touch its top.')
})

test('pause keeps the place, and stop clears it', async () => {
  const { container } = open('sample-cs-note-4')
  await start()
  await press('Pause')
  expect(synthesis.speaking).toBe(false)
  expect(markedText(container)).toBe('Stacks')
  await press('Next sentence')
  expect(markedText(container)).toBe('A stack only lets you touch its top.')
  await press('Play')
  expect(said()).toBe('A stack only lets you touch its top.')
  await press('Stop')
  expect(markedText(container)).toBe('')
  expect(screen.queryByRole('region', { name: 'Read to me' })).toBeNull()
})

test('the keyboard goes to the controls, and back when the reading stops', async () => {
  open('sample-cs-note-4')
  await start()
  expect(within(bar()).getByRole('button', { name: 'Pause' })).toHaveFocus()
  await press('Stop')
  expect(screen.getByRole('button', { name: 'Read to me' })).toHaveFocus()
})

test('reads from any paragraph, and its links keep working', async () => {
  const { container } = open('sample-cs-note-4')
  await screen.findByRole('heading', { level: 1 })
  const paragraph = container.querySelector<HTMLElement>('#sample-cs-note-4-p6')!
  await waitFor(() => expect(within(paragraph).getByRole('link', { name: 'Queues' })).toBeInTheDocument())
  await userEvent.click(within(paragraph).getByRole('button', { name: 'Read from here' }))
  expect(said()).toBe('If you need the oldest item first instead of the newest, see Queues.')
  const place = said()!.indexOf('Queues')
  act(() => synthesis.current?.onboundary?.({ name: 'word', charIndex: place, charLength: 6 }))
  const link = within(paragraph).getByRole('link', { name: 'Queues' })
  expect(link).toHaveAttribute('href', '/note/sample-cs-note-5')
  expect(link.querySelector('[data-reading="word"]')).toHaveTextContent('Queues')
})

test('code is named, not read out', async () => {
  const { container } = open('sample-cs-note-4')
  await screen.findByRole('heading', { level: 1 })
  await userEvent.click(within(container.querySelector<HTMLElement>('#sample-cs-note-4-p1')!).getByRole('button', { name: 'Read from here' }))
  while (said() !== 'Code example.') act(() => synthesis.finish())
  expect(container.querySelector('pre')).toHaveAttribute('data-reading', 'code')
})

test('"Show me where" has the paragraph ready to be read with one tap', async () => {
  open('sample-cs-note-4?card=sample-cs-note-4-card-1')
  const answer = await screen.findByRole('region', { name: 'The paragraph that answers your card' })
  expect(synthesis.spoken).toHaveLength(0)
  await userEvent.click(within(answer).getByRole('button', { name: 'Read this to me' }))
  const card = await db.cards.get('sample-cs-note-4-card-1')
  const paragraph = (await db.notes.get('sample-cs-note-4'))!.paragraphs.find(({ id }) => id === card!.paragraphId)!
  expect(paragraph.text.startsWith(said()!)).toBe(true)
})

test('leaving the page or closing it ends the speech', async () => {
  const { unmount } = open('sample-cs-note-4')
  await start()
  act(() => void window.dispatchEvent(new Event('pagehide')))
  expect(synthesis.speaking).toBe(false)
  await start()
  expect(synthesis.speaking).toBe(true)
  unmount()
  expect(synthesis.speaking).toBe(false)
})

test('speed and voice can be changed, and late voices appear', async () => {
  synthesis.voices = []
  open('sample-cs-note-4')
  await start()
  expect(within(bar()).getByText(/no voices/i)).toBeInTheDocument()
  synthesis.voices = [fakeVoice('Zira'), fakeVoice('Google UK', { localService: false })]
  act(() => void synthesis.dispatchEvent(new Event('voiceschanged')))
  await press('Pause')
  await userEvent.selectOptions(screen.getByLabelText('Voice'), 'Google UK (needs internet)')
  await userEvent.selectOptions(screen.getByLabelText('Speed'), '1.25x')
  await press('Play')
  expect(synthesis.current).toMatchObject({ rate: 1.25, voice: { name: 'Google UK' } })
})

test('a voice that fails says what to do', async () => {
  open('sample-cs-note-4')
  await start()
  act(() => synthesis.current?.onerror?.({ error: 'network' }))
  expect(screen.getByRole('alert')).toHaveTextContent('This voice needs the internet.')
  expect(within(bar()).getByRole('button', { name: 'Play' })).toBeInTheDocument()
})

test('a browser that cannot speak says so', async () => {
  vi.stubGlobal('speechSynthesis', undefined)
  open('sample-cs-note-4')
  expect(await screen.findByText(/this browser can't read aloud/i)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Read to me' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Read from here' })).toBeNull()
})
