import type { Note } from './types.js'

export type LinkPart =
  | { kind: 'text'; text: string }
  | { kind: 'code'; text: string }
  | { kind: 'link'; title: string; label: string }

/** Matches `code`, or [[Title]] and [[Title|label]] the way Obsidian writes links. */
const CODE_OR_LINK = /`([^`\n]+)`|\[\[([^[\]|]+)(?:\|([^[\]]+))?\]\]/g

/** [[ -f x ]] is a Bash test and [[0]] is a list. Neither is a title. */
const CODE_BRACKETS = /^\[\[\s|\s\]\]$|^\[\[[-\d\s,]+\]\]$/

export function parseLinks(text: string): LinkPart[] {
  const parts: LinkPart[] = []
  let end = 0
  for (const match of text.matchAll(CODE_OR_LINK)) {
    const [whole, code, title, label] = match
    if (!code && CODE_BRACKETS.test(whole)) continue // stays in the text around it
    if (match.index > end) parts.push({ kind: 'text', text: text.slice(end, match.index) })
    if (code) parts.push({ kind: 'code', text: code })
    else parts.push({ kind: 'link', title: title!.trim(), label: (label ?? title!).trim() })
    end = match.index + whole.length
  }
  if (end < text.length) parts.push({ kind: 'text', text: text.slice(end) })
  return parts
}

/** Cleans a note's links. The AI sometimes invents a title or repeats a link, so
    links to notes that don't exist and later links to the same note become plain
    words. Capitals are fixed, and code is left alone. */
export function cleanLinks<T extends { text: string; isCode: boolean }>(paragraphs: T[], titles: string[]): T[] {
  let unused = titles
  return paragraphs.map((paragraph) => {
    if (paragraph.isCode) return paragraph
    const { text, linked } = keepLinks(paragraph.text, unused)
    unused = unused.filter((title) => !linked.includes(title))
    return { ...paragraph, text }
  })
}

/** Keeps the first link to each allowed title. Every other link becomes its label. */
function keepLinks(text: string, titles: string[]): { text: string; linked: string[] } {
  const unused = new Map(titles.map((title) => [title.toLowerCase(), title]))
  const linked: string[] = []
  const words = parseLinks(text).map((part) => {
    if (part.kind === 'text') return part.text
    if (part.kind === 'code') return `\`${part.text}\``
    const title = unused.get(part.title.toLowerCase())
    if (!title) return part.label
    unused.delete(part.title.toLowerCase())
    linked.push(title)
    return title === part.label ? `[[${title}]]` : `[[${title}|${part.label}]]`
  })
  return { text: words.join(''), linked }
}

/** Titles this note links to. Code is skipped: [[ ]] means something else there. */
export function linkedTitles(note: Note): string[] {
  const titles = note.paragraphs
    .filter((paragraph) => !paragraph.isCode)
    .flatMap((paragraph) => parseLinks(paragraph.text))
    .flatMap((part) => (part.kind === 'link' ? [part.title] : []))
  return [...new Set(titles)]
}
