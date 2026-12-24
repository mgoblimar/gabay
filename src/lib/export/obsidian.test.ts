// @vitest-environment node
import JSZip from 'jszip'
import { sampleVaults } from '../../data/samples/index.js'
import type { ExportData } from './exportData.js'
import { card, note, subject } from './fixtures.js'
import { vaultFiles, zipVault } from './obsidian.js'

const samples: ExportData = {
  subjects: sampleVaults.map((vault) => vault.subject),
  sources: sampleVaults.flatMap((vault) => vault.sources),
  notes: sampleVaults.flatMap((vault) => vault.notes),
  cards: sampleVaults.flatMap((vault) => vault.cards),
}
const vault = (more: Partial<ExportData>): ExportData => ({ subjects: [], sources: [], notes: [], cards: [], ...more })

/** Reads the vault back out of the zip, as a student would unpack it. */
async function unzip(data: ExportData): Promise<Map<string, string>> {
  const blob = await zipVault(vaultFiles(data))
  const { files } = await JSZip.loadAsync(await blob.arrayBuffer())
  const texts = Object.values(files).filter((file) => !file.dir).map(async (file): Promise<[string, string]> => [file.name, await file.async('string')])
  return new Map(await Promise.all(texts))
}

/** Every link outside code, split into its file and its block. */
function linksIn(text: string) {
  const withoutCode = text.replace(/^(`{3,})\n[^]*?\n\1$/gm, '').replace(/`[^`\n]+`/g, '')
  return [...withoutCode.matchAll(/(?<!\\)\[\[([^[\]|#]+)(?:#\^([^[\]|]+))?(?:\|[^[\]]+)?\]\]/g)].map(([, target, block]) => ({ target: target!, block }))
}

/** The files a link could mean. Obsidian looks for a path from the top first, then for the file name anywhere. */
function filesFor(target: string, files: Map<string, string>): string[] {
  const wanted = `${target}.md`.toLowerCase()
  const paths = [...files.keys()]
  const exact = paths.filter((path) => path.toLowerCase() === wanted)
  return exact.length > 0 ? exact : paths.filter((path) => path.toLowerCase().endsWith(`/${wanted}`))
}

function expectLinksToWork(files: Map<string, string>): number {
  let count = 0
  for (const [path, text] of files) {
    for (const { target, block } of linksIn(text)) {
      const found = filesFor(target, files)
      expect(found, `${target} in ${path}`).toHaveLength(1)
      if (block) expect(files.get(found[0]!), `${target}#^${block} in ${path}`).toMatch(new RegExp(`(^| )\\^${block}$`, 'm'))
      count++
    }
  }
  return count
}

test.each(sampleVaults)('every link and block in $subject.name opens something', async ({ subject: sample, sources, notes, cards }) => {
  const files = await unzip({ subjects: [sample], sources, notes, cards })
  expect(files.size).toBe(notes.length + 1)
  // At least one link per topic from Home, and one per card.
  expect(expectLinksToWork(files)).toBeGreaterThan(notes.length + cards.length)
})

test('both samples together also have only working links', async () => {
  expectLinksToWork(await unzip(samples))
})

test('Home lists each subject and its topics in study order', () => {
  const home = vaultFiles(samples).get('Home.md')!
  expect(home).toContain('## Data Structures (sample)\n\n1. [[Big-O Notation]] (study first)\n2. [[Stacks]] (study first)\n3. [[Arrays]]\n4. [[Linked Lists]]\n5. [[Queues]]')
})

test('a topic file has everything the note has', () => {
  const topic = note('n1', 's1', 'Stacks', ['A stack is `LIFO`. See [[Queues]].', { code: 'a = "```"' }])
  const files = vaultFiles({
    subjects: [subject('s1', 'CS 101: "Data"')],
    sources: [{ id: 's1-source', subjectId: 's1', name: 'week_1.pdf', link: 'https://example.com/a b', pages: [] }],
    notes: [{ ...topic, keyTerms: [{ term: 'LIFO', meaning: 'Last in, first out.' }] }, note('n2', 's1', 'Queues')],
    cards: [card('c1', topic, { question: 'What prints?', code: 'print(1)', choices: ['1', '2'], answer: '1\nOnly 1', rationale: 'See [[Queues]].' })],
  })
  expect(files.get('CS 101 - Data/Stacks.md')).toBe(`---
tags:
  - gabay/cs-101-data
subject: "CS 101: \\"Data\\""
priority: 2
---

A summary.

A stack is \`LIFO\`. See [[Queues]]. ^p1

\`\`\`\`
a = "\`\`\`"
\`\`\`\`

^p2

## Key terms

- **LIFO**: Last in, first out.

## Cards

### Card 1

What prints?

\`\`\`
print(1)
\`\`\`

- 1
- 2

> [!success]- Answer
> 1
> Only 1
> 
> See Queues.
> 
> [[Stacks#^p1|Show me where]]

## Source

- week\\_1.pdf, p. 1, 2 ([Open original](<https://example.com/a%20b>))
`)
})

test('the same title in two subjects uses a path, and other titles do not', async () => {
  const [a, b] = [note('a', 's1', 'Trees', ['See [[Graphs]].']), note('b', 's2', 'trees')]
  const files = await unzip(vault({
    subjects: [subject('s1', 'Math'), subject('s2', 'math')],
    notes: [a, b, note('c', 's1', 'Graphs', ['See [[Trees]].'])],
    cards: [card('c1', a), card('c2', b)],
  }))
  expect([...files.keys()].toSorted()).toEqual(['Home.md', 'Math/Graphs.md', 'Math/Trees.md', 'math (2)/trees.md'])
  expect(files.get('Math/Graphs.md')).toContain('See [[Math/Trees|Trees]].')
  expect(files.get('Math/Trees.md')).toContain('See [[Graphs]].')
  expect(files.get('math (2)/trees.md')).toContain('[[math (2)/trees#^p1|Show me where]]')
  expectLinksToWork(files)
})

test('a topic called Home is not mixed up with the first page', async () => {
  const files = await unzip(vault({ subjects: [subject('s1', 'Care')], notes: [note('a', 's1', 'Home')] }))
  expect(files.get('Home.md')).toContain('1. [[Care/Home|Home]]')
  expect(files.has('Care/Home.md')).toBe(true)
})

test('names that start with a dot are not hidden by Obsidian', async () => {
  const files = await unzip(vault({ subjects: [subject('s1', '.NET')], notes: [note('a', 's1', '.NET Basics'), note('b', 's1', 'C#', ['Use [[.NET Basics]].'])] }))
  expect(files.has('NET/NET Basics.md')).toBe(true)
  expect(files.get('NET/C.md')).toContain('Use [[NET Basics|.NET Basics]].')
  expectLinksToWork(files)
})

test('a card whose paragraph is gone has no broken link', () => {
  const topic = note('a', 's1', 'Trees')
  const files = vaultFiles(vault({ subjects: [subject('s1', 'Math')], notes: [topic], cards: [card('c', topic, { paragraphId: 'gone' })] }))
  expect(files.get('Math/Trees.md')).not.toContain('Show me where')
})

test('nursing topics say they are a study aid, and an unsafe link is left out', () => {
  const files = vaultFiles(vault({
    subjects: [subject('s1', 'Care', { mode: 'nursing' })],
    notes: [note('a', 's1', 'Falls')],
    sources: [{ id: 's1-source', subjectId: 's1', name: 'x', link: 'javascript:alert(1)', pages: [] }],
  }))
  expect(files.get('Care/Falls.md')).toContain('Study aid only. Not clinical advice.')
  expect(files.get('Care/Falls.md')).not.toContain('javascript')
})
