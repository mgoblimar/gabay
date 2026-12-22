import 'fake-indexeddb/auto'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, vi } from 'vitest'
import { addSamplesOnce, db } from '../../data/db'
import { makePptx } from '../../lib/extract/fixtures/makeFiles'
import { renderAt } from '../../test/renderAt'
import { AddNotesPage } from './AddNotesPage'
import { startBuild } from './buildVault'

vi.mock('./buildVault', () => ({ startBuild: vi.fn(), runPending: vi.fn() }))
const buildMock = vi.mocked(startBuild)

const user = userEvent.setup({ applyAccept: false })
const open = () => renderAt('/add', '/add', <AddNotesPage />)
const buildButton = () => screen.getByRole('button', { name: 'Build my vault' })
const addFiles = (...files: File[]) => user.upload(screen.getByLabelText(/Choose files/), files)

async function fillForm() {
  await addFiles(await makePptx('week1.pptx', { 1: [['Stacks']], 2: [['Queues']] }))
  await screen.findByText('week1.pptx')
  await user.type(screen.getByLabelText('Subject name'), 'Networks')
  await user.click(screen.getByLabelText('Computer Science'))
  await user.click(screen.getByRole('checkbox'))
}

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  buildMock.mockReset().mockResolvedValue()
})

test('build stays disabled until everything needed is there, and says what is missing', async () => {
  open()
  expect(buildButton()).toBeDisabled()
  expect(screen.getByText('Still needed: a file or pasted text, a subject name, a course, your permission tick.')).toBeInTheDocument()
  await fillForm()
  expect(buildButton()).toBeEnabled()
  expect(screen.queryByText(/Still needed/)).toBeNull()
  await user.click(screen.getByRole('checkbox'))
  expect(buildButton()).toBeDisabled()
})

test('sends the subject and sources to the build', async () => {
  open()
  await fillForm()
  await user.type(screen.getByLabelText(/Link to original/), 'https://drive.google.com/x')
  await user.click(buildButton())
  const { subject, sources } = buildMock.mock.calls[0]![0]
  expect(subject).toMatchObject({ name: 'Networks', mode: 'cs' })
  expect(sources).toMatchObject([
    { subjectId: subject.id, name: 'week1.pptx', link: 'https://drive.google.com/x', pages: [{ page: 1, text: 'Stacks' }, { page: 2, text: 'Queues' }] },
  ])
})

test('a bad file shows its message and keeps the good files', async () => {
  open()
  await addFiles(new File(['x'], 'essay.docx'), await makePptx('week1.pptx', { 1: [['Stacks']] }))
  expect(await screen.findByText('week1.pptx')).toBeInTheDocument()
  expect(await screen.findByRole('alert')).toHaveTextContent('essay.docx: Use a PDF, a .pptx file or pasted text.')
})

test('pasted text becomes a source that can be removed', async () => {
  open()
  await user.click(screen.getByRole('button', { name: 'Paste text instead' }))
  await user.type(screen.getByLabelText('Name for this text'), 'My notes')
  await user.type(screen.getByLabelText('Text'), 'A stack is LIFO.')
  await user.click(screen.getByRole('button', { name: 'Add this text' }))
  expect(screen.getByText('My notes')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Remove My notes' }))
  expect(screen.queryByText('My notes')).toBeNull()
})

test('choosing an existing subject locks its course mode', async () => {
  await addSamplesOnce()
  open()
  await user.selectOptions(await screen.findByLabelText('Add to'), 'Nursing Basics (sample)')
  expect(screen.getByLabelText('Nursing')).toBeChecked()
  expect(screen.getByLabelText('Computer Science')).toBeDisabled()
  expect(screen.queryByLabelText('Subject name')).toBeNull()
})

test('a link that is not http or https shows an error', async () => {
  open()
  await fillForm()
  await user.type(screen.getByLabelText(/Link to original/), 'javascript:alert(1)')
  expect(screen.getByText('Use a web link that starts with https://')).toBeInTheDocument()
  expect(buildButton()).toBeDisabled()
})

test('shows how much of the 150,000 character limit is used', async () => {
  open()
  await addFiles(await makePptx('a.pptx', { 1: [['x'.repeat(1500)]] }))
  expect(await screen.findByText('1,500 of 150,000 characters')).toBeInTheDocument()
  await addFiles(await makePptx('b.pptx', { 1: [['x'.repeat(200_000)]] }))
  expect(await screen.findByText(/That is over the limit/)).toBeInTheDocument()
})

test('a failed build shows why and keeps the form', async () => {
  buildMock.mockRejectedValue(new Error('The AI took too long.'))
  open()
  await fillForm()
  await user.click(buildButton())
  expect(await screen.findByRole('alert')).toHaveTextContent('The AI took too long.')
  expect(screen.getByText('week1.pptx')).toBeInTheDocument()
  await waitFor(() => expect(buildButton()).toBeEnabled())
})
