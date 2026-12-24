import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, vi } from 'vitest'
import { ExtractError } from '../../lib/extract'
import { makePptx } from '../../lib/extract/fixtures/makeFiles'
import { downloadFromDrive, isDriveReady, loadGoogle, pickFromDrive } from './drive'
import type { DraftSource } from './draftSource'
import { SourcePicker } from './SourcePicker'

vi.mock('./drive')
const file = { id: 'f1', name: 'week1.pptx', mimeType: 'x', url: 'https://drive.google.com/f1' }
const onAdd = vi.fn<(source: DraftSource) => void>()
const onReading = vi.fn<(isReading: boolean) => void>()
const driveButton = () => screen.getByRole('button', { name: 'Pick from Google Drive' })

beforeEach(() => {
  onAdd.mockReset()
  vi.mocked(isDriveReady).mockReturnValue(true)
  vi.mocked(loadGoogle).mockResolvedValue()
  vi.mocked(pickFromDrive).mockResolvedValue({ token: 't', files: [file] })
})

test('without a Google setup there is no Drive button', () => {
  vi.mocked(isDriveReady).mockReturnValue(false)
  render(<SourcePicker onAdd={onAdd} onReading={onReading} />)
  expect(screen.queryByRole('button', { name: /Drive/ })).toBeNull()
})

test('a picked file is read like an upload and keeps its link', async () => {
  vi.mocked(downloadFromDrive).mockResolvedValue(await makePptx('week1.pptx', { 1: [['Stacks']] }))
  render(<SourcePicker onAdd={onAdd} onReading={onReading} />)
  await userEvent.click(driveButton())
  await vi.waitFor(() => expect(onAdd).toHaveBeenCalled())
  expect(onAdd.mock.calls[0]![0]).toMatchObject({ name: 'week1.pptx', link: file.url, pages: [{ page: 1, text: 'Stacks' }] })
})

test('a file that cannot be downloaded says why', async () => {
  vi.mocked(downloadFromDrive).mockRejectedValue(new ExtractError('Nope.'))
  render(<SourcePicker onAdd={onAdd} onReading={onReading} />)
  await userEvent.click(driveButton())
  expect(await screen.findByRole('alert')).toHaveTextContent('week1.pptx: Nope.')
  expect(driveButton()).toBeEnabled()
})

test('a problem with Google itself says why', async () => {
  vi.mocked(pickFromDrive).mockRejectedValue(new ExtractError('Allow pop-ups.'))
  render(<SourcePicker onAdd={onAdd} onReading={onReading} />)
  await userEvent.click(driveButton())
  expect(await screen.findByRole('alert')).toHaveTextContent('Allow pop-ups.')
})

test('the button waits while Google is open, and the form hears when files are being read', async () => {
  let finish = (_: File) => {}
  let pick = (_: { token: string; files: (typeof file)[] }) => {}
  vi.mocked(pickFromDrive).mockReturnValue(new Promise((resolve) => (pick = resolve)))
  vi.mocked(downloadFromDrive).mockReturnValue(new Promise((resolve) => (finish = resolve)))
  render(<SourcePicker onAdd={onAdd} onReading={onReading} />)
  await userEvent.click(driveButton())
  expect(driveButton()).toBeDisabled()
  pick({ token: 't', files: [file] })
  await vi.waitFor(() => expect(onReading).toHaveBeenLastCalledWith(true))
  finish(await makePptx('week1.pptx', { 1: [['Stacks']] }))
  await vi.waitFor(() => expect(onReading).toHaveBeenLastCalledWith(false))
  expect(driveButton()).toBeEnabled()
})
