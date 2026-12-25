import { saveRewrite } from '../../data/db'
import { requestRewrite } from '../../lib/api'
import type { CourseMode, Language } from '../../lib/schemas'
import type { Note, Paragraph } from '../../lib/types'

/** Requests that are still running. Kept outside React, so closing and opening
    the panel joins the running request instead of sending another one. */
const running = new Map<string, Promise<void>>()

export function askForRewrite(note: Note, paragraph: Paragraph, mode: CourseMode, language: Language): Promise<void> {
  const key = `${paragraph.id} ${language} ${paragraph.text}` // edited text needs a new answer
  const request = running.get(key) ?? ask(note, paragraph, mode, language).finally(() => running.delete(key))
  running.set(key, request)
  return request
}

async function ask(note: Note, paragraph: Paragraph, mode: CourseMode, language: Language): Promise<void> {
  const { text } = await requestRewrite({ mode, language, title: note.title, text: paragraph.text })
  await saveRewrite({ paragraphId: paragraph.id, language, subjectId: note.subjectId, noteId: note.id, text }, paragraph.text)
}
