import type { SourcePage } from '../types.js'
import { ExtractError, UNREADABLE } from './errors.js'

export async function extractPdf(data: ArrayBuffer): Promise<SourcePage[]> {
  const { getDocument } = await loadPdfJs()
  const task = getDocument({ data: new Uint8Array(data) })
  try {
    const pdf = await task.promise
    const pages: SourcePage[] = []
    for (let page = 1; page <= pdf.numPages; page++) {
      const { items } = await (await pdf.getPage(page)).getTextContent()
      const text = items.map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : '') : '')).join('')
      pages.push({ page, text: text.trim() })
    }
    return pages
  } catch (cause) {
    throw new ExtractError(UNREADABLE, { cause })
  } finally {
    await task.destroy()
  }
}

/** pdf.js is large, so it downloads only when a PDF is chosen.
    The "legacy" build also works on older phones. */
async function loadPdfJs() {
  try {
    const [pdfjs, worker] = await Promise.all([
      import('pdfjs-dist/legacy/build/pdf.mjs'),
      import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
    ])
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default
    return pdfjs
  } catch (cause) {
    throw new ExtractError('The PDF reader could not load. Check your connection and try again.', { cause })
  }
}
