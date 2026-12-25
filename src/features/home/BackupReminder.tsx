import { Link } from 'react-router'
import { useReminder } from '../../data/backup'
import { countOf } from '../../lib/countOf'
import { daysBetween, localDay } from '../../lib/schedule'

/** One line, only when the student's own notes changed and the last backup is a week old. */
export function BackupReminder() {
  const last = useReminder()
  if (!last) return null
  const hasBackup = last.mark !== undefined
  const age = daysBetween(localDay(new Date(last.at)), localDay(new Date()))
  return (
    <p className="backup-reminder">
      <span>{hasBackup ? `Your last backup was ${countOf(age, 'day')} ago.` : 'Your notes are only in this browser.'}</span>{' '}
      <Link to="/export">{hasBackup ? 'Download a new one' : 'Download a backup'}</Link>
    </p>
  )
}
