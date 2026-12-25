import { Link } from 'react-router'

/** Shown before a big job when only the small browser model is on, or no AI at all. */
export function NeedsBiggerAi({ what }: { what: string }) {
  return (
    <p className="needs-ai">
      {what} needs a bigger AI. <Link to="/settings">Choose one in Settings</Link>.
    </p>
  )
}
