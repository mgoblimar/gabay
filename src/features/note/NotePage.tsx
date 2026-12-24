import { useEffect } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { useCardsOf, useNote, useNotes, useSources, useSubjects } from '../../data/db'
import { linkedTitles } from '../../lib/links'
import { sortNotes } from '../../lib/sortNotes'
import type { Note, Source } from '../../lib/types'
import { ReadFromHere, ReadToMe } from '../reading/ReadButtons'
import { ReaderBar } from '../reading/ReaderBar'
import { SpokenText } from '../reading/SpokenText'
import { ReaderContext, useReader } from '../reading/useReader'
import { AnswerParagraph } from './AnswerParagraph'
import { NoteCards } from './NoteCards'
import { NoteText } from './NoteText'
import './note.css'

export function NotePage() {
  const { noteId = '' } = useParams()
  const note = useNote(noteId)

  if (note === undefined) return null // still loading
  if (note === null) {
    return (
      <div className="note-missing">
        <h1>This note isn't here</h1>
        <p>It may have been deleted, or it was made in another browser.</p>
        <Link to="/">Back to your vault</Link>
      </div>
    )
  }
  return <OpenNote key={note.id} note={note} />
}

/** The missed card this note was opened for, from "Show me where". */
function useMissedCard(noteId: string) {
  const [params] = useSearchParams()
  const card = useCardsOf(noteId)?.find(({ id }) => id === params.get('card'))
  return card && { ...card, backTo: params.get('in') === 'note' ? `/review/${noteId}` : '/review' }
}

function OpenNote({ note }: { note: Note }) {
  const reader = useReader(note)
  const missed = useMissedCard(note.id)
  const notes = useNotes(note.subjectId) ?? []
  const sources = useSources(note.subjectId) ?? []
  const subject = useSubjects()?.find((s) => s.id === note.subjectId)

  useEffect(() => {
    document.title = `${note.title} · Gabay`
  }, [note.title])

  return (
    <ReaderContext value={reader}>
      <article className="note">
        <header className="note-head">
          <p className="note-subject">
            <Link to="/">Your vault</Link> / {subject?.name}
          </p>
          <h1>
            <SpokenText blockId="title" text={note.title} />
          </h1>
          <p className="note-summary">
            <SpokenText blockId="summary" text={note.summary} />
          </p>
          {subject?.mode === 'nursing' && <p className="note-notice">Study aid only. Not clinical advice.</p>}
          <ReadToMe />
        </header>

        <div className="note-body">
          {note.paragraphs.map((paragraph, index) => {
            const previous = note.paragraphs[index - 1]
            const isNewPage = previous?.page !== paragraph.page || previous.sourceId !== paragraph.sourceId
            return (
              <div className="note-row" key={paragraph.id}>
                {paragraph.id === missed?.paragraphId ? (
                  <AnswerParagraph key={missed.id} paragraphId={paragraph.id} question={missed.question} backTo={missed.backTo}>
                    <NoteText paragraph={paragraph} notes={notes} />
                  </AnswerParagraph>
                ) : (
                  <NoteText paragraph={paragraph} notes={notes}>
                    <ReadFromHere blockId={paragraph.id} />
                  </NoteText>
                )}
                {isNewPage && <PageReference source={sources.find((s) => s.id === paragraph.sourceId)} page={paragraph.page} />}
              </div>
            )
          })}
        </div>

        <div className="note-side">
          {note.keyTerms.length > 0 && <KeyTerms terms={note.keyTerms} />}
          <LinkedFrom note={note} notes={notes} />
          <OriginalFiles note={note} sources={sources} />
        </div>

        <NoteCards note={note} />

        <NextTopic note={note} notes={notes} />
      </article>
      <ReaderBar />
    </ReaderContext>
  )
}

function NextTopic({ note, notes }: { note: Note; notes: Note[] }) {
  const inOrder = sortNotes(notes)
  const position = inOrder.findIndex((other) => other.id === note.id)
  if (position === -1) return null // still loading
  const next = inOrder[position + 1]
  return (
    <p className="note-next">
      <Link className="button button-quiet" to={next ? `/note/${next.id}` : '/'}>
        {next ? `Next topic: ${next.title}` : 'Last topic. Back to your vault'}
      </Link>
    </p>
  )
}

function PageReference({ source, page }: { source: Source | undefined; page: number }) {
  return (
    <aside className="note-page-ref">
      <span>{source?.name}</span>
      <span>p. {page}</span>
    </aside>
  )
}

function KeyTerms({ terms }: { terms: Note['keyTerms'] }) {
  return (
    <section className="note-section" aria-labelledby="key-terms">
      <h2 id="key-terms">Key terms</h2>
      <dl className="note-terms">
        {terms.map(({ term, meaning }) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd>{meaning}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function LinkedFrom({ note, notes }: { note: Note; notes: Note[] }) {
  const linking = sortNotes(notes.filter((other) => other.id !== note.id && linkedTitles(other).includes(note.title)))
  if (linking.length === 0) return null
  return (
    <section className="note-section" aria-labelledby="linked-from">
      <h2 id="linked-from">Linked from</h2>
      <ul className="note-links">
        {linking.map((other) => (
          <li key={other.id}>
            <Link className="note-link" to={`/note/${other.id}`}>
              {other.title}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function OriginalFiles({ note, sources }: { note: Note; sources: Source[] }) {
  const used = new Set(note.paragraphs.map((paragraph) => paragraph.sourceId))
  const withLinks = sources.filter((source) => source.link && used.has(source.id))
  if (withLinks.length === 0) return null
  return (
    <section className="note-section" aria-labelledby="originals">
      <h2 id="originals">Original files</h2>
      <ul className="note-links">
        {withLinks.map((source) => (
          <li key={source.id}>
            <a href={source.link} target="_blank" rel="noreferrer">
              Open original: {source.name}
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
