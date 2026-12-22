import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router'

export const MAIN_ID = 'main'

export const focusMain = () => document.getElementById(MAIN_ID)?.focus({ preventScroll: true })

/** After a link is followed, keyboard and screen reader users continue from
    the new page instead of the top of the sidebar. */
export function useFocusOnNavigate(): void {
  const { pathname } = useLocation()
  const lastPath = useRef(pathname)
  useEffect(() => {
    if (lastPath.current === pathname) return
    lastPath.current = pathname
    focusMain()
  }, [pathname])
}
