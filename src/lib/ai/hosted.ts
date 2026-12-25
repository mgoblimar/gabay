import { whileStarting } from '../aiStatus.js'
import type { ApiResult } from '../apiResult.js'
import { AnswerError } from './askJson.js'
import type { Job } from './jobs.js'
import type { RunOptions } from './runJob.js'

/** Runs a job on our own server, which holds the AI key. Only the job's name and
    input are sent. The server writes the prompt itself, so nobody can use it as
    a free chatbot. Every error has a message a student can act on. */

export const WAIT_MS = 20_000
const MAX_WAITS = 60 // 20 minutes

export async function runHosted<In, Raw, Out>(job: Job<In, Raw, Out>, input: In, { signal }: RunOptions): Promise<Out> {
  for (let i = 0; i < MAX_WAITS; i++) {
    const result = await send(`/api/${job.name}`, input, signal)
    if (result?.success) {
      const checked = job.result.safeParse(result.data)
      if (checked.success) return checked.data
    }
    if (!result || result.success) throw new Error('The server gave an answer Gabay could not read. Please try again.')
    if (result.code === 'unusable') throw new AnswerError(result.error)
    if (result.code !== 'starting') throw new Error(result.error)
    await whileStarting(pause(WAIT_MS, signal))
  }
  throw new Error('The AI did not start. Please try again later.')
}

/** `null` means the answer wasn't ours, such as an error page from the host. */
async function send(url: string, body: unknown, signal?: AbortSignal): Promise<ApiResult<unknown> | null> {
  let response: Response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    })
  } catch (cause) {
    signal?.throwIfAborted()
    throw new Error('Gabay could not reach the server. Check your connection and try again.', { cause })
  }
  const result: unknown = await response.json().catch(() => null)
  signal?.throwIfAborted()
  return isApiResult(result) ? result : null
}

function isApiResult(value: unknown): value is ApiResult<unknown> {
  if (typeof value !== 'object' || value === null || !('success' in value)) return false
  return value.success === true || ('error' in value && typeof value.error === 'string')
}

function pause(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer)
      reject(signal?.reason)
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', stop)
      resolve()
    }, ms)
    if (signal?.aborted) stop()
    else signal?.addEventListener('abort', stop, { once: true })
  })
}
