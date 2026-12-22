import { NavLink } from 'react-router'
import { useNotes, useSubjects } from '../../data/db'
import { sortNotes } from '../../lib/sortNotes'
import type { Subject } from '../../lib/types'

/** The vault's contents. NavLink marks the open page with aria-current. */
export function Sidebar() {
  const subjects = useSubjects() ?? []
  return (
    <>
      <ul className="sidebar-main">
        <li>
          <NavLink to="/" end>
            Your vault
          </NavLink>
        </li>
        <li>
          <NavLink to="/add">Add notes</NavLink>
        </li>
      </ul>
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
