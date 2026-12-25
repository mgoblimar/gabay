import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeEach, vi } from 'vitest'
import { ExtractError } from '../../lib/extract'
import { readPictures } from '../../lib/extract/readPictures'
import { newDraft, type DraftSource } from './draftSource'
import { SourceList } from './SourceList'

vi.mock('../../lib/extract/readPictures')
const readMock = vi.mocked(readPictures)
const file = new File(['x'], 'week1.pdf')
const pages = [{ page: 1, text: 'Stacks' }, { page: 2, text: '' }, { page: 3, text: '' }, { page: 4, text: '' }]

let latest: DraftSource[] = []
function Form({ start }: { start: DraftSource[] }) {
  const [sources, setSources] = useState(start)
  latest = sources
  return <SourceList sources={sources} onChange={setSources} />
}
const readButton = () => screen.getByRole('button', { name: 'Read the pictures in week1.pdf' })

beforeEach(() => {
  readMock.mockReset()
})

test('says before the build which pages have no text', () => {
  render(<Form start={[newDraft('week1.pdf', pages, '', file)]} />)
  expect(screen.getByText(/3 of 4 pages have no text Gabay can read: p\. 2–4/)).toBeInTheDocument()
})

test('says nothing when every page has text', () => {
  render(<Form start={[newDraft('week1.pdf', pages.slice(0, 1), '', file)]} />)
  expect(screen.queryByText(/no text/)).toBeNull()
})

test('slides are warned about, with a way to get their pictures read', () => {
  render(<Form start={[newDraft('week1.pptx', pages)]} />)
  expect(screen.getByText(/Save it as a PDF/)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Read the pictures/ })).toBeNull()
})

test('reads the pictures, shows the text to check, and names what is left', async () => {
  readMock.mockImplementation(async (_file, _pages, { onPage }) => {
    onPage({ page: 2, text: 'Queues' })
    onPage({ page: 3, text: '' })
    onPage({ page: 4, text: 'Trees' })
  })
  render(<Form start={[newDraft('week1.pdf', pages, '', file)]} />)
  await userEvent.click(readButton())
  expect(readMock.mock.calls[0]!.slice(0, 2)).toEqual([file, [2, 3, 4]])
  expect(await screen.findByText(/read 2 pages from pictures/)).toHaveTextContent('Check the numbers and code')
  expect(latest[0]!.pages.map(({ text }) => text)).toEqual(['Stacks', 'Queues', '', 'Trees'])
  expect(latest[0]!.isBeingRead).toBe(false)
  await userEvent.click(screen.getByText('See the text'))
  expect(screen.getByText('Queues')).toBeVisible()
  expect(screen.getByText(/1 page still has no text: p\. 3/)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Read the/ })).toBeNull() // trying again would give the same
})

test('stopping keeps the pages already read and offers the rest', async () => {
  readMock.mockImplementation((_file, _pages, { onPage, signal }) => {
    onPage({ page: 2, text: 'Queues' })
    return new Promise((resolve) => signal.addEventListener('abort', () => resolve()))
  })
  render(<Form start={[newDraft('week1.pdf', pages, '', file)]} />)
  await userEvent.click(readButton())
  expect(screen.getByRole('status')).toHaveTextContent('Reading picture 2 of 3')
  expect(latest[0]!.isBeingRead).toBe(true)
  await userEvent.click(screen.getByRole('button', { name: 'Stop' }))
  await waitFor(() => expect(latest[0]!.isBeingRead).toBe(false))
  expect(latest[0]!.pages[1]!.text).toBe('Queues')
  expect(readButton()).toBeInTheDocument()
})

test('a problem is explained and can be tried again', async () => {
  readMock.mockRejectedValue(new ExtractError('The picture reader could not load.'))
  render(<Form start={[newDraft('week1.pdf', pages, '', file)]} />)
  await userEvent.click(readButton())
  expect(await screen.findByRole('alert')).toHaveTextContent('could not load')
  expect(readButton()).toBeEnabled()
})

test('removing a file stops its reading', async () => {
  let signal: AbortSignal | undefined
  readMock.mockImplementation((_file, _pages, options) => {
    signal = options.signal
    return new Promise(() => {})
  })
  render(<Form start={[newDraft('week1.pdf', pages, '', file)]} />)
  await userEvent.click(readButton())
  await userEvent.click(screen.getByRole('button', { name: 'Remove week1.pdf' }))
  expect(signal!.aborted).toBe(true)
})
