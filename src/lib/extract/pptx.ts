import type { SourcePage } from '../types.js'
import { ExtractError, UNREADABLE } from './errors.js'

const SLIDE_PATH = /^ppt\/slides\/slide(\d+)\.xml$/
const DRAWING = 'http://schemas.openxmlformats.org/drawingml/2006/main'

/** A .pptx is a zip with one XML file per slide. */
export async function extractPptx(data: ArrayBuffer): Promise<SourcePage[]> {
  const { default: JSZip } = await import('jszip')
  try {
    const zip = await JSZip.loadAsync(data)
    const slides = Object.values(zip.files)
      .map((file) => ({ file, page: Number(SLIDE_PATH.exec(file.name)?.[1]) }))
      .filter(({ page }) => page > 0)
      .toSorted((a, b) => a.page - b.page)
    return await Promise.all(slides.map(async ({ file, page }) => ({ page, text: slideText(await file.async('string')) })))
  } catch (cause) {
    throw new ExtractError(UNREADABLE, { cause })
  }
}

/** PowerPoint fills these in by itself, on every slide. They are not notes. */
const AUTOMATIC = 'fld[type="slidenum"], fld[type^="datetime"]'

/** One line per paragraph. PowerPoint may split a word into several text runs. */
function slideText(xml: string): string {
  const slide = new DOMParser().parseFromString(xml, 'application/xml')
  return [...slide.getElementsByTagNameNS(DRAWING, 'p')]
    .map(paragraphText)
    .filter((line) => line.trim() !== '')
    .join('\n')
}

/** Text runs (`t`) and the line breaks (`br`) between them, in order. */
function paragraphText(paragraph: Element): string {
  return [...paragraph.getElementsByTagNameNS(DRAWING, '*')]
    .filter((part) => !part.closest(AUTOMATIC))
    .map((part) => (part.localName === 'br' ? '\n' : part.localName === 't' ? part.textContent : ''))
    .join('')
}
