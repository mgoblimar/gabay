import { parseLinks, type LinkPart } from '../links.js'
import type { Note } from '../types.js'
import { splitSentences, type Range } from './sentences.js'

/** One thing to say, and where its words are on the page. */
export interface ReadingItem extends Range {
  /** 'title', 'summary' or a paragraph's id. */
  blockId: string
  say: string
  isCode: boolean
}

/** Everything "Read to me" says for a note, in order. */
export function readingScript(note: Note): ReadingItem[] {
  return [
    ...sentencesOf('title', note.title),
    ...sentencesOf('summary', note.summary),
    ...note.paragraphs.flatMap(({ id, text, isCode }) => (isCode ? [codeItem(id, text)] : sentencesOf(id, shownWords(text)))),
  ]
}

const sentencesOf = (blockId: string, words: string): ReadingItem[] =>
  splitSentences(words).map(({ start, end }) => ({ blockId, start, end, say: words.slice(start, end), isCode: false }))

/** Code read out symbol by symbol helps nobody, so the voice only names it. */
const codeItem = (blockId: string, code: string): ReadingItem => ({ blockId, start: 0, end: code.length, say: 'Code example.', isCode: true })

export type PlacedPart = LinkPart & {
  /** What the student sees: a link's label, not its [[brackets]]. */
  words: string
  start: number
}

/** A paragraph's parts, each with its place in the words the student sees. */
export function placeParts(text: string): PlacedPart[] {
  let start = 0
  return parseLinks(text).map((part) => {
    const words = part.kind === 'link' ? part.label : part.text
    const placed = { ...part, words, start }
    start += words.length
    return placed
  })
}

const shownWords = (text: string) =>
  placeParts(text)
    .map((part) => part.words)
    .join('')

export interface TextPiece {
  text: string
  mark?: 'sentence' | 'word'
}

/** Cuts one part of a paragraph wherever the spoken sentence or word begins or
    ends. `start` is the part's place in the paragraph. */
export function cutText(text: string, start: number, spoken: { sentence: Range; word?: Range }): TextPiece[] {
  const { sentence, word } = spoken
  const end = start + text.length
  const inside = [sentence.start, sentence.end, word?.start, word?.end].filter((at) => at !== undefined && at > start && at < end)
  const cuts = [...new Set([start, ...(inside as number[]), end])].sort((a, b) => a - b)
  return cuts.slice(0, -1).map((from, i) => {
    const piece = text.slice(from - start, cuts[i + 1]! - start)
    if (word && contains(word, from)) return { text: piece, mark: 'word' }
    return contains(sentence, from) ? { text: piece, mark: 'sentence' } : { text: piece }
  })
}

const contains = ({ start, end }: Range, at: number) => at >= start && at < end
