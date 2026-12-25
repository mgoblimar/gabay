import type { PDFPageProxy } from 'pdfjs-dist'
import type Tesseract from 'tesseract.js'
import type { SourcePage } from '../types.js'
import { ExtractError } from './errors.js'
import { loadPdfJs } from './pdf.js'

interface Line {
  text: string
  confidence: number
}

interface ReadOptions {
  signal: AbortSignal
  onPage: (page: SourcePage) => void
}

/** Out of 100. On real lecture files, printed lines score above this, and
    handwriting and drawings, which come out as nonsense, score below it. */
const MIN_CONFIDENCE = 75

/** Longest side in pixels. Smaller pictures lose the thin parts of letters. */
const PICTURE_SIZE = 2_000

/** Reads printed text from PDF pages that are pictures. Everything happens in
    the browser. Stopping keeps the pages that were already handed over. */
export async function readPictures(file: File, pages: number[], { signal, onPage }: ReadOptions): Promise<void> {
  const { getDocument } = await loadPdfJs()
  const task = getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  let reader: Awaited<ReturnType<typeof startReader>> | undefined
  try {
    const pdf = await task.promise
    if (signal.aborted) return
    reader = await startReader()
    for (const page of pages) {
      if (signal.aborted) return
      const canvas = await draw(await pdf.getPage(page))
      const { data } = await reader.recognize(canvas, {}, { text: false, blocks: true })
      canvas.width = 0 // frees the picture now, which matters on phones
      if (signal.aborted) return
      onPage({ page, text: clearLines((data.blocks ?? []).flatMap((block) => block.paragraphs.flatMap(({ lines }) => lines))) })
    }
  } finally {
    await Promise.all([reader?.terminate(), task.destroy()])
  }
}

/** Only the lines the reader is sure about, because a guess would become a wrong
    note. If most of the page is a guess, it is handwriting or a drawing. */
export function clearLines(lines: Line[]): string {
  const written = lines.map((line) => ({ ...line, text: line.text.trim() })).filter(({ text }) => /[\p{L}\p{N}]/u.test(text))
  const clear = written.filter(({ confidence }) => confidence >= MIN_CONFIDENCE)
  return lengthOf(clear) * 2 < lengthOf(written) ? '' : clear.map(({ text }) => text).join('\n')
}

const lengthOf = (lines: Line[]) => lines.reduce((total, { text }) => total + text.length, 0)

async function draw(page: PDFPageProxy): Promise<HTMLCanvasElement> {
  const { width, height } = page.getViewport({ scale: 1 })
  const viewport = page.getViewport({ scale: PICTURE_SIZE / Math.max(width, height) })
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(viewport.width)
  canvas.height = Math.ceil(viewport.height)
  await page.render({ canvas, viewport }).promise
  return canvas
}

/** About 7 MB, so it downloads only when a student asks for it, and from our own site. */
async function startReader() {
  try {
    const [{ createWorker }, worker, core, english] = await Promise.all([
      import('tesseract.js'),
      import('tesseract.js/dist/worker.min.js?url'),
      import('tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url'),
      import('@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?url'),
    ])
    const address = (asset: { default: string }) => new URL(asset.default, location.href).href
    return await new Promise<Tesseract.Worker>((resolve, reject) => {
      const options = {
        workerPath: address(worker),
        corePath: address(core),
        // It adds "/eng.traineddata.gz" to this. After a "?" that changes nothing,
        // and our build has already given the file its own name.
        langPath: `${address(english)}?`,
        workerBlobURL: false, // the site's security rules apply to it this way
        cacheMethod: 'none',
        errorHandler: reject, // without this, some failures never end
      }
      createWorker('eng', 1, options).then(resolve, reject)
    })
  } catch (cause) {
    console.error('Could not start the picture reader', cause)
    throw new ExtractError('The picture reader could not load. Check your connection and try again.', { cause })
  }
}
