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

/** Turns links to notes that don't exist into plain words, and fixes the
    capitals of links that do. The AI sometimes invents a title. */
export function removeDeadLinks(text: string, titles: string[]): string {
  const realTitles = new Map(titles.map((title) => [title.toLowerCase(), title]))
  return parseLinks(text)
    .map((part) => {
      if (part.kind === 'text') return part.text
      if (part.kind === 'code') return `\`${part.text}\``
      const title = realTitles.get(part.title.toLowerCase())
      if (!title) return part.label
      return title === part.label ? `[[${title}]]` : `[[${title}|${part.label}]]`
    })
    .join('')
}

/** Titles this note links to. Code is skipped: [[ ]] means something else there. */
export function linkedTitles(note: Note): string[] {
  const titles = note.paragraphs
    .filter((paragraph) => !paragraph.isCode)
    .flatMap((paragraph) => parseLinks(paragraph.text))
    .flatMap((part) => (part.kind === 'link' ? [part.title] : []))
  return [...new Set(titles)]
}
