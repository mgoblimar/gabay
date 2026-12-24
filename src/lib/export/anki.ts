import { parseLinks } from '../links.js'
import { sortNotes } from '../sortNotes.js'
import type { CardContent, Note, Subject } from '../types.js'
import { namesById, type ExportData } from './exportData.js'

/** Makes a text file Anki can import. See docs.ankiweb.net/importing/text-files.html */

/** The GUID is Anki's own id for a note. Giving it our card id means a second
    import updates the card and keeps its schedule, even if the question changed. */
const HEADERS = [
  '#separator:Tab',
  '#html:true',
  '#notetype:Basic',
  '#columns:GUID\tDeck\tFront\tBack\tTags',
  '#guid column:1',
  '#deck column:2',
  '#tags column:5',
]

export function ankiFile({ subjects, notes, cards }: ExportData): string {
  const names = namesById(subjects)
  const rows = subjects.flatMap((subject) => {
    const name = names.get(subject.id)!
    return sortNotes(notes.filter((note) => note.subjectId === subject.id)).flatMap((note) =>
      cards
        .filter((card) => card.noteId === note.id)
        .map((card) => [card.id, `Gabay::${name}`, front(card), back(card, note, subject), tag(name, note)]),
    )
  })
  return [...HEADERS, ...rows.map((row) => row.map(field).join('\t'))].join('\n') + '\n'
}

function front({ question, code, choices }: CardContent): string {
  const list = choices?.map((choice) => `<li>${richText(choice)}</li>`).join('')
  return [
    richText(question),
    code ? `<pre style="text-align: left">${plainText(code)}</pre>` : '', // Anki centers cards, which would ruin the indents
    list ? `<ol type="A" style="text-align: left">${list}</ol>` : '',
  ].join('')
}

function back({ answer, rationale }: CardContent, note: Note, { mode }: Subject): string {
  return [answer, rationale, `Topic: ${note.title}`, mode === 'nursing' ? 'Study aid only. Not clinical advice.' : undefined]
    .filter((text) => text !== undefined)
    .map(richText)
    .join('<br><br>')
}

/** Anki splits tags at spaces, and :: puts one tag under another. */
const tag = (subject: string, note: Note) => ['Gabay', subject, note.title].map((part) => part.replace(/\s+/g, '-')).join('::')

/** `code` is shown as code, and [[links]] become plain words. */
function richText(text: string): string {
  return parseLinks(text)
    .map((part) => {
      if (part.kind === 'code') return `<code>${plainText(part.text)}</code>`
      return plainText(part.kind === 'link' ? part.label : part.text)
    })
    .join('')
}

/** Text from a file must never run as HTML inside Anki. */
function plainText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\r\n?|\n/g, '<br>')
}

/** A tab or a quote inside a field would confuse Anki unless the field is quoted. */
const field = (text: string) => (/[\t"]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text)
