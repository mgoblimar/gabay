import { useEffect, useState } from 'react'
import { keepStorage } from '../../data/db'
import { cancelDownload, deleteModel, downloadedModels, downloadModel, useBrowserAi } from '../../lib/ai/browserAi'
import { BROWSER_MODELS, type BrowserModel, type BrowserModelId } from '../../lib/ai/browserModels'
import { changeAiSettings, useAiSettings } from '../../lib/ai/settings'

/** Download, choose and remove the small models that run on this device. */
export function BrowserAi() {
  const { isBrowserOn, browserModel } = useAiSettings()
  const { phase } = useBrowserAi()
  const [saved, setSaved] = useState<BrowserModelId[]>()
  const [problem, setProblem] = useState('')

  // Looks again after a download ends, and when a model turns out to be gone.
  useEffect(() => {
    if (phase !== 'idle') return
    // eslint-disable-next-line no-restricted-syntax -- the model files are in the browser's file cache, not in db.ts
    downloadedModels()
      .then(setSaved)
      .catch((cause: unknown) => {
        console.error('Could not look for downloaded models', cause)
        setSaved([])
      })
  }, [phase, isBrowserOn])

  async function attempt(work: () => Promise<void>): Promise<void> {
    setProblem('')
    try {
      await work()
      setSaved(await downloadedModels())
    } catch (cause) {
      if (isCancelled(cause)) return
      console.error('The browser model had a problem', cause)
      setProblem(cause instanceof Error ? cause.message : 'That did not work. Please try again.')
    }
  }

  const start = (id: BrowserModelId) =>
    attempt(() => {
      void keepStorage()
      return downloadModel(id)
    })

  return (
    <section className="settings-part" aria-labelledby="browser-ai">
      <h2 id="browser-ai">Small AI on this device</h2>
      <p>
        Explains why you missed a card and tidies notes you paste. It runs inside your browser, so that text never leaves your device. You download it once, so
        use Wi-Fi.
      </p>
      {!window.crossOriginIsolated && (
        <p className="settings-notice">This browser can only run it slowly. Chrome or Edge on a laptop is several times faster.</p>
      )}
      <ul className="settings-models">
        {BROWSER_MODELS.map((model) => (
          <ModelRow
            key={model.id}
            model={model}
            isSaved={saved?.includes(model.id)}
            isInUse={isBrowserOn && browserModel === model.id}
            onDownload={() => void start(model.id)}
            onDelete={() => void attempt(() => deleteModel(model.id))}
          />
        ))}
      </ul>
      {problem && (
        <p className="form-problem" role="alert">
          {problem}
        </p>
      )}
    </section>
  )
}

const isCancelled = (cause: unknown) => typeof cause === 'object' && cause !== null && 'name' in cause && cause.name === 'AbortError'

interface ModelRowProps {
  model: BrowserModel
  /** `undefined` while we are still looking. */
  isSaved: boolean | undefined
  isInUse: boolean
  onDownload: () => void
  onDelete: () => void
}

function ModelRow({ model, isSaved, isInUse, onDownload, onDelete }: ModelRowProps) {
  const ai = useBrowserAi()
  const isMine = ai.phase !== 'idle' && ai.model === model.id
  const isBusy = ai.phase !== 'idle'
  return (
    <li>
      <div>
        <h3>
          {model.name} {isInUse && <strong>In use</strong>}
        </h3>
        <p>{model.hint}</p>
      </div>
      <div className="settings-buttons">
        {isSaved === false && !isMine && (
          <button type="button" className="button" disabled={isBusy} onClick={onDownload}>
            Download {model.name} ({model.size})
          </button>
        )}
        {isSaved && !isMine && (
          <>
            <button
              type="button"
              className="button button-quiet"
              disabled={isBusy}
              onClick={() => changeAiSettings({ isBrowserOn: !isInUse, browserModel: model.id })}
            >
              {isInUse ? `Turn off ${model.name}` : `Use ${model.name}`}
            </button>
            <button type="button" className="quiet-button" disabled={isBusy} onClick={onDelete}>
              Delete {model.name}
            </button>
          </>
        )}
      </div>
      {isMine && ai.phase === 'downloading' && <DownloadProgress loaded={ai.loaded} total={ai.total} />}
      <p role="status" className="settings-status">
        {isMine && ai.phase === 'loading' && 'Starting the model…'}
      </p>
    </li>
  )
}

const inMb = (bytes: number) => Math.round(bytes / 1_000_000).toLocaleString('en')

function DownloadProgress({ loaded, total }: { loaded: number; total: number }) {
  const percent = total > 0 ? Math.floor((loaded / total) * 100) : 0
  return (
    <div className="settings-progress">
      <progress max={100} value={percent} aria-label="Download" />
      <span>
        {percent}%, {inMb(loaded)} of {inMb(total)} MB. Keep this tab open.
      </span>
      <button type="button" className="quiet-button" onClick={cancelDownload}>
        Cancel
      </button>
    </div>
  )
}
