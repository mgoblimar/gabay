import { sortNotes } from '../sortNotes.js'
import { safeLink } from '../titles.js'
import type { CardContent, Note, Paragraph, Source, Subject } from '../types.js'
import { namesById, type ExportData } from './exportData.js'
import { codeBlock, toMarkdown, toMarkdownLine, type LinkTo } from './markdown.js'

/** Makes an Obsidian vault: Home.md, and a folder per subject with a file per topic. */

const HOME = 'Home'
const STUDY_FIRST = 3

interface TopicFile {
  note: Note
  subject: Subject
  folder: string
  name: string
  /** What goes inside [[ ]] to open this file. */
  target: string
}

export function vaultFiles(data: ExportData): Map<string, string> {
  const topics = topicFiles(data)
  return new Map([
    [`${HOME}.md`, homePage(topics)],
    ...topics.map((topic): [string, string] => [`${topic.folder}/${topic.name}.md`, topicPage(topic, topics, data)]),
  ])
}

export async function zipVault(files: Map<string, string>): Promise<Blob> {
  const { default: JSZip } = await import('jszip') // loaded only when a student exports
  const zip = new JSZip()
  for (const [path, text] of files) zip.file(path, text)
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
}

/** Every topic with its place in the vault, subject by subject in study order. */
function topicFiles({ subjects, notes }: ExportData): TopicFile[] {
  const folders = namesById(subjects)
  const files = subjects.flatMap((subject) => {
    const own = sortNotes(notes.filter((note) => note.subjectId === subject.id))
    const names = namesById(own.map(({ id, title }) => ({ id, name: title })))
    return own.map((note) => ({ note, subject, folder: folders.get(subject.id)!, name: names.get(note.id)! }))
  })
  return files.map((file) => {
    const isSameName = (name: string) => name.toLowerCase() === file.name.toLowerCase()
    const isShared = isSameName(HOME) || files.filter(({ name }) => isSameName(name)).length > 1
    return { ...file, target: isShared ? `${file.folder}/${file.name}` : file.name }
  })
}

const wikilink = (target: string, label: string) => (target === label ? `[[${target}]]` : `[[${target}|${label}]]`)

const joinBlocks = (blocks: string[]) => `${blocks.filter(Boolean).join('\n\n')}\n`

function homePage(topics: TopicFile[]): string {
  const subjects = [...new Set(topics.map((topic) => topic.subject))]
  return joinBlocks([
    'Your notes from Gabay. Each subject lists its topics in the order to study them.',
    ...subjects.flatMap((subject) => [
      `## ${toMarkdownLine(subject.name)}`,
      topics
        .filter((topic) => topic.subject === subject)
        .map(({ note, target }, i) => `${i + 1}. ${wikilink(target, note.title)}${note.priority === STUDY_FIRST ? ' (study first)' : ''}`)
        .join('\n'),
    ]),
  ])
}

function topicPage(topic: TopicFile, topics: TopicFile[], { sources, cards }: ExportData): string {
  const { note, subject } = topic
  const linkTo: LinkTo = (title, label) => {
    const found = topics.find((other) => other.subject === subject && other.note.title === title)
    return found && wikilink(found.target, label)
  }
  return joinBlocks([
    properties(topic),
    toMarkdown(note.summary, linkTo),
    subject.mode === 'nursing' ? 'Study aid only. Not clinical advice.' : '',
    ...note.paragraphs.map((paragraph, index) => paragraphBlock(paragraph, blockId(index), linkTo)),
    ...keyTerms(note, linkTo),
    ...cardBlocks(topic, cards.filter((card) => card.noteId === note.id)),
    ...sourceList(note, sources),
  ])
}

/** Every tag starts with "gabay/", so Gabay's notes stay together in a bigger vault. */
function properties({ note, subject }: TopicFile): string {
  const subjectTag = subject.name.toLowerCase().replace(/[^\p{L}\p{M}\p{N}_]+/gu, '-').replace(/^-|-$/g, '')
  return [
    '---',
    'tags:',
    `  - ${subjectTag ? `gabay/${subjectTag}` : 'gabay'}`,
    `subject: ${JSON.stringify(subject.name)}`, // a JSON string is also valid in properties
    `priority: ${note.priority}`,
    '---',
  ].join('\n')
}

/** Obsidian allows only letters, numbers and dashes here. The number is enough inside one file. */
const blockId = (index: number) => `p${index + 1}`

/** After text the id ends the last line. After code it needs a line of its own. */
function paragraphBlock({ text, isCode }: Paragraph, id: string, linkTo: LinkTo): string {
  return isCode ? `${codeBlock(text)}\n\n^${id}` : `${toMarkdown(text, linkTo)} ^${id}`
}

function keyTerms({ keyTerms: terms }: Note, linkTo: LinkTo): string[] {
  if (terms.length === 0) return []
  return ['## Key terms', terms.map(({ term, meaning }) => `- **${toMarkdownLine(term)}**: ${toMarkdownLine(meaning, linkTo)}`).join('\n')]
}

function cardBlocks({ note, target }: TopicFile, cards: CardContent[]): string[] {
  if (cards.length === 0) return []
  return ['## Cards', ...cards.flatMap((card, index) => [`### Card ${index + 1}`, ...cardBlock(card, note, target)])]
}

/** Links in a card become plain words, as in the app, so they don't give the answer away. */
function cardBlock(card: CardContent, note: Note, target: string): string[] {
  const cited = note.paragraphs.findIndex((paragraph) => paragraph.id === card.paragraphId)
  const answer = [
    toMarkdown(card.answer),
    card.rationale ? toMarkdown(card.rationale) : '',
    cited >= 0 ? `[[${target}#^${blockId(cited)}|Show me where]]` : '',
  ]
  return [
    toMarkdown(card.question),
    card.code ? codeBlock(card.code) : '',
    (card.choices ?? []).map((choice) => `- ${toMarkdownLine(choice)}`).join('\n'),
    foldedCallout('Answer', answer.filter(Boolean).join('\n\n')),
  ]
}

/** The minus sign keeps it closed until the student opens it. */
const foldedCallout = (title: string, text: string) => `> [!success]- ${title}\n${text.replace(/^/gm, '> ')}`

function sourceList(note: Note, sources: Source[]): string[] {
  const items = sources.flatMap((source) => {
    const pages = note.paragraphs.filter((paragraph) => paragraph.sourceId === source.id).map(({ page }) => page)
    if (pages.length === 0) return []
    const inOrder = [...new Set(pages)].toSorted((a, b) => a - b).join(', ')
    const link = source.link && safeLink(source.link)
    // The browser's own form of the address has no spaces or < > left to end the link early.
    return [`- ${toMarkdownLine(source.name)}, p. ${inOrder}${link ? ` ([Open original](<${new URL(link).href}>))` : ''}`]
  })
  return items.length > 0 ? ['## Source', items.join('\n')] : []
}
