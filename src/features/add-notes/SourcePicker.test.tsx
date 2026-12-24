import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, vi } from 'vitest'
import { ExtractError } from '../../lib/extract'
import { makePptx } from '../../lib/extract/fixtures/makeFiles'
import { downloadFromDrive, isDriveReady, pickFromDrive } from './drive'
import type { DraftSource } from './draftSource'
import { SourcePicker } from './SourcePicker'

vi.mock('./drive')
const file = { id: 'f1', name: 'week1.pptx', mimeType: 'x', url: 'https://drive.google.com/f1' }
const onAdd = vi.fn<(source: DraftSource) => void>()
const driveButton = () => screen.getByRole('button', { name: 'Pick from Google Drive' })

beforeEach(() => {
  onAdd.mockReset()
  vi.mocked(isDriveReady).mockReturnValue(true)
  vi.mocked(pickFromDrive).mockResolvedValue({ token: 't', files: [file] })
})

test('without a Google setup there is no Drive button', () => {
  vi.mocked(isDriveReady).mockReturnValue(false)
  render(<SourcePicker onAdd={onAdd} />)
  expect(screen.queryByRole('button', { name: /Drive/ })).toBeNull()
})

test('a picked file is read like an upload and keeps its link', async () => {
  vi.mocked(downloadFromDrive).mockResolvedValue(await makePptx('week1.pptx', { 1: [['Stacks']] }))
  render(<SourcePicker onAdd={onAdd} />)
  await userEvent.click(driveButton())
  await vi.waitFor(() => expect(onAdd).toHaveBeenCalled())
  expect(onAdd.mock.calls[0]![0]).toMatchObject({ name: 'week1.pptx', link: file.url, pages: [{ page: 1, text: 'Stacks' }] })
})

test('a file that cannot be downloaded says why', async () => {
  vi.mocked(downloadFromDrive).mockRejectedValue(new ExtractError('Nope.'))
  render(<SourcePicker onAdd={onAdd} />)
  await userEvent.click(driveButton())
  expect(await screen.findByRole('alert')).toHaveTextContent('week1.pptx: Nope.')
  expect(driveButton()).toBeEnabled()
})

test('a problem with Google itself says why', async () => {
  vi.mocked(pickFromDrive).mockRejectedValue(new ExtractError('Allow pop-ups.'))
  render(<SourcePicker onAdd={onAdd} />)
  await userEvent.click(driveButton())
  expect(await screen.findByRole('alert')).toHaveTextContent('Allow pop-ups.')
})
