import JSZip from 'jszip'

/** Builds small test files in code, so the repo holds no mystery binaries. */

interface PdfOptions {
  /** Adds an encryption entry that no empty password can open. */
  isLocked?: boolean
}

export function makePdf(name: string, pages: string[], { isLocked = false }: PdfOptions = {}): File {
  const FIRST_PAGE = 4
  const pageIds = pages.map((_, i) => FIRST_PAGE + i * 2)
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${pages.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    ...pages.flatMap((text, i) => {
      const lines = text.split('\n').map((line, row) => `BT /F1 12 Tf 72 ${700 - row * 20} Td (${line}) Tj ET`)
      const drawing = text ? lines.join('\n') : ''
      return [
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${pageIds[i]! + 1} 0 R >>`,
        `<< /Length ${drawing.length} >>\nstream\n${drawing}\nendstream`,
      ]
    }),
  ]

  let body = '%PDF-1.4\n'
  const offsets = objects.map((object, i) => {
    const offset = body.length
    body += `${i + 1} 0 obj\n${object}\nendobj\n`
    return offset
  })
  const junk = `<${'ab'.repeat(32)}>`
  const lock = isLocked
    ? ` /ID [<${'01'.repeat(16)}> <${'01'.repeat(16)}>] /Encrypt << /Filter /Standard /V 2 /R 3 /Length 128 /P -4 /O ${junk} /U ${junk} >>`
    : ''
  const table = offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')
  const size = objects.length + 1
  const end = `xref\n0 ${size}\n0000000000 65535 f \n${table}trailer\n<< /Size ${size} /Root 1 0 R${lock} >>\nstartxref\n${body.length}\n%%EOF`
  return new File([body + end], name, { type: 'application/pdf' })
}

/** Each slide is a list of paragraphs. A paragraph is a list of text runs,
    or raw XML for parts that are not plain text. */
export async function makePptx(name: string, slides: Record<number, string[][]>): Promise<File> {
  const zip = new JSZip()
  for (const [number, paragraphs] of Object.entries(slides)) {
    const body = paragraphs.map((runs) => `<a:p>${runs.map((run) => (run.startsWith('<a:') ? run : `<a:r><a:t>${run}</a:t></a:r>`)).join('')}</a:p>`).join('')
    zip.file(
      `ppt/slides/slide${number}.xml`,
      `<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:txBody>${body}</p:txBody></p:sld>`,
    )
  }
  return new File([await zip.generateAsync({ type: 'arraybuffer' })], name)
}
