import 'fake-indexeddb/auto'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, vi } from 'vitest'
import { Link, MemoryRouter, Route, Routes } from 'react-router'
import { db } from '../../data/db'
import { makePptx } from '../../lib/extract/fixtures/makeFiles'
import { AddNotesPage } from './AddNotesPage'
import { startBuild } from './buildVault'
import { clearForm } from './formStore'
import { SearchNotices } from './SearchNotices'
import { closeAllSearches } from './topicSearch'

vi.mock('./buildVault', () => ({ startBuild: vi.fn(), runPending: vi.fn() }))
const buildMock = vi.mocked(startBuild)
const user = userEvent.setup()

/** A build the test finishes by hand. */
function heldBuild() {
  let reject = (_: Error) => {}
  buildMock.mockImplementationOnce(() => new Promise((_, fail) => (reject = fail)))
  return {
    fail: (message: string) => act(async () => reject(new Error(message))),
    save: () => act(async () => buildMock.mock.lastCall![0].onSaved?.()),
  }
}

async function buildThenLeave() {
  render(
    <MemoryRouter initialEntries={['/add']}>
      <SearchNotices />
      <Link to="/">Home</Link>
      <Routes>
        <Route path="/" element={<h1>Home page</h1>} />
        <Route path="/add" element={<AddNotesPage />} />
        <Route path="/build/:subjectId" element={<h1>Build page</h1>} />
      </Routes>
    </MemoryRouter>,
  )
  await user.upload(screen.getByLabelText(/Choose files/), await makePptx('week1.pptx', { 1: [['Stacks']] }))
  await screen.findByText('week1.pptx')
  await user.type(screen.getByLabelText('Subject name'), 'Networks')
  await user.click(screen.getByLabelText('Computer Science'))
  await user.click(screen.getByRole('checkbox'))
  await user.click(screen.getByRole('button', { name: 'Build my vault' }))
  expect(screen.queryByText(/Finding the topics in Networks/)).toBeNull() // the form already says so
  await user.click(screen.getByRole('link', { name: 'Home' }))
}

const leavingIsBlocked = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  act(closeAllSearches)
  act(clearForm)
  buildMock.mockReset().mockResolvedValue()
})

test('after leaving the form, a failure is shown and can be tried again with the same files', async () => {
  const first = heldBuild()
  await buildThenLeave()
  expect(screen.getByText(/Finding the topics in Networks/)).toBeInTheDocument()
  await first.fail('The AI took too long.')
  expect(screen.getByText(/The AI took too long/)).toBeInTheDocument()

  heldBuild()
  await user.click(screen.getByRole('button', { name: 'Try again' }))
  expect(screen.getByText(/Finding the topics in Networks/)).toBeInTheDocument()
  expect(buildMock.mock.calls[1]![0].sources).toEqual(buildMock.mock.calls[0]![0].sources)
})

test('after leaving the form, finished topics offer a link instead of moving the student', async () => {
  const held = heldBuild()
  await buildThenLeave()
  await held.save()
  expect(screen.getByRole('heading', { name: 'Home page' })).toBeInTheDocument()
  await user.click(screen.getByRole('link', { name: 'See progress' }))
  expect(screen.getByRole('heading', { name: 'Build page' })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'See progress' })).toBeNull()
})

test('a failure can be closed', async () => {
  const held = heldBuild()
  await buildThenLeave()
  await held.fail('The AI took too long.')
  await user.click(screen.getByRole('button', { name: 'Close' }))
  expect(screen.queryByText(/The AI took too long/)).toBeNull()
})

test('closing the tab asks first, but only while topics are being found', async () => {
  const held = heldBuild()
  await buildThenLeave()
  expect(leavingIsBlocked()).toBe(true)
  await held.save()
  expect(leavingIsBlocked()).toBe(false)
})
