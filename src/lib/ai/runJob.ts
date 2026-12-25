import { askJson, type Complete } from './askJson.js'
import { completeInBrowser } from './browserAi.js'
import { runHosted } from './hosted.js'
import type { Job } from './jobs.js'
import { completeOnServer } from './openAiServer.js'
import { readAiSettings, type AiSettings } from './settings.js'

export interface RunOptions {
  /** Cancels the job. It then fails with an AbortError. */
  signal?: AbortSignal
}

export type Provider = 'browser' | 'hosted' | 'local' | 'own'

/** Small jobs stay in the browser when they can. Big ones never go there. */
export function pickProvider(size: Job<never, never, never>['size'], { isBrowserOn, bigger }: AiSettings): Provider {
  if (size === 'small' && isBrowserOn) return 'browser'
  if (bigger !== 'none') return bigger
  throw new Error(
    isBrowserOn
      ? 'This needs a bigger AI than the small one in your browser. Choose one in Settings.'
      : 'No AI is turned on. Choose one in Settings. Everything already in your vault still works.',
  )
}

/** The one function every AI feature calls. */
export async function runJob<In, Raw, Out>(job: Job<In, Raw, Out>, input: In, options: RunOptions = {}): Promise<Out> {
  return runWith(pickProvider(job.size, readAiSettings()), job, input, options)
}

/** Runs a job with one provider, for testing a connection. */
export async function runWith<In, Raw, Out>(provider: Provider, job: Job<In, Raw, Out>, input: In, options: RunOptions = {}): Promise<Out> {
  if (provider === 'hosted') return runHosted(job, input, options)
  const { schema, toResult } = job.answer(input)
  const question = { name: job.name, schema, maxTokens: job.maxTokens, ...job.prompt(input) }
  return toResult(await askJson(question, completeWith(provider, options)))
}

function completeWith(provider: 'browser' | 'local' | 'own', { signal }: RunOptions): Complete {
  if (provider === 'browser') return (request) => completeInBrowser(request, signal)
  return (request) => completeOnServer({ kind: provider, ...readAiSettings()[provider] }, request, signal)
}
