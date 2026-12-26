import { sampleVaults } from '../data/samples/index.js'
import { BackupProblem, compareCopies, isReminderDue, makeBackup, markOf, readBackup, type SubjectCopy } from './backup.js'
import { newCard, rate } from './schedule.js'

const NOON = new Date(2026, 11, 26, 12)
const TODAY = '2026-12-26'

/** Everything a subject can hold, with every optional part filled in. */
const full: SubjectCopy = {
  subject: { id: 's1', name: 'Networks', mode: 'cs', examFormat: 'essay', examDay: '2027-01-08' },
  sources: [{ id: 'src', subjectId: 's1', name: 'a.pdf', link: 'https://drive.google.com/x', pages: [{ page: 1, text: 'Tékst' }] }],
  notes: [{
    id: 'n1', subjectId: 's1', title: 'TCP', summary: ' kept as typed ', priority: 3, keyTerms: [{ term: 'ACK', meaning: '' }],
    paragraphs: [{ id: 'p1', text: '  indented()', isCode: true, sourceId: 'src', page: 1 }],
  }],
  pending: [{
    id: 't1', subjectId: 's1', topic: { title: 'UDP', summary: 's', priority: 1, chunks: [1] },
    chunks: [{ n: 1, sourceId: 'src', page: 1, text: 'x' }], status: 'failed', error: 'Too slow.',
  }],
  cards: [rate(newCard({
    id: 'c1', subjectId: 's1', noteId: 'n1', paragraphId: 'p1', kind: 'output', question: 'Q', code: ' x', choices: ['a', 'b'], answer: 'a', rationale: 'r',
  }, TODAY), 'good', NOON)],
  reviews: [{ id: 'r1', cardId: 'c1', noteId: 'n1', subjectId: 's1', rating: 'good', reason: 'careless', reviewedAt: NOON.getTime() }],
  rewrites: [{ paragraphId: 'p1', language: 'taglish', subjectId: 's1', noteId: 'n1', text: 't' }],
}
const sample = ({ subject, sources, notes, cards }: (typeof sampleVaults)[number], day = TODAY): SubjectCopy => ({
  subject, sources, notes, cards: cards.map((card) => newCard(card, day)), pending: [], reviews: [], rewrites: [],
})
const fileWith = (change: (file: ReturnType<typeof JSON.parse>) => void) => {
  const file = JSON.parse(makeBackup([full], NOON))
  change(file)
  return JSON.stringify(file)
}

test('a backup gives back exactly what went in', () => {
  const copies = [full, ...sampleVaults.map((vault) => sample(vault))]
  expect(readBackup(makeBackup(copies, NOON))).toEqual({ madeAt: NOON.getTime(), copies })
})

test.each([
  ['not JSON', 'hello', /isn't a Gabay backup/],
  ['another JSON file', '{"a":1}', /isn't a Gabay backup/],
  ['cut off halfway', makeBackup([full], NOON).slice(0, 300), /isn't a Gabay backup/],
  ['made by a newer Gabay', fileWith((f) => { f.version = 99; f.subjects = 'new shape' }), /newer version of Gabay/],
  ['a missing answer', fileWith((f) => { delete f.subjects[0].cards[0].answer }), /damaged/],
  ['a day that does not exist', fileWith((f) => { f.subjects[0].cards[0].dueDate = '2027-02-31' }), /damaged/],
  ['a gap no schedule can handle', fileWith((f) => { f.subjects[0].cards[0].gapDays = 1e12 }), /damaged/],
  ['a card of another subject', fileWith((f) => { f.subjects[0].cards[0].subjectId = 'other' }), /damaged/],
  ['the same subject twice', fileWith((f) => { f.subjects.push(f.subjects[0]) }), /damaged/],
])('a file that is wrong is refused with a reason: %s', (_, text, reason) => {
  expect(() => readBackup(text)).toThrow(BackupProblem)
  expect(() => readBackup(text)).toThrow(reason)
})

test('a backup from before "Other course" still opens, and one with it says it needs the newer Gabay', () => {
  expect(readBackup(fileWith((f) => { f.version = 1 })).copies).toEqual([full])
  const other = { ...full, subject: { ...full.subject, mode: 'other' as const } }
  const text = makeBackup([other], NOON)
  expect(readBackup(text).copies).toEqual([other])
  expect(JSON.parse(text)).toMatchObject({ version: 2 })
})

test('a link that is not a web address is dropped', () => {
  const file = fileWith((f) => { f.subjects[0].sources[0].link = 'javascript:alert(1)' })
  expect(readBackup(file).copies[0]!.sources[0]).not.toHaveProperty('link')
})

describe('comparing a backup with this device', () => {
  const reviewed = (copy: SubjectCopy, at: Date): SubjectCopy => ({ ...copy, reviews: [{ ...full.reviews[0]!, id: `r-${at.getTime()}`, reviewedAt: at.getTime() }] })

  test('says what is new, the same or different, in the order of the file', () => {
    const renamed = { ...full, subject: { ...full.subject, id: 's2', name: 'Other' } }
    const saved = [full, { ...full, subject: { ...full.subject, id: 's3' } }, renamed]
    const here = [{ ...renamed, notes: [] }, full]
    expect(compareCopies(saved, here).map(({ state }) => state)).toEqual(['same', 'new', 'different'])
  })

  test('order and untouched new cards make no difference', () => {
    const vault = sampleVaults[0]!
    const here = sample(vault, '2027-01-01')
    expect(compareCopies([sample(vault)], [{ ...here, cards: here.cards.toReversed() }])[0]!.state).toBe('same')
  })

  test('the order of choices makes no difference, because each device shuffles the samples', () => {
    const shuffled = { ...full, cards: full.cards.map((card) => ({ ...card, choices: card.choices?.toReversed() })) }
    expect(compareCopies([full], [shuffled])[0]!.state).toBe('same')
    expect(markOf([full])).toBe(markOf([shuffled]))
  })

  test('the copy that was reviewed last is suggested, and a tie keeps this device', () => {
    const older = reviewed(full, NOON)
    const newer = reviewed(full, new Date(2026, 11, 27))
    const suggested = (saved: SubjectCopy, here: SubjectCopy) => compareCopies([saved], [here])[0]!.suggested
    expect(suggested(newer, older)).toBe('backup')
    expect(suggested(older, newer)).toBe('here')
    expect(suggested({ ...older, notes: [] }, older)).toBe('here')
  })
})

test('the reminder waits 7 days, and only comes when something changed since', () => {
  const mark = markOf([full])
  const made = { at: NOON.getTime(), mark }
  const later = (days: number) => new Date(2026, 11, 26 + days, 8)
  const changed = markOf([{ ...full, notes: [] }])
  expect(isReminderDue(made, changed, later(6))).toBe(false)
  expect(isReminderDue(made, changed, later(7))).toBe(true)
  expect(isReminderDue(made, mark, later(30))).toBe(false)
  expect(isReminderDue({ at: NOON.getTime() }, mark, later(7))).toBe(true)
  expect(isReminderDue(undefined, mark, later(30))).toBe(false)
})
