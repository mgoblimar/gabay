/** Turns the pieces of one PDF page into text. A PDF doesn't store the spaces in
    front of a line of code, only where the line starts, so we work them out.
    Python code without them doesn't run. */

/** What pdf.js tells us about one piece of text. */
export interface Piece {
  str: string
  fontName: string
  /** [size, slant, slant, size, x, y] for text that is not turned. */
  transform: number[]
  width: number
  hasEOL: boolean
}

type Styles = Record<string, { fontFamily: string }>

interface Line {
  text: string
  /** Only for a line that is all code: where it starts, and how wide a letter is. */
  code?: { x: number; y: number; letter: number }
}

export function textOfPage(pieces: Piece[], styles: Styles): string {
  const letters = codeFonts(pieces, styles)
  const lines = splitLines(pieces).map((line) => toLine(line, letters))
  return trimEnds(inBlocks(lines).flatMap(indent).join('\n'))
}

/** Removes empty lines around a page, but not the spaces in front of its first line. */
export const trimEnds = (text: string): string => text.replace(/^(?:[^\S\n]*\n)+/, '').trimEnd()

function splitLines(pieces: Piece[]): Piece[][] {
  const lines: Piece[][] = [[]]
  for (const piece of pieces) {
    lines.at(-1)!.push(piece)
    if (piece.hasEOL) lines.push([])
  }
  return lines
}

function toLine(pieces: Piece[], letters: Map<string, number>): Line {
  const text = pieces.map(({ str }) => str).join('')
  const filled = pieces.filter(({ str }) => str.trim() !== '')
  const [first] = filled
  const isCode = first && filled.every(({ fontName, transform }) => letters.has(fontName) && transform[1] === 0)
  if (!isCode) return { text }
  const letter = letters.get(first.fontName)! * sizeOf(first)
  const typedSpaces = first.str.length - first.str.trimStart().length
  return { text: text.trim(), code: { x: first.transform[4]! + typedSpaces * letter, y: first.transform[5]!, letter } }
}

/** Code lines that belong together. Jumping back up the page starts another block. */
function inBlocks(lines: Line[]): Line[][] {
  return lines.reduce<Line[][]>((blocks, line) => {
    const before = blocks.at(-1)?.at(-1)
    const isSameBlock = before?.code && line.code && line.code.y <= before.code.y
    return isSameBlock ? [...blocks.slice(0, -1), [...blocks.at(-1)!, line]] : [...blocks, [line]]
  }, [])
}

function indent(block: Line[]): string[] {
  const left = Math.min(...block.map(({ code }) => code?.x ?? 0))
  return block.map(({ text, code }) => (code ? ' '.repeat(Math.round((code.x - left) / code.letter)) + text : text))
}

const sizeOf = ({ transform }: Piece) => Math.hypot(transform[0]!, transform[1]!)

const MIN_SAMPLES = 3
/** Widths are rounded in some files. */
const SAME_WIDTH = 0.02

/** Fonts whose letters are all equally wide, with that width at size 1. Some
    programs don't mark such a font, so then a few pieces are measured. */
function codeFonts(pieces: Piece[], styles: Styles): Map<string, number> {
  const samples = new Map<string, Map<string, number>>()
  for (const piece of pieces) {
    // Numbers are equally wide in most fonts, so they prove nothing.
    if (piece.str.length < 2 || !/\p{L}/u.test(piece.str) || !sizeOf(piece)) continue
    const known = samples.get(piece.fontName) ?? new Map<string, number>()
    samples.set(piece.fontName, known.set(piece.str, piece.width / piece.str.length / sizeOf(piece)))
  }
  const found = new Map<string, number>()
  for (const [font, byText] of samples) {
    const widths = [...byText.values()]
    const [low, high] = [Math.min(...widths), Math.max(...widths)]
    const isMeasured = byText.size >= MIN_SAMPLES && high - low <= high * SAME_WIDTH
    if (high > 0 && (isMeasured || styles[font]?.fontFamily === 'monospace')) found.set(font, high)
  }
  return found
}
