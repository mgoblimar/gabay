import 'fake-indexeddb/auto'
import { fireEvent, act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, vi } from 'vitest'
import { addSamplesOnce, db, deleteSubject } from '../../data/db'
import { makePptx } from '../../lib/extract/fixtures/makeFiles'
import { renderAt } from '../../test/renderAt'
import { AddNotesPage } from './AddNotesPage'
import { startBuild } from './buildVault'
import { newDraft } from './draftSource'
import { changeSources, clearForm } from './formStore'
import { readPictures } from '../../lib/extract/readPictures'
import { changeAiSettings, reloadAiSettings } from '../../lib/ai/settings'

vi.mock('./buildVault', () => ({ startBuild: vi.fn(), runPending: vi.fn() }))
vi.mock('../../lib/extract/readPictures')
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
  clearForm()
  localStorage.clear()
  reloadAiSettings()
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

test('a student of any other course can say so', async () => {
  open()
  await fillForm()
  await user.click(screen.getByLabelText('Other course'))
  await user.click(buildButton())
  expect(buildMock.mock.calls[0]![0].subject).toMatchObject({ mode: 'other' })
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

test('the whole form is still there after a visit to another page', async () => {
  const { unmount } = open()
  await fillForm()
  await user.type(screen.getByLabelText(/Link to original/), 'https://drive.google.com/x')
  await user.type(screen.getByLabelText(/What is the exam like/), 'Essay')
  await addFiles(new File(['x'], 'essay.docx'))
  await screen.findByRole('alert')
  await user.click(screen.getByRole('button', { name: 'Paste text instead' }))
  await user.type(screen.getByLabelText('Text'), 'Half a sentence')
  unmount()
  open()
  expect(screen.getByText('week1.pptx')).toBeInTheDocument()
  expect(screen.getByLabelText(/Link to original/)).toHaveValue('https://drive.google.com/x')
  expect(screen.getByLabelText('Subject name')).toHaveValue('Networks')
  expect(screen.getByLabelText('Computer Science')).toBeChecked()
  expect(screen.getByLabelText(/What is the exam like/)).toHaveValue('Essay')
  expect(screen.getByRole('checkbox')).toBeChecked()
  expect(screen.getByLabelText('Text')).toHaveValue('Half a sentence')
  expect(screen.getByRole('alert')).toHaveTextContent('essay.docx')
  expect(buildButton()).toBeEnabled()
})

test('a file that is still being read arrives while the student is elsewhere', async () => {
  let finish = (_: ArrayBuffer) => {}
  const file = await makePptx('week1.pptx', { 1: [['Stacks']] })
  const content = await file.arrayBuffer()
  file.arrayBuffer = () => new Promise((resolve) => (finish = resolve))
  const { unmount } = open()
  await addFiles(file)
  expect(screen.getByText('Reading your files…')).toBeInTheDocument()
  unmount()
  await act(async () => finish(content))
  open()
  expect(await screen.findByText('week1.pptx')).toBeInTheDocument()
  await waitFor(() => expect(screen.queryByText('Reading your files…')).toBeNull())
})

test('pictures go on being read, and can still be stopped, after coming back', async () => {
  let onPage = (_: { page: number; text: string }) => {}
  let signal: AbortSignal | undefined
  vi.mocked(readPictures).mockImplementation((_file, _pages, options) => {
    ;({ onPage, signal } = options)
    return new Promise((resolve) => options.signal.addEventListener('abort', () => resolve()))
  })
  const pages = [{ page: 1, text: 'Stacks' }, { page: 2, text: '' }, { page: 3, text: '' }]
  changeSources(() => [newDraft('week1.pdf', pages, '', new File(['x'], 'week1.pdf'))])
  const { unmount } = open()
  await user.click(screen.getByRole('button', { name: 'Read the pictures in week1.pdf' }))
  unmount()
  expect(signal!.aborted).toBe(false)
  act(() => onPage({ page: 2, text: 'Queues' }))
  open()
  expect(screen.getByText('Reading picture 2 of 2…')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Stop' }))
  expect(await screen.findByText(/read 1 page from pictures/)).toBeInTheDocument()
  expect(signal!.aborted).toBe(true)
})

test('the form is empty again once its files are on their way', async () => {
  buildMock.mockReturnValue(new Promise(() => {}))
  const { unmount } = open()
  await fillForm()
  await user.click(buildButton())
  unmount()
  open()
  expect(screen.queryByText('week1.pptx')).toBeNull()
  expect(screen.getByLabelText('Subject name')).toHaveValue('')
  expect(screen.getByRole('checkbox')).not.toBeChecked()
})

test('leaving after a failed build keeps the files', async () => {
  buildMock.mockRejectedValue(new Error('The AI took too long.'))
  const { unmount } = open()
  await fillForm()
  await user.click(buildButton())
  await screen.findByRole('alert')
  unmount()
  open()
  expect(screen.getByText('week1.pptx')).toBeInTheDocument()
})

test('choosing another AI in Settings asks for permission again', async () => {
  const { unmount } = open()
  await fillForm()
  unmount()
  act(() => changeAiSettings({ bigger: 'local' }))
  open()
  expect(screen.getByText('week1.pptx')).toBeInTheDocument()
  expect(screen.getByRole('checkbox')).not.toBeChecked()
})

test('a subject deleted meanwhile is no longer chosen', async () => {
  await addSamplesOnce()
  const { unmount } = open()
  await user.selectOptions(await screen.findByLabelText('Add to'), 'Nursing Basics (sample)')
  unmount()
  await deleteSubject('sample-nursing')
  open()
  expect(await screen.findByLabelText('Subject name')).toHaveValue('')
})

test('a new subject can have an exam date, but not one in the past', async () => {
  open()
  await fillForm()
  const field = screen.getByLabelText(/When is the exam/)
  fireEvent.change(field, { target: { value: '2020-01-01' } })
  expect(buildButton()).toBeDisabled()
  expect(screen.getByText('Still needed: an exam date that is not over yet.')).toBeInTheDocument()
  fireEvent.change(field, { target: { value: '2999-01-08' } })
  await user.click(buildButton())
  expect(buildMock.mock.calls[0]![0].subject).toMatchObject({ examDay: '2999-01-08' })
})

test('without an exam date the subject has none', async () => {
  open()
  await fillForm()
  await user.click(buildButton())
  expect(buildMock.mock.calls[0]![0].subject).not.toHaveProperty('examDay')
})
