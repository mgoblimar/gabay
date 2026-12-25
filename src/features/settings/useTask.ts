import { useEffect, useRef, useState } from 'react'

export interface TaskState {
  isRunning: boolean
  done?: string
  error?: string
}

/** One thing a button starts: it can be cancelled, and it stops when the student
    leaves the page. `work` returns what to say when it worked. */
export function useTask(problem: string) {
  const [state, setState] = useState<TaskState>({ isRunning: false })
  const running = useRef<AbortController>(undefined)

  useEffect(() => () => running.current?.abort(), [])

  async function run(work: (signal: AbortSignal) => Promise<string>): Promise<void> {
    running.current?.abort()
    const controller = (running.current = new AbortController())
    setState({ isRunning: true })
    try {
      const done = await work(controller.signal)
      if (!controller.signal.aborted) setState({ isRunning: false, done })
    } catch (cause) {
      if (controller.signal.aborted) return
      console.error(problem, cause)
      setState({ isRunning: false, error: cause instanceof Error ? cause.message : problem })
    }
  }

  function cancel(): void {
    running.current?.abort()
    setState({ isRunning: false })
  }

  return { ...state, run, cancel }
}
