import type { SourcePage } from '../types.js'
import { ExtractError } from './errors.js'
import { extractPdf } from './pdf.js'
import { extractPptx } from './pptx.js'

export { ExtractError } from './errors.js'
export { extractPaste, splitText } from './paste.js'

const MAX_FILE_BYTES = 50 * 1024 * 1024

/** Reads a file in the browser. Only its text is sent to the AI later, never the file. */
export async function extractFile(file: File): Promise<SourcePage[]> {
  const read = readerFor(file.name)
  if (file.size > MAX_FILE_BYTES) throw new ExtractError('This file is over 50 MB. Split it or paste the text.')

  const pages = await read(await file.arrayBuffer())
  // A PDF without text is kept, because its pictures can be read next.
  if (read !== extractPdf && pages.every((page) => page.text === '')) {
    throw new ExtractError('This file has no readable text. Save it as a PDF and add that, or paste the text.')
  }
  return pages
}

function readerFor(name: string): (data: ArrayBuffer) => Promise<SourcePage[]> {
  const extension = name.split('.').at(-1)?.toLowerCase()
  if (extension === 'pdf') return extractPdf
  if (extension === 'pptx') return extractPptx
  if (extension === 'ppt') throw new ExtractError('Old .ppt files are not supported. Save it as .pptx or PDF first.')
  throw new ExtractError('Use a PDF, a .pptx file or pasted text.')
}
