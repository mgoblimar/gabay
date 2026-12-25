import 'fake-indexeddb/auto'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, vi } from 'vitest'
import { db } from '../../data/db'
import { changeAiSettings, reloadAiSettings } from '../../lib/ai/settings'
import { requestWhyMissed } from '../../lib/api'
import { newCard } from '../../lib/schedule'
import { WhyMissed } from './WhyMissed'

vi.mock('../../lib/api')
const askMock = vi.mocked(requestWhyMissed)
const content = { id: 'c1', subjectId: 's1', noteId: 'n1', paragraphId: 'p1', kind: 'definition' as const, question: 'What does pop remove?', answer: 'The top item' }
const card = newCard(content, '2027-01-01')

beforeEach(async () => {
  localStorage.clear()
  reloadAiSettings()
  await Promise.all(db.tables.map((table) => table.clear()))
  await db.notes.put({
    id: 'n1', subjectId: 's1', title: 'Stacks', summary: 's', priority: 2, keyTerms: [],
    paragraphs: [{ id: 'p1', text: 'pop removes the newest item.', isCode: false, sourceId: 'src', page: 1 }],
  })
  askMock.mockReset().mockResolvedValue({ text: 'You mixed up `pop` and dequeue.' })
})
afterEach(() => {
  vi.restoreAllMocks()
})

const explainButton = () => screen.findByRole('button', { name: 'Explain my mistake' })

test('a wrong choice is compared with the paragraph, and the answer is marked as AI', async () => {
  render(<WhyMissed card={card} picked="The oldest item" />)
  expect(await screen.findByText("Your answer goes to Gabay's AI server.")).toBeInTheDocument()
  expect(askMock).not.toHaveBeenCalled() // only when the student asks
  await userEvent.click(await explainButton())
  expect(await screen.findByText(/You mixed up/)).toBeInTheDocument()
  expect(screen.getByText(/Written by AI/)).toBeInTheDocument()
  expect(askMock.mock.calls[0]![0]).toMatchObject({ chosen: 'The oldest item', answer: 'The top item', text: 'pop removes the newest item.' })
})

test('a card without choices asks what the student answered first', async () => {
  render(<WhyMissed card={card} picked={undefined} />)
  expect(await explainButton()).toBeDisabled()
  await userEvent.type(screen.getByLabelText('What did you answer?'), 'the bottom one{Enter}')
  expect(await screen.findByText(/You mixed up/)).toBeInTheDocument()
  expect(askMock.mock.calls[0]![0].chosen).toBe('the bottom one')
})

test('with the browser model on, it says the answer stays on this device', async () => {
  changeAiSettings({ isBrowserOn: true })
  render(<WhyMissed card={card} picked="The oldest item" />)
  expect(await screen.findByText('Your answer goes to the small AI on this device.')).toBeInTheDocument()
})

test('with no AI, reviewing shows nothing extra', async () => {
  changeAiSettings({ bigger: 'none' })
  const { container } = render(<WhyMissed card={card} picked="The oldest item" />)
  await db.notes.get('n1')
  expect(container).toBeEmptyDOMElement()
})

test('it can be cancelled, and a failure says why', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  askMock.mockImplementationOnce(() => new Promise(() => {})).mockRejectedValueOnce(new Error('The browser model stopped.'))
  render(<WhyMissed card={card} picked="The oldest item" />)
  await userEvent.click(await explainButton())
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(askMock.mock.calls[0]![1]!.signal!.aborted).toBe(true)
  await userEvent.click(await explainButton())
  expect(await screen.findByRole('alert')).toHaveTextContent('The browser model stopped.')
})
