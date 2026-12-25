import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { markBackup, readCopies } from '../../data/backup'
import { useAllNotes, useAllSources, useCards, useSubjects } from '../../data/db'
import { makeBackup } from '../../lib/backup'
import { countOf } from '../../lib/countOf'
import { ankiFile } from '../../lib/export/anki'
import { pickSubject, type ExportData } from '../../lib/export/exportData'
import { vaultFiles, zipVault } from '../../lib/export/obsidian'
import type { Subject } from '../../lib/types'
import { download, exportName } from './download'
import { ExportChoice } from './ExportChoice'
import { RestorePart } from './RestorePart'
import { UnwrittenTopics } from './UnwrittenTopics'
import './export.css'

/** Keeps the student's work safe, and takes it into apps they may already use. */
export function ExportPage() {
  const subjects = useSubjects()
  const sources = useAllSources()
  const notes = useAllNotes()
  const cards = useCards()

  useEffect(() => {
    document.title = 'Backup and export · Gabay'
  }, [])

  if (!subjects || !sources || !notes || !cards) return null // still loading
  return <ExportForm data={{ subjects, sources, notes, cards }} />
}

function ExportForm({ data }: { data: ExportData }) {
  const [chosenId, setChosenId] = useState('')
  const chosen = data.subjects.find(({ id }) => id === chosenId) // nothing if it was deleted in another tab
  const picked = pickSubject(data, chosen?.id)
  const name = chosen?.name ?? 'vault'
  const noNotes = picked.notes.length === 0 ? 'There are no notes to export yet.' : ''
  const noCards = picked.cards.length === 0 ? 'These notes have no cards yet. Open a note and press Make cards.' : ''

  const saveVault = async () => {
    const fileName = exportName(name, 'zip', new Date())
    download(await zipVault(vaultFiles(picked)), fileName)
    return fileName
  }
  const saveDeck = async () => {
    const fileName = exportName(name, 'txt', new Date())
    download(new Blob([ankiFile(picked)], { type: 'text/plain;charset=utf-8' }), fileName)
    return fileName
  }

  const saveBackup = async () => {
    const now = new Date()
    const copies = await readCopies()
    const fileName = exportName('backup', 'json', now)
    download(new Blob([makeBackup(copies, now)], { type: 'application/json' }), fileName)
    await markBackup(copies, now)
    return fileName
  }

  return (
    <div className="export">
      <h1>Backup and export</h1>
      <p className="export-intro">Your notes are only in this browser. A backup keeps them safe and moves them to another device.</p>

      <ExportChoice
        title="Download a backup"
        gives="Everything in one file: notes, cards, review dates, exam dates and the text of your files. Your AI keys are not in it."
        stepsTitle="Keep it safe"
        steps={[
          'Save the file somewhere outside this device, such as your own Google Drive.',
          'Keep it private. It holds the text of your lecture files.',
          'To use it, open this page on any device and choose the file under Restore a backup.',
        ]}
        action="Download backup"
        isMain
        whyNot={data.subjects.length === 0 ? 'There is nothing to back up yet.' : ''}
        whenFailed="The backup could not be made. Refresh the page and try again."
        onSave={saveBackup}
      />
      <RestorePart />

      <h2 className="export-apps">Export to other apps</h2>
      <p className="export-intro">Take a copy of your notes and cards with you. Gabay keeps its own copy.</p>

      <SubjectChoice subjects={data.subjects} chosenId={chosen?.id ?? ''} onChoose={setChosenId} />
      <p className="export-count" role="status">
        Included: {countOf(picked.notes.length, 'note')} and {countOf(picked.cards.length, 'card')}.
      </p>
      {picked.subjects.map((subject) => (
        <UnwrittenTopics key={subject.id} subject={subject} />
      ))}
      {data.notes.length === 0 && (
        <Link className="button" to="/add">
          Add notes
        </Link>
      )}

      {/* The key clears "Saved" when the student picks another subject. */}
      <ExportChoice
        key={`obsidian-${chosen?.id}`}
        title="Obsidian vault (.zip)"
        gives="Linked notes you can read and edit offline, with each card pointing to the paragraph that answers it."
        steps={[
          'Unzip the file. On most computers, right-click it and choose Extract or Open.',
          'In Obsidian, choose Open folder as vault and pick the unzipped folder.',
          'Start with the note called Home.',
        ]}
        action="Download vault"
        whyNot={noNotes}
        onSave={saveVault}
      />
      <ExportChoice
        key={`anki-${chosen?.id}`}
        title="Anki deck (.txt)"
        gives="Your cards as Anki flashcards, one deck per subject. Your review dates stay in Gabay."
        steps={[
          'In Anki on a computer, choose File, then Import, and pick the file.',
          'Check that the note type is Basic, then press Import.',
          'Exported again later? Import the new file too. Anki updates the cards it already has.',
        ]}
        action="Download deck"
        whyNot={noNotes || noCards}
        onSave={saveDeck}
      />
    </div>
  )
}

interface SubjectChoiceProps {
  subjects: Subject[]
  chosenId: string
  onChoose: (id: string) => void
}

function SubjectChoice({ subjects, chosenId, onChoose }: SubjectChoiceProps) {
  return (
    <label className="export-subject">
      What to export
      <select value={chosenId} onChange={(event) => onChoose(event.target.value)}>
        <option value="">Everything</option>
        {subjects.map((subject) => (
          <option key={subject.id} value={subject.id}>
            {subject.name}
          </option>
        ))}
      </select>
    </label>
  )
}
