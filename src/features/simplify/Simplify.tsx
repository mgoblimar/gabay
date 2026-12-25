import { useState } from 'react'
import { useRewritesOf, useSubjects } from '../../data/db'
import { useBigDestination } from '../../lib/ai/settings'
import { useAiStarting } from '../../lib/aiStatus'
import type { Language } from '../../lib/schemas'
import type { Note, Paragraph } from '../../lib/types'
import { CardText } from '../review/CardText'
import { NeedsBiggerAi } from '../settings/NeedsBiggerAi'
import { askForRewrite } from './askForRewrite'
import './simplify.css'

/** `code` tells a screen reader how to pronounce the text. */
const LANGUAGES: { language: Language; name: string; code: string }[] = [
  { language: 'english', name: 'Simple English', code: 'en' },
  { language: 'taglish', name: 'Taglish', code: 'fil' },
  { language: 'bisaya', name: 'Bisaya', code: 'ceb' },
]

interface SimplifyProps {
  note: Note
  paragraph: Paragraph
  onClose: () => void
}

/** "Explain simpler": one paragraph again in easier words. The paragraph itself
    stays above it, so the student can always compare. */
export function Simplify({ note, paragraph, onClose }: SimplifyProps) {
  const mode = useSubjects()?.find(({ id }) => id === note.subjectId)?.mode
  const saved = useRewritesOf(note.id)
  const isAiStarting = useAiStarting()
  const destination = useBigDestination()
  const [chosen, setChosen] = useState<Language>()
  const [waitingFor, setWaitingFor] = useState<Language[]>([])
  const [errors, setErrors] = useState<Partial<Record<Language, string>>>({})
  const find = (language?: Language) => saved?.find((item) => item.paragraphId === paragraph.id && item.language === language)

  async function choose(language: Language): Promise<void> {
    setChosen(language)
    if (!mode || find(language) || waitingFor.includes(language)) return
    setErrors((all) => ({ ...all, [language]: undefined }))
    setWaitingFor((all) => [...all, language])
    try {
      await askForRewrite(note, paragraph, mode, language)
    } catch (cause) {
      console.error('Could not explain the paragraph', cause)
      const message = cause instanceof Error ? cause.message : 'This could not be explained. Please try again.'
      setErrors((all) => ({ ...all, [language]: message }))
    } finally {
      setWaitingFor((all) => all.filter((item) => item !== language))
    }
  }

  if (!saved || !mode) return null // still loading
  const text = find(chosen)?.text
  const isWaiting = chosen !== undefined && waitingFor.includes(chosen)
  const error = chosen && errors[chosen]

  return (
    <section className="simplify" aria-label="Explain simpler">
      <div className="simplify-languages" role="group" aria-label="Explain it in">
        {LANGUAGES.map(({ language, name }) => (
          <button key={language} type="button" aria-pressed={chosen === language} onClick={() => void choose(language)}>
            {name}
          </button>
        ))}
      </div>
      {!destination && <NeedsBiggerAi what="Explaining in another language" />}
      {!chosen && destination && <p className="simplify-notice">Choose a language. This paragraph is then sent to {destination}.</p>}
      <div role="status">
        {isWaiting && <p>{isAiStarting ? 'Starting the AI. This can take a few minutes.' : 'Rewriting this paragraph…'}</p>}
        {text && (
          <p className="simplify-text" lang={LANGUAGES.find(({ language }) => language === chosen)?.code}>
            <CardText text={text} />
          </p>
        )}
        {text && <p className="simplify-notice">Written by AI. If it differs from the note, trust the note.</p>}
      </div>
      {error && !isWaiting && (
        <div role="alert" className="form-problem">
          <p>{error}</p>
          <button type="button" className="button button-quiet" onClick={() => void choose(chosen)}>
            Try again
          </button>
        </div>
      )}
      <button type="button" className="quiet-button" onClick={onClose}>
        Close
      </button>
    </section>
  )
}
