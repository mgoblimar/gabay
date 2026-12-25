import 'fake-indexeddb/auto'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, vi } from 'vitest'
import * as browserAi from '../../lib/ai/browserAi'
import { listModels } from '../../lib/ai/openAiServer'
import { runWith } from '../../lib/ai/runJob'
import { readAiSettings, reloadAiSettings } from '../../lib/ai/settings'
import { renderAt } from '../../test/renderAt'
import { SettingsPage } from './SettingsPage'

vi.mock('../../lib/ai/browserAi')
vi.mock('../../lib/ai/openAiServer')
vi.mock('../../lib/ai/runJob')
const ai = vi.mocked(browserAi)

beforeEach(() => {
  localStorage.clear()
  reloadAiSettings()
  vi.resetAllMocks()
  ai.useBrowserAi.mockReturnValue({ phase: 'idle' })
  ai.downloadedModels.mockResolvedValue([])
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.restoreAllMocks()
})

const show = () => renderAt('/settings', '/settings', <SettingsPage />)
const press = async (name: string | RegExp) => userEvent.click(await screen.findByRole('button', { name }))

test('starts with the hosted AI, and its test reaches our server', async () => {
  vi.mocked(runWith).mockResolvedValue({ isReady: true })
  show()
  expect(screen.getByRole('radio', { name: /Gabay's AI/ })).toBeChecked()
  await press('Test connection')
  expect(await screen.findByText('It works. This AI answered.')).toBeInTheDocument()
  expect(vi.mocked(runWith).mock.calls[0]![0]).toBe('hosted')
})

test('a local AI shows the Ollama tip with this site, and lists its models first', async () => {
  vi.mocked(listModels).mockResolvedValue(['llama3.2:latest'])
  show()
  await userEvent.click(screen.getByRole('radio', { name: /On this computer/ }))
  expect(screen.getByText(`setx OLLAMA_ORIGINS "${window.location.origin}"`)).toBeInTheDocument()
  await press('Test connection')
  expect(await screen.findByText(/llama3.2:latest/)).toBeInTheDocument()
  expect(runWith).not.toHaveBeenCalled()
})

test('the key of an own server is hidden, saved only in this browser, and a failure says why', async () => {
  vi.mocked(runWith).mockRejectedValue(new Error('Your server did not accept the key.'))
  show()
  await userEvent.click(screen.getByRole('radio', { name: /My own server/ }))
  await userEvent.type(screen.getByLabelText('Address'), 'https://ai.test/v1')
  await userEvent.type(screen.getByLabelText(/^Model/), 'gemma')
  const key = screen.getByLabelText(/^Key/)
  expect(key).toHaveAttribute('type', 'password')
  await userEvent.type(key, 'secret')
  await press('Test connection')
  expect(await screen.findByRole('alert')).toHaveTextContent('did not accept the key')
  expect(readAiSettings()).toMatchObject({ bigger: 'own', own: { url: 'https://ai.test/v1', model: 'gemma', key: 'secret' } })
})

test('both browser models are offered with their size, and a download can start', async () => {
  show()
  await press('Download Qwen3.5 2B (1.28 GB)')
  expect(ai.downloadModel).toHaveBeenCalledWith('qwen-2b')
  expect(screen.getByRole('button', { name: 'Download Qwen3.5 0.8B (0.53 GB)' })).toBeInTheDocument()
})

test('a running download shows how far it is and can be cancelled', async () => {
  ai.useBrowserAi.mockReturnValue({ phase: 'downloading', model: 'qwen-2b', loaded: 640_000_000, total: 1_280_000_000 })
  show()
  expect(screen.getByRole('progressbar', { name: 'Download' })).toHaveAttribute('value', '50')
  expect(screen.getByText(/50%, 640 of 1,280 MB/)).toBeInTheDocument()
  await press('Cancel')
  expect(ai.cancelDownload).toHaveBeenCalled()
})

test('a downloaded model can be used, turned off and deleted', async () => {
  ai.downloadedModels.mockResolvedValue(['qwen-2b'])
  show()
  await press('Use Qwen3.5 2B')
  expect(readAiSettings()).toMatchObject({ isBrowserOn: true, browserModel: 'qwen-2b' })
  expect(within(screen.getAllByRole('listitem')[0]!).getByText('In use')).toBeInTheDocument()
  await press('Turn off Qwen3.5 2B')
  expect(readAiSettings().isBrowserOn).toBe(false)
  await press('Delete Qwen3.5 2B')
  expect(ai.deleteModel).toHaveBeenCalledWith('qwen-2b')
})

test('a failed download says why, but a cancelled one is not a problem', async () => {
  ai.downloadModel.mockRejectedValueOnce(new DOMException('stopped', 'AbortError')).mockRejectedValueOnce(new Error('There is not enough space.'))
  show()
  await press(/Download Qwen3.5 2B/)
  expect(screen.queryByRole('alert')).toBeNull()
  await press(/Download Qwen3.5 2B/)
  expect(await screen.findByRole('alert')).toHaveTextContent('not enough space')
})
