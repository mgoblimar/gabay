// @vitest-environment jsdom
import { vi } from 'vitest'
import { makePdf, makePptx } from './fixtures/makeFiles.js'
import { extractFile, extractPaste } from './index.js'

// The browser gets a web address for this file; tests need a path on disk.
vi.mock('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url', async () => {
  const { pathToFileURL } = await import('node:url')
  return { default: pathToFileURL('node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs').href }
})

const UNREADABLE = 'This file could not be opened. It may be damaged or password-protected.'
const NO_TEXT = 'This file has no readable text. Save it as a PDF and add that, or paste the text.'

test('reads PDF pages in order and keeps lines apart', async () => {
  const pages = await extractFile(makePdf('Lecture.PDF', ['Stacks\nLast in, first out', 'Queues']))
  expect(pages).toEqual([
    { page: 1, text: 'Stacks\nLast in, first out' },
    { page: 2, text: 'Queues' },
  ])
})

const CODE = 'def find(items):\n    for item in items:\n        if item:\n            return item\n    return None'

test('keeps the indentation of code in a PDF', async () => {
  const [page] = await extractFile(makePdf('code.pdf', [CODE], { font: 'Courier' }))
  expect(page!.text).toBe(CODE)
})

test('code that carries on from the page before keeps its first spaces', async () => {
  const [page] = await extractFile(makePdf('code.pdf', ['        return item\n    return None\nfind([1])'], { font: 'Courier' }))
  expect(page!.text).toBe('        return item\n    return None\nfind([1])')
})

test('ordinary text gets no extra spaces when it is set in from the side', async () => {
  const [page] = await extractFile(makePdf('text.pdf', ['Stacks\n    Last in, first out\n        Push and pop']))
  expect(page!.text).toBe('Stacks\nLast in, first out\nPush and pop')
})

test('reads slides in number order, not text order', async () => {
  const pages = await extractFile(await makePptx('deck.pptx', { 10: [['Ten']], 2: [['Two']], 1: [['One']] }))
  expect(pages).toEqual([
    { page: 1, text: 'One' },
    { page: 2, text: 'Two' },
    { page: 10, text: 'Ten' },
  ])
})

test('keeps line breaks between PPTX paragraphs and joins split words', async () => {
  const pages = await extractFile(await makePptx('deck.pptx', { 1: [['Sta', 'cks'], ['A &amp; B']] }))
  expect(pages[0]!.text).toBe('Stacks\nA & B')
})

const slideNumber = '<a:fld id="{1}" type="slidenum"><a:t>7</a:t></a:fld>'
const slideDate = '<a:fld id="{2}" type="datetime1"><a:t>1/2/2026</a:t></a:fld>'

test('a line break inside a PPTX paragraph keeps the words apart', async () => {
  const pages = await extractFile(await makePptx('deck.pptx', { 1: [['Airway', '<a:br/>', 'Breathing']] }))
  expect(pages[0]!.text).toBe('Airway\nBreathing')
})

test('automatic slide numbers and dates are not notes', async () => {
  const pages = await extractFile(await makePptx('deck.pptx', { 1: [['Stacks'], [slideNumber], [slideDate]] }))
  expect(pages[0]!.text).toBe('Stacks')
})

test.each([
  ['slides with only pictures', () => makePptx('pictures.pptx', { 1: [] }), NO_TEXT],
  ['picture slides with only slide numbers', () => makePptx('numbered.pptx', { 1: [[slideNumber]] }), NO_TEXT],
  ['an old .ppt', () => new File(['x'], 'old.ppt'), 'Old .ppt files are not supported. Save it as .pptx or PDF first.'],
  ['another file type', () => new File(['x'], 'notes.docx'), 'Use a PDF, a .pptx file or pasted text.'],
  ['a broken .pptx', () => new File(['not a zip'], 'broken.pptx'), UNREADABLE],
  ['a broken PDF', () => new File(['not a pdf'], 'broken.pdf'), UNREADABLE],
  ['a locked PDF', () => makePdf('locked.pdf', ['Secret'], { isLocked: true }), UNREADABLE],
])('%s explains the problem', async (_, make, message) => {
  await expect(extractFile(await make())).rejects.toThrow(message)
})

test('a scanned PDF is accepted, because its pictures can be read next', async () => {
  expect(await extractFile(makePdf('scan.pdf', ['', '']))).toEqual([{ page: 1, text: '' }, { page: 2, text: '' }])
})

test('refuses files over 50 MB before reading them', async () => {
  const file = new File(['x'], 'huge.pdf')
  Object.defineProperty(file, 'size', { value: 50 * 1024 * 1024 + 1 })
  const read = vi.spyOn(file, 'arrayBuffer')
  await expect(extractFile(file)).rejects.toThrow('This file is over 50 MB. Split it or paste the text.')
  expect(read).not.toHaveBeenCalled()
})

test('splits a long paste at blank lines', () => {
  const [a, b, c] = ['a', 'b', 'c'].map((letter) => letter.repeat(1400)) as [string, string, string]
  expect(extractPaste(`${a}\n\n${b}\n \n${c}`)).toEqual([
    { page: 1, text: `${a}\n\n${b}` },
    { page: 2, text: c },
  ])
})

test('splits one huge paragraph between words and loses none', () => {
  const words = Array.from({ length: 2000 }, (_, i) => `word${i}`)
  const pages = extractPaste(words.join(' '))
  expect(pages.length).toBeGreaterThan(3)
  expect(pages.every((page) => page.text.length <= 3000)).toBe(true)
  expect(pages.flatMap((page) => page.text.split(' '))).toEqual(words)
})

test('an empty paste has no pages', () => {
  expect(extractPaste(' \n\n ')).toEqual([])
})
