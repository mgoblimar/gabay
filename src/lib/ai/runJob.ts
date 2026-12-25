import { runHosted } from './hosted.js'
import type { Job } from './jobs.js'

export interface RunOptions {
  /** Cancels the job. It then fails with an AbortError. */
  signal?: AbortSignal
}

/** The one function every AI feature calls. */
export function runJob<In, Raw, Out>(job: Job<In, Raw, Out>, input: In, options: RunOptions = {}): Promise<Out> {
  return runHosted(job, input, options)
}
