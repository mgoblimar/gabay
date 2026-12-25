import { useEffect } from 'react'
import { BiggerAi } from './BiggerAi'
import { BrowserAi } from './BrowserAi'
import './settings.css'

/** Which AI does the work. Nothing here is needed to read, review or export. */
export function SettingsPage() {
  useEffect(() => {
    document.title = 'Settings · Gabay'
  }, [])

  return (
    <div className="settings">
      <h1>Settings</h1>
      <p className="settings-intro">Choose which AI helps you. Your notes, reviews and exports work without any of them.</p>
      <BiggerAi />
      <BrowserAi />
    </div>
  )
}
