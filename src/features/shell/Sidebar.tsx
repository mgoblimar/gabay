import { NavLink } from 'react-router'
import { useNotes, useSubjects } from '../../data/db'
import { sortNotes } from '../../lib/sortNotes'
import type { Subject } from '../../lib/types'
import { DisplaySettings } from '../reading/DisplaySettings'
import { useReviewQueue } from '../review/useReview'

/** The vault's contents. NavLink marks the open page with aria-current. */
export function Sidebar() {
  const subjects = useSubjects() ?? []
  const dueCount = useReviewQueue()?.queue.length ?? 0
  return (
    <>
      <ul className="sidebar-main">
        <li>
          <NavLink to="/" end>
            Your vault
          </NavLink>
        </li>
        <li>
          <NavLink to="/review">{dueCount > 0 ? `Review (${dueCount})` : 'Review'}</NavLink>
        </li>
        <li>
          <NavLink to="/map">Map</NavLink>
        </li>
        <li>
          <NavLink to="/add">Add notes</NavLink>
        </li>
        <li>
          <NavLink to="/export">Backup and export</NavLink>
        </li>
        <li>
          <NavLink to="/settings">Settings</NavLink>
        </li>
      </ul>
      <DisplaySettings />
      {subjects.map((subject) => (
        <SubjectTopics key={subject.id} subject={subject} />
      ))}
    </>
  )
}

function SubjectTopics({ subject }: { subject: Subject }) {
  const notes = sortNotes(useNotes(subject.id) ?? [])
  return (
    <section className="sidebar-subject">
      <h2>{subject.name}</h2>
      <ul>
        {notes.map((note) => (
          <li key={note.id}>
            <NavLink to={`/note/${note.id}`}>{note.title}</NavLink>
          </li>
        ))}
      </ul>
    </section>
  )
}
