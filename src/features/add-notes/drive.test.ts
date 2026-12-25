// @vitest-environment jsdom
import { afterEach, beforeEach, vi } from 'vitest'
import { downloadFromDrive, isDriveReady, pickFromDrive } from './drive'

const pdf = { id: 'f1', name: 'Week 1.pdf', mimeType: 'application/pdf', url: 'https://drive.google.com/file/d/f1/view' }
const fetchMock = vi.fn<typeof fetch>()

/** Stands in for Google's sign-in and file window. */
function fakeGoogle({ signIn = { access_token: 't1' } as object, failure = '', picked = { action: 'picked', docs: [pdf] } as object } = {}) {
  let callback = (_: object) => {}
  const builder: Record<string, unknown> = { build: () => ({ setVisible: () => callback(picked) }) }
  for (const name of ['addView', 'enableFeature', 'setOAuthToken', 'setDeveloperKey', 'setAppId']) builder[name] = vi.fn(() => builder)
  builder.setCallback = (given: typeof callback) => {
    callback = given
    return builder
  }
  const view: Record<string, unknown> = {}
  for (const name of ['setMimeTypes', 'setIncludeFolders']) view[name] = vi.fn(() => view)
  const initTokenClient = vi.fn((options: { callback: (r: object) => void; error_callback: (e: object) => void }) => ({
    requestAccessToken: () => (failure ? options.error_callback({ type: failure }) : options.callback(signIn)),
  }))
  vi.stubGlobal('gapi', { load: (_: string, options: { callback: () => void }) => options.callback() })
  vi.stubGlobal('google', {
    accounts: { oauth2: { initTokenClient } },
    picker: { PickerBuilder: vi.fn(function () { return builder }), DocsView: vi.fn(function () { return view }), Feature: { MULTISELECT_ENABLED: 'multi' } },
  })
  return { initTokenClient, builder }
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockReset()
  vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'client')
  vi.stubEnv('VITE_GOOGLE_API_KEY', 'key')
  vi.stubEnv('VITE_GOOGLE_PROJECT_NUMBER', '123')
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

test('Drive is only offered when Google is set up', () => {
  expect(isDriveReady()).toBe(true)
  vi.stubEnv('VITE_GOOGLE_API_KEY', '')
  expect(isDriveReady()).toBe(false)
})

test('asks only for the files the student picks, and returns them', async () => {
  const { initTokenClient, builder } = fakeGoogle()
  expect(await pickFromDrive()).toEqual({ token: 't1', files: [pdf] })
  expect(initTokenClient).toHaveBeenCalledWith(expect.objectContaining({ client_id: 'client', scope: 'https://www.googleapis.com/auth/drive.file' }))
  expect(builder.setAppId).toHaveBeenCalledWith('123')
})

test('closing either Google window picks nothing and is not an error', async () => {
  fakeGoogle({ failure: 'popup_closed' })
  expect((await pickFromDrive()).files).toEqual([])
  fakeGoogle({ signIn: { error: 'access_denied' } })
  expect((await pickFromDrive()).files).toEqual([])
  fakeGoogle({ picked: { action: 'cancel' } })
  expect((await pickFromDrive()).files).toEqual([])
})

test('a blocked popup says what to do', async () => {
  fakeGoogle({ failure: 'popup_failed_to_open' })
  await expect(pickFromDrive()).rejects.toThrow(/allow pop-ups/i)
})

test('files are downloaded, and Google Slides and Docs come as PDF', async () => {
  fetchMock.mockImplementation(async () => new Response('data'))
  expect((await downloadFromDrive(pdf, 't1')).name).toBe('Week 1.pdf')
  expect(fetchMock).toHaveBeenLastCalledWith('https://www.googleapis.com/drive/v3/files/f1?alt=media&supportsAllDrives=true', { headers: { Authorization: 'Bearer t1' } })
  const slides = { ...pdf, id: 's/1', name: 'Week 2', mimeType: 'application/vnd.google-apps.presentation' }
  expect((await downloadFromDrive(slides, 't1')).name).toBe('Week 2.pdf')
  expect(fetchMock.mock.lastCall![0]).toBe('https://www.googleapis.com/drive/v3/files/s%2F1/export?mimeType=application%2Fpdf')
})

test('a file whose owner turned off downloads says so', async () => {
  fetchMock.mockResolvedValue(new Response('', { status: 403 }))
  await expect(downloadFromDrive(pdf, 't1')).rejects.toThrow(/download it yourself/i)
})

test('a file without an ending in its name still gets the right one', async () => {
  fetchMock.mockImplementation(async () => new Response('data'))
  expect((await downloadFromDrive({ ...pdf, name: 'Week 1' }, 't1')).name).toBe('Week 1.pdf')
  expect((await downloadFromDrive({ ...pdf, name: 'Week.PDF' }, 't1')).name).toBe('Week.PDF')
  const pptx = 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  expect((await downloadFromDrive({ ...pdf, name: 'Slides', mimeType: pptx }, 't1')).name).toBe('Slides.pptx')
})
