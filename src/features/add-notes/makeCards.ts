import { db, saveCards } from '../../data/db'
import { requestCards } from '../../lib/api'
import { mixChoices } from '../../lib/mixChoices'
import { usesOnlyNumbersFrom } from '../../lib/numbers'
import { localDay, newCard } from '../../lib/schedule'
import { MAX_PARAGRAPHS, type CardKind, type CardsDraft, type CourseMode } from '../../lib/schemas'
import type { CardContent, Note } from '../../lib/types'
import { getCardMaking, setCardMaking } from './cardMaking'
import { printsNothing } from './printsNothing'

const NO_CARDS = 'Gabay could not make cards for this note. Please try again.'
const NOT_SAVED = 'Your browser could not save these cards. Free up space, then try again.'

/** Asks the AI for cards about a finished note and saves them. It never throws:
    the note is worth keeping without cards, and its page offers to try again. */
export async function makeCards(note: Note): Promise<void> {
  if (getCardMaking(note.id).isMaking) return
  setCardMaking(note.id, { isMaking: true })
  try {
    const subject = await db.subjects.get(note.subjectId)
    if (subject) {
      const draft = await requestCards({
        mode: subject.mode,
        examFormat: subject.examFormat,
        title: note.title,
        chunks: note.paragraphs.slice(0, MAX_PARAGRAPHS).map(({ text, isCode }, index) => ({ n: index + 1, text, isCode })),
      })
      const contents = toContents(draft, note, subject.mode)
      if (contents.length === 0) throw new Error(NO_CARDS)
      const today = localDay(new Date())
      await saveCards(note.id, contents.map((content) => newCard(content, today))).catch((cause: unknown) => {
        throw new Error(NOT_SAVED, { cause })
      })
    }
    setCardMaking(note.id, { isMaking: false })
  } catch (cause) {
    console.error(`Could not make cards for "${note.title}"`, cause)
    setCardMaking(note.id, { isMaking: false, error: cause instanceof Error ? cause.message : NO_CARDS })
  }
}

const NEEDS_CODE: CardKind[] = ['output', 'bug']

/** Checks the AI's work: each card needs its own question, a real paragraph, the
    code it asks about, code that prints if it asks what is printed, and choices
    that differ. In another course, its numbers must be in the note: there, a new
    number is a made-up fact or sum. A card that fails is dropped. */
function toContents({ cards }: CardsDraft, note: Note, mode: CourseMode): CardContent[] {
  const asked = new Set<string>()
  const noteText = [note.title, ...note.paragraphs.map(({ text }) => text)].join('\n')
  return cards.flatMap(({ paragraph, wrongChoices, ...card }, index) => {
    const cited = note.paragraphs[paragraph - 1]
    const question = simplified(`${card.question}\n${card.code ?? ''}`)
    const lacksCode = NEEDS_CODE.includes(card.kind) && !card.code
    const hasNoOutput = card.kind === 'output' && printsNothing(card.question, card.code ?? '')
    const choices = wrongChoices && [card.answer, ...wrongChoices]
    const hasSameChoices = choices && new Set(choices.map(simplified)).size < choices.length
    const hasNewNumber = mode === 'other' && !usesOnlyNumbersFrom(noteText, `${card.question}\n${card.answer}`)
    if (!cited || lacksCode || hasNoOutput || hasNewNumber || hasSameChoices || asked.has(question)) return []
    asked.add(question)
    return {
      ...card,
      id: `${note.id}-card-${index + 1}`,
      subjectId: note.subjectId,
      noteId: note.id,
      paragraphId: cited.id,
      ...(wrongChoices && { choices: mixChoices(card.answer, wrongChoices) }),
    }
  })
}

const simplified = (text: string) => text.trim().toLowerCase()
