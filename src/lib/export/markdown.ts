import { parseLinks } from '../links.js'

/** Writes a note's text so Obsidian shows it exactly as Gabay does. */

/** Gives the Obsidian link for a title, or nothing if there is no such note. */
export type LinkTo = (title: string, label: string) => string | undefined

const WEB_ADDRESS = /(https?:\/\/[^\s<>]+)/

/** A backslash tells Markdown to show the next character as it is. */
function escapeInline(text: string): string {
  return text
    .replace(/[\\`*_<$|[~^]/g, '\\$&')
    .replace(/={2,}|%{2,}/g, (marks) => marks.replace(/./g, '\\$&')) // ==highlight== and %%hidden%%
    .replace(/#(?=\S)/g, '\\#') // #tag
    .replace(/&(?=#?\w+;)/g, '\\&') // &lt; would turn into <
}

/** Obsidian links web addresses by itself. A backslash inside one would break it. */
function escapeText(text: string): string {
  return text
    .split(WEB_ADDRESS)
    .map((piece) => (WEB_ADDRESS.test(piece) ? piece : escapeInline(piece)))
    .join('')
}

/** Marks that mean something only at the start of a line: headings, lists,
    quotes and rules. Spaces there are dropped, because four of them mean code. */
function escapeLineStarts(text: string): string {
  return text
    .replace(/^[ \t]+/gm, '')
    .replace(/^[#>+=-]/gm, '\\$&')
    .replace(/^(\d+)([.)])(?=\s|$)/gm, '$1\\$2')
}

/** Text with working [[links]] and `code`. Everything else stays as written. */
export function toMarkdown(text: string, linkTo: LinkTo = () => undefined): string {
  // A blank line would split one paragraph into two, and only one would get the block id.
  const parts = parseLinks(text.replace(/\r\n?/g, '\n').replace(/\n\s*\n/g, '\n').trim())
  const written = parts.map((part, index) => {
    if (part.kind === 'code') return `\`${part.text}\``
    if (part.kind === 'link') return linkTo(part.title, part.label) ?? escapeText(part.label)
    const escaped = escapeText(part.text)
    // ![[Title]] would paste the whole note here instead of linking to it.
    return parts[index + 1]?.kind === 'link' ? escaped.replace(/!$/, '\\!') : escaped
  })
  return escapeLineStarts(written.join(''))
}

/** For list items and headings, which end at the first line break. */
export const toMarkdownLine = (text: string, linkTo?: LinkTo) => toMarkdown(text.replace(/\s+/g, ' '), linkTo)

/** The fence is always longer than any row of backticks in the code, so the code can't close it. */
export function codeBlock(code: string): string {
  const longest = Math.max(0, ...(code.match(/`+/g) ?? []).map((run) => run.length))
  const fence = '`'.repeat(Math.max(3, longest + 1))
  return `${fence}\n${code.replace(/\r\n?/g, '\n')}\n${fence}`
}
