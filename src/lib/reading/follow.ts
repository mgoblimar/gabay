interface Lines {
  top: number
  bottom: number
}

interface FollowQuestion {
  /** The part of the page the student can see. */
  view: Lines
  /** The sentence before this one. */
  last?: Lines
  now: Lines
  hasJumped: boolean
}

/** Follow the reading only while the student is with it. If the last sentence
    was already off screen, they scrolled away on purpose. */
export function shouldScroll({ view, last, now, hasJumped }: FollowQuestion): boolean {
  const isAllVisible = now.top >= view.top && now.bottom <= view.bottom
  if (isAllVisible) return false
  return hasJumped || (last !== undefined && last.bottom > view.top && last.top < view.bottom)
}
