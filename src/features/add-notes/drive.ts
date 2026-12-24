import { ExtractError } from '../../lib/extract'

/** "Pick from Google Drive". The student signs in with Google and picks files in
    Google's own window. The `drive.file` permission lets Gabay read only those
    files. The key to them (the token) is never stored and stops working in an hour. */
const SCOPE = 'https://www.googleapis.com/auth/drive.file'
const FILES_URL = 'https://www.googleapis.com/drive/v3/files'

const SLIDES = 'application/vnd.google-apps.presentation'
const DOCS = 'application/vnd.google-apps.document'
const PPTX = 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
const PDF = 'application/pdf'

const NO_GOOGLE = 'Google Drive could not be opened. Check your connection, or download the file and choose it here.'
const BLOCKED = 'Your browser blocked the Google window. Allow pop-ups for this site, then try again.'
const NO_DOWNLOAD = 'Google would not let Gabay read this file. It may be too large, or its owner may have turned off downloads. If you can, download it yourself and choose it here.'

export interface DriveFile {
  id: string
  name: string
  mimeType: string
  url: string
}

export interface DrivePick {
  token: string
  files: DriveFile[]
}

const NOTHING: DrivePick = { token: '', files: [] }

/** These three identify Gabay to Google. They are public by design: Google
    accepts them only from this site's address. */
const setup = () => ({
  clientId: import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined,
  apiKey: import.meta.env.VITE_GOOGLE_API_KEY as string | undefined,
  projectNumber: import.meta.env.VITE_GOOGLE_PROJECT_NUMBER as string | undefined,
})

export const isDriveReady = () => Object.values(setup()).every(Boolean)

let loading: Promise<void> | undefined

/** Google's scripts, loaded once. After a failure the next call tries again. */
export function loadGoogle(): Promise<void> {
  loading ??= loadScripts().catch((cause: unknown) => {
    loading = undefined
    throw cause
  })
  return loading
}

async function loadScripts(): Promise<void> {
  await Promise.all([
    window.gapi ?? loadScript('https://apis.google.com/js/api.js'),
    window.google?.accounts ?? loadScript('https://accounts.google.com/gsi/client'),
  ])
  await new Promise<void>((resolve, reject) => {
    window.gapi!.load('picker', { callback: resolve, onerror: () => reject(new ExtractError(NO_GOOGLE)) })
  })
}

/** Closing a Google window picks nothing. That is a choice, not an error. */
export async function pickFromDrive(): Promise<DrivePick> {
  await loadGoogle()
  const token = await signIn()
  return token ? { token, files: await openPicker(token) } : NOTHING
}

function signIn(): Promise<string | undefined> {
  return new Promise((resolve, reject) => {
    const client = window.google!.accounts.oauth2.initTokenClient({
      client_id: setup().clientId!,
      scope: SCOPE,
      callback: (answer) => resolve(answer.access_token),
      error_callback: ({ type }) => {
        if (type === 'popup_closed') resolve(undefined)
        else reject(new ExtractError(type === 'popup_failed_to_open' ? BLOCKED : NO_GOOGLE))
      },
    })
    client.requestAccessToken()
  })
}

function openPicker(token: string): Promise<DriveFile[]> {
  const { PickerBuilder, DocsView, Feature } = window.google!.picker
  const { apiKey, projectNumber } = setup()
  return new Promise((resolve) => {
    const view = new DocsView().setIncludeFolders(true).setMimeTypes([PDF, PPTX, SLIDES, DOCS].join(','))
    new PickerBuilder()
      .addView(view)
      .enableFeature(Feature.MULTISELECT_ENABLED)
      .setOAuthToken(token)
      .setDeveloperKey(apiKey!)
      .setAppId(projectNumber!)
      .setCallback(({ action, docs }) => {
        if (action === 'picked') resolve((docs ?? []).map(({ id, name, mimeType, url }) => ({ id, name, mimeType, url })))
        if (action === 'cancel') resolve([])
      })
      .build()
      .setVisible(true)
  })
}

/** Straight from Google to the student's browser. The file never reaches our server. */
export async function downloadFromDrive({ id, name, mimeType }: DriveFile, token: string): Promise<File> {
  const isGoogleFile = mimeType === SLIDES || mimeType === DOCS
  const address = `${FILES_URL}/${encodeURIComponent(id)}`
  const url = isGoogleFile ? `${address}/export?mimeType=${encodeURIComponent(PDF)}` : `${address}?alt=media&supportsAllDrives=true`

  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } }).catch(() => undefined)
  if (!response) throw new ExtractError(NO_GOOGLE)
  if (!response.ok) throw new ExtractError(NO_DOWNLOAD)
  return new File([await response.blob()], withEnding(name, mimeType === PPTX ? '.pptx' : '.pdf'))
}

/** Drive names may lack the ending that tells Gabay how to read the file. */
const withEnding = (name: string, ending: string) => (name.toLowerCase().endsWith(ending) ? name : `${name}${ending}`)

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = src
    script.onload = () => resolve()
    script.onerror = () => {
      script.remove() // so the next try loads it again
      reject(new ExtractError(NO_GOOGLE))
    }
    document.head.append(script)
  })
}

/* The few parts of Google's scripts we use. */

interface PickerView {
  setIncludeFolders(include: boolean): PickerView
  setMimeTypes(types: string): PickerView
}

interface PickerBuilder {
  addView(view: PickerView): PickerBuilder
  enableFeature(feature: string): PickerBuilder
  setOAuthToken(token: string): PickerBuilder
  setDeveloperKey(key: string): PickerBuilder
  setAppId(projectNumber: string): PickerBuilder
  setCallback(callback: (answer: { action: string; docs?: DriveFile[] }) => void): PickerBuilder
  build(): { setVisible(isVisible: boolean): void }
}

interface TokenOptions {
  client_id: string
  scope: string
  callback: (answer: { access_token?: string }) => void
  error_callback: (error: { type: string }) => void
}

declare global {
  interface Window {
    gapi?: { load(library: 'picker', options: { callback: () => void; onerror: () => void }): void }
    google?: {
      accounts: { oauth2: { initTokenClient(options: TokenOptions): { requestAccessToken(): void } } }
      picker: { PickerBuilder: new () => PickerBuilder; DocsView: new () => PickerView; Feature: { MULTISELECT_ENABLED: string } }
    }
  }
}
