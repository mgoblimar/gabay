import { useEffect, useRef, type RefObject } from 'react'
import { shouldScroll } from '../../lib/reading/follow'
import type { ReadingPlace } from '../../lib/reading/player'

/** Brings each new sentence into view, unless the student scrolled away. */
export function useFollowReading(place: ReadingPlace | undefined, bar: RefObject<HTMLElement | null>): void {
  const last = useRef<{ top: number; bottom: number }>(undefined)

  useEffect(() => {
    const marked = document.querySelectorAll('[data-reading]')
    const first = marked[0]
    if (!place || !first) return
    // Measured from the top of the page, so the last place stays right after scrolling.
    const scrolled = window.scrollY
    const now = {
      top: first.getBoundingClientRect().top + scrolled,
      bottom: marked[marked.length - 1]!.getBoundingClientRect().bottom + scrolled,
    }
    const barHeight = bar.current?.offsetHeight ?? 0
    const view = { top: scrolled, bottom: scrolled + window.innerHeight - barHeight }
    if (shouldScroll({ view, last: last.current, now, hasJumped: place.hasJumped })) {
      const isCalm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      first.scrollIntoView({ block: 'center', behavior: isCalm ? 'auto' : 'smooth' })
    }
    last.current = now
  }, [place, bar])
}
