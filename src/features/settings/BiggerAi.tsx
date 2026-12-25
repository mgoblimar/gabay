import type { ReactNode } from 'react'
import { helloJob } from '../../lib/ai/jobs'
import { listModels } from '../../lib/ai/openAiServer'
import { runWith } from '../../lib/ai/runJob'
import { changeAiSettings, readAiSettings, useAiSettings, type Bigger } from '../../lib/ai/settings'
import { useAiStarting } from '../../lib/aiStatus'
import { OllamaTip } from './OllamaTip'
import { useTask } from './useTask'

const CHOICES: { bigger: Bigger; name: string; hint: string }[] = [
  { bigger: 'hosted', name: "Gabay's AI", hint: 'Nothing to set up. Your text goes to our server.' },
  { bigger: 'local', name: 'On this computer', hint: 'Ollama or LM Studio. Your text stays with you.' },
  { bigger: 'own', name: 'My own server', hint: 'Any address that speaks the OpenAI format.' },
  { bigger: 'none', name: 'None', hint: 'No bigger AI. Notes you already have still work.' },
]

/** Who writes notes and cards, and explains in Taglish and Bisaya. */
export function BiggerAi() {
  const { bigger } = useAiSettings()
  return (
    <section className="settings-part" aria-labelledby="bigger-ai">
      <h2 id="bigger-ai">Bigger AI</h2>
      <p>Writes notes and cards from your files, and explains paragraphs in simple English, Taglish or Bisaya.</p>
      <fieldset className="settings-choices">
        <legend className="visually-hidden">Which bigger AI to use</legend>
        {CHOICES.map((choice) => (
          <label key={choice.bigger}>
            <input type="radio" name="bigger-ai" checked={bigger === choice.bigger} onChange={() => changeAiSettings({ bigger: choice.bigger })} />
            <span>
              <strong>{choice.name}</strong>
              <small>{choice.hint}</small>
            </span>
          </label>
        ))}
      </fieldset>
      {/* The key clears the last result when another AI is chosen. */}
      {bigger === 'hosted' && <TestConnection key="hosted" provider="hosted" />}
      {bigger === 'local' && (
        <ServerFields key="local" provider="local">
          <OllamaTip />
        </ServerFields>
      )}
      {bigger === 'own' && (
        <ServerFields key="own" provider="own">
          <KeyField />
        </ServerFields>
      )}
    </section>
  )
}

function ServerFields({ provider, children }: { provider: 'local' | 'own'; children: ReactNode }) {
  const settings = useAiSettings()
  const { url, model } = settings[provider]
  const change = (next: { url?: string; model?: string }) => changeAiSettings({ [provider]: { ...readAiSettings()[provider], ...next } })
  return (
    <div className="settings-server">
      <label>
        Address
        <input
          type="url"
          value={url}
          placeholder={provider === 'local' ? 'http://localhost:11434/v1' : 'https://your-server.example/v1'}
          onChange={(event) => change({ url: event.target.value })}
        />
      </label>
      <label>
        Model
        <input value={model} spellCheck={false} onChange={(event) => change({ model: event.target.value })} />
        <small>Leave it empty and test the connection to see which models there are.</small>
      </label>
      {children}
      <TestConnection provider={provider} />
    </div>
  )
}

function KeyField() {
  const { own } = useAiSettings()
  return (
    <label>
      Key
      <input
        type="password"
        value={own.key}
        autoComplete="off"
        onChange={(event) => changeAiSettings({ own: { ...readAiSettings().own, key: event.target.value } })}
      />
      <small>Kept in this browser and sent only to your server. Don't save it on a shared computer.</small>
    </label>
  )
}

async function test(provider: 'hosted' | 'local' | 'own', signal: AbortSignal): Promise<string> {
  if (provider !== 'hosted') {
    const server = readAiSettings()[provider]
    if (!server.model.trim()) {
      const models = await listModels({ kind: provider, ...server }, signal)
      return models.length > 0 ? `Found these models: ${models.join(', ')}. Type one above and test again.` : 'Connected, but there are no models yet. Download one first.'
    }
  }
  await runWith(provider, helloJob, { text: 'Hello' }, { signal })
  return 'It works. This AI answered.'
}

function TestConnection({ provider }: { provider: 'hosted' | 'local' | 'own' }) {
  const isAiStarting = useAiStarting()
  const { isRunning, done, error, run, cancel } = useTask('The connection could not be tested. Please try again.')
  return (
    <div className="settings-test">
      <div className="settings-buttons">
        <button type="button" className="button button-quiet" disabled={isRunning} onClick={() => void run((signal) => test(provider, signal))}>
          Test connection
        </button>
        {isRunning && (
          <button type="button" className="quiet-button" onClick={cancel}>
            Cancel
          </button>
        )}
      </div>
      <p role="status" className="settings-status">
        {isRunning ? (isAiStarting ? 'Starting the AI. This can take a few minutes.' : 'Waiting for an answer…') : done}
      </p>
      {error && (
        <p className="form-problem" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
