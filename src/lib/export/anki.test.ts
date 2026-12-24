// @vitest-environment node
import { sampleVaults } from '../../data/samples/index.js'
import { ankiFile } from './anki.js'
import { pickSubject, type ExportData } from './exportData.js'
import { card, note, subject } from './fixtures.js'

/** Splits the file the way Anki does: tabs between fields, "quoted" fields, "" for a quote. */
function parse(file: string): { headers: string[]; rows: string[][] } {
  const lines = file.split('\n')
  const headers = lines.filter((line) => line.startsWith('#'))
  const rows: string[][] = [[]]
  let field = ''
  let isQuoted = false
  const body = lines.slice(headers.length).join('\n')
  for (let i = 0; i < body.length; i++) {
    const char = body[i]!
    if (isQuoted && char === '"' && body[i + 1] === '"') field += body[i++]
    else if (char === '"' && (isQuoted || field === '')) isQuoted = !isQuoted
    else if (!isQuoted && (char === '\t' || char === '\n')) {
      rows.at(-1)!.push(field)
      field = ''
      if (char === '\n') rows.push([])
    } else field += char
  }
  return { headers, rows: rows.slice(0, -1) }
}

const topic = note('n1', 's1', 'Hash Tables')
const one = (more: Parameters<typeof card>[2]): ExportData => ({ subjects: [subject('s1', 'CS 101')], sources: [], notes: [topic], cards: [card('c1', topic, more)] })

test('the headers tell Anki what each column is', () => {
  expect(parse(ankiFile(one({}))).headers).toEqual([
    '#separator:Tab', '#html:true', '#notetype:Basic', '#columns:GUID\tDeck\tFront\tBack\tTags', '#guid column:1', '#deck column:2', '#tags column:5',
  ])
})

test('both samples give one full row per card, with its own id and deck', () => {
  const data: ExportData = {
    subjects: sampleVaults.map((vault) => vault.subject),
    sources: [],
    notes: sampleVaults.flatMap((vault) => vault.notes),
    cards: sampleVaults.flatMap((vault) => vault.cards),
  }
  const { rows } = parse(ankiFile(data))
  expect(rows).toHaveLength(data.cards.length)
  expect(rows.every((row) => row.length === 5 && row.every((value) => value !== ''))).toBe(true)
  expect(new Set(rows.map(([guid]) => guid))).toEqual(new Set(data.cards.map(({ id }) => id)))
  expect(new Set(rows.map(([, deck]) => deck))).toEqual(new Set(['Gabay::Data Structures (sample)', `Gabay::${data.subjects[1]!.name}`]))
  expect(rows.every((row) => !/\s/.test(row[4]!))).toBe(true)
})

test('tabs, quotes, line breaks and HTML survive the trip', () => {
  const { rows } = parse(ankiFile(one({ question: '#1 Say "hi"\tnow\r\nor `a < b` & <b>later</b>', code: 'if x:\n\tprint("<i>")', answer: 'See [[Trees|a tree]]' })))
  expect(rows).toEqual([[
    'c1',
    'Gabay::CS 101',
    '#1 Say "hi"\tnow<br>or <code>a &lt; b</code> &amp; &lt;b&gt;later&lt;/b&gt;<pre style="text-align: left">if x:<br>\tprint("&lt;i&gt;")</pre>',
    'See a tree<br><br>Topic: Hash Tables',
    'Gabay::CS-101::Hash-Tables',
  ]])
})

test('nursing choices are on the front, and the answer and reason only on the back', () => {
  const [row] = parse(ankiFile(one({ question: 'Who first?', choices: ['Ana', 'Ben'], answer: 'Ben', rationale: 'Airway first.' }))).rows
  expect(row![2]).toBe('Who first?<ol type="A" style="text-align: left"><li>Ana</li><li>Ben</li></ol>')
  expect(row![3]).toBe('Ben<br><br>Airway first.<br><br>Topic: Hash Tables')
})

test('two subjects with one name get two decks', () => {
  const other = note('n2', 's2', 'Trees')
  const data = { ...one({}), subjects: [subject('s1', 'A:B'), subject('s2', 'a:b')], notes: [topic, other], cards: [card('c1', topic), card('c2', other)] }
  expect(parse(ankiFile(data)).rows.map((row) => row[1])).toEqual(['Gabay::A - B', 'Gabay::a - b (2)'])
})

test('picking a subject leaves out the others and cards without a note', () => {
  const other = note('n2', 's2', 'Trees')
  const data = { subjects: [subject('s1', 'A'), subject('s2', 'B')], sources: [], notes: [topic, other], cards: [card('c1', topic), card('c2', other), { ...card('c3', topic), noteId: 'gone' }] }
  expect(pickSubject(data, 's1').cards.map(({ id }) => id)).toEqual(['c1'])
  expect(pickSubject(data).cards.map(({ id }) => id)).toEqual(['c1', 'c2'])
})

test('nursing cards say they are for study only', () => {
  const back = (mode: 'cs' | 'nursing') => parse(ankiFile({ ...one({}), subjects: [subject('s1', 'Care', { mode })] })).rows[0]![3]
  expect(back('nursing')).toContain('Study aid only. Not clinical advice.')
  expect(back('cs')).not.toContain('Study aid')
})
