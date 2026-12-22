import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { focusMain, MAIN_ID } from './useFocusOnNavigate'
import './shell.css'

interface ShellProps {
  sidebar: ReactNode
  children: ReactNode
}

/** Page layout: the vault on the left, the open page on the right.
    On small screens the vault becomes a drawer. */
export function Shell({ sidebar, children }: ShellProps) {
  const [isOpen, setIsOpen] = useState(false)
  const topicsButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!isOpen) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setIsOpen(false)
      topicsButton.current?.focus()
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [isOpen])

  const closeOnLink = (event: MouseEvent) => {
    if ((event.target as Element).closest('a')) setIsOpen(false)
  }

  return (
    <div className="shell">
      <button type="button" className="button skip-button" onClick={focusMain}>
        Skip to content
      </button>
      <header className="shell-bar">
        <a className="wordmark" href="#/">
          Gabay
        </a>
        <button
          ref={topicsButton}
          type="button"
          className="shell-topics"
          aria-expanded={isOpen}
          aria-controls="vault"
          onClick={() => setIsOpen(!isOpen)}
        >
          Topics
        </button>
      </header>
      <nav id="vault" aria-label="Vault" className="shell-vault" data-open={isOpen} onClick={closeOnLink}>
        {sidebar}
      </nav>
      <main id={MAIN_ID} tabIndex={-1} className="shell-main">{children}</main>
    </div>
  )
}
