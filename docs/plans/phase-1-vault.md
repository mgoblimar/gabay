# Phase 1: Vault Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **Changed during the build (2026-12-22):** the AI is Gemma 4 on Modal instead of
> Muse Spark on Meta. Where this plan names Meta or `MODEL_API_KEY`, read
> `docs/decisions.md` and `.env.example` instead.

**Goal:** A public site where a student opens a sample vault or turns their own PDF, PPTX or pasted text into linked topic notes that survive a refresh.

**Architecture:** The browser extracts text, stores everything in IndexedDB and shows the vault. Two small server functions call Muse Spark: one lists the topics, one writes a single note. Plain functions in `src/lib` check everything the AI returns before it is saved.

**Tech Stack:** React 19, TypeScript, Vite 8, React Router, Dexie, pdf.js, JSZip, Zod 4, Vitest, Playwright, Vercel, Muse Spark 1.3.

**Spec:** [docs/design.md](../design.md)

## Global Constraints

- Phase 1 covers notes only. Cards, review, map, export, Drive and reading tools come later; do not add empty buttons for them.
- Course modes are exactly `'cs'` and `'nursing'`.
- The AI key is read only in `server/`, from `MODEL_API_KEY`. Nothing in `src/` may import from `server/`.
- API base URL `https://api.meta.ai/v1`, model `muse-spark-1.3`. Never use a `-contributor` model: Meta trains on what it receives.
- API responses are `{ success: true, data }` or `{ success: false, error }`, where `error` is a sentence a student can act on.
- AI and uploaded text is rendered as text. No `dangerouslySetInnerHTML`.
- Sample vaults and test files contain only text written for this project. No course materials in the repo.
- State is never changed in place; functions return new objects.
- Relative imports in `api/`, `server/` and the `src/lib` files they use end in `.js`.
- Commits: `<type>: <description>`.
- Each task adds an entry to `docs/decisions.md` when it settles something a judge might ask about: the choice, the reason, the alternative.

## Review Focus

1. **The tab is closed halfway through building a vault.** Finished notes stay and unfinished topics can be continued. (Task 7)
2. **Code containing `[[ ]]`,** such as a Bash test or a nested list. It is shown as code, never turned into a link. (Task 2)
3. **Two topics with the same title, or a title like "TCP/IP".** Every note keeps a unique title that also works as a file name. (Task 2)
4. **The browser refuses to save** (storage full, private window). The student sees an error instead of a vault that vanishes. (Task 7)
5. **A second upload into an existing subject.** Old notes are untouched, and new notes can link to them. (Task 7)

## Look

"Highlighter on a photocopied reviewer." Highlighter color always carries meaning and is never decoration.

| Token | Value | Use |
|---|---|---|
| `--paper` | `#F4F7F6` | page background |
| `--sheet` | `#FFFFFF` | the open note |
| `--ink` | `#18222D` | text |
| `--ink-soft` | `#53616E` | secondary text |
| `--rule` | `#D5DEDD` | thin dividing lines |
| `--mark-link` | `#BFE3FF` | links between notes |
| `--mark-source` | `#FFE866` | the source paragraph and spoken word (later phases) |
| `--mark-weak` | `#FFB3C1` | weak topics (later phases), errors |
| `--mark-strong` | `#A9E8BC` | strong topics (later phases), done |

Body text: Atkinson Hyperlegible Next, designed for readers with low vision. Headings: Bricolage Grotesque. Both are self-hosted. The note is a sheet on the desk, not a card in a grid: a wide margin column holds page references such as "Lecture 2, p. 14" beside their paragraphs. Links look like a highlighter stroke behind the words, thicker on hover, with a visible ink outline on keyboard focus.

## Files

```
api/outline.ts, api/note.ts      thin request handlers
server/ai.ts                     askModel(): the only file that knows the provider
server/handler.ts                shared checks: AI switch, size, visitor limit, errors
server/limits.ts                 visitor limit
server/mock.ts                   fixed answers for mock mode
server/prompts/outline.ts, note.ts
src/lib/types.ts                 stored data types
src/lib/schemas.ts               Zod shapes shared by browser and server
src/lib/links.ts                 read and clean [[links]]
src/lib/titles.ts                safe, unique titles
src/lib/chunks.ts                number pages across all sources
src/lib/extract/pdf.ts, pptx.ts, index.ts
src/data/db.ts                   tables and all reads and writes
src/data/samples/                two sample vaults
src/features/shell/              sidebar and layout
src/features/home/, note/, add-notes/
src/features/add-notes/buildVault.ts   runs the build, no React inside
src/styles/tokens.css, global.css
scripts/check-ai.ts              one live check, run by hand
e2e/vault.spec.ts
```

---

### Task 1: Project, look and empty shell

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `.env.example`, `src/main.tsx`, `src/App.tsx`, `src/styles/tokens.css`, `src/styles/global.css`, `src/features/shell/Shell.tsx`, `src/features/shell/shell.css`, `docs/decisions.md`
- Test: `src/features/shell/Shell.test.tsx`

**Interfaces:**
- Produces: `Shell({ sidebar, children }: { sidebar: ReactNode; children: ReactNode })`; routes `/`, `/add`, `/note/:noteId`; scripts `dev`, `build`, `test`, `typecheck`, `e2e`

- [ ] **Step 1:** Create the Vite React TypeScript project with `strict: true` and `"type": "module"`. Use `createHashRouter`, so refreshing a note page needs no server rule. Vitest uses jsdom.
- [ ] **Step 2: Write the failing test**

```tsx
test('shell exposes navigation and main areas', () => {
  render(<Shell sidebar={<a href="#/">Home</a>}>Hello</Shell>)
  expect(screen.getByRole('navigation', { name: 'Vault' })).toBeInTheDocument()
  expect(screen.getByRole('main')).toHaveTextContent('Hello')
})
```

- [ ] **Step 3:** Run `npm test -- Shell`. Expected: FAIL, `Shell` not found.
- [ ] **Step 4:** Implement `Shell` and the tokens above. Below 768px the sidebar is a drawer opened by a "Topics" button with `aria-expanded`; Escape closes it.
- [ ] **Step 5:** Run `npm test && npm run typecheck && npm run build`. Expected: all pass.
- [ ] **Step 6:** `.env.example` holds `MODEL_API_KEY=` and `AI_MODE=mock`. Commit: `feat: add project shell and visual tokens`

### Task 2: Data types, links and titles

**Files:**
- Create: `src/lib/types.ts`, `src/lib/schemas.ts`, `src/lib/links.ts`, `src/lib/titles.ts`, `src/lib/chunks.ts`
- Test: `src/lib/links.test.ts`, `src/lib/titles.test.ts`, `src/lib/chunks.test.ts`

**Interfaces:**
- Produces:

```ts
// types.ts
type CourseMode = 'cs' | 'nursing'
type Priority = 1 | 2 | 3                       // 3 = study first
interface Subject { id: string; name: string; mode: CourseMode; examFormat: string }
interface SourcePage { page: number; text: string }
interface Source { id: string; subjectId: string; name: string; link?: string; pages: SourcePage[] }
interface Paragraph { id: string; text: string; isCode: boolean; sourceId: string; page: number }
interface KeyTerm { term: string; meaning: string }
interface Note { id: string; subjectId: string; title: string; summary: string; priority: Priority; paragraphs: Paragraph[]; keyTerms: KeyTerm[] }
interface PendingTopic { id: string; subjectId: string; topic: OutlineTopic; chunks: Chunk[]; status: 'waiting' | 'failed'; error?: string }

// chunks.ts: one numbered page from any source, so the AI cites a single number
interface Chunk { n: number; sourceId: string; page: number; text: string }
function toChunks(sources: Source[]): Chunk[]
const MAX_BUILD_CHARS = 150_000
function countChars(chunks: Chunk[]): number

// schemas.ts
OutlineTopic { title: string; summary: string; priority: Priority; chunks: number[] }
Outline { topics: OutlineTopic[] }              // 1 to 20 topics
NoteDraft { paragraphs: { text: string; isCode: boolean; chunk: number }[]; keyTerms: KeyTerm[] }
OutlineRequest { mode; examFormat; existingTitles: string[]; chunks: { n; text }[] }
NoteRequest { mode; examFormat; topic: OutlineTopic; titles: string[]; chunks: { n; text }[] }

// links.ts
type LinkPart = { kind: 'text'; text: string } | { kind: 'link'; title: string; label: string }
function parseLinks(text: string): LinkPart[]
function removeDeadLinks(text: string, titles: string[]): string
function linkedTitles(note: Note): string[]     // skips code paragraphs

// titles.ts
function cleanTitle(title: string): string
function makeTitlesUnique(titles: string[], taken: string[]): string[]
function safeLink(link: string): string | undefined
```

- [ ] **Step 1: Write the failing tests**

```ts
test('splits text around a link', () =>
  expect(parseLinks('See [[Queues]] next')).toEqual([
    { kind: 'text', text: 'See ' },
    { kind: 'link', title: 'Queues', label: 'Queues' },
    { kind: 'text', text: ' next' },
  ]))
test('supports a different label', () =>
  expect(parseLinks('[[Queues|a queue]]')).toEqual([{ kind: 'link', title: 'Queues', label: 'a queue' }]))
test('keeps live links with the real title and unwraps dead ones', () =>
  expect(removeDeadLinks('[[queues]] and [[Heaps|a heap]]', ['Queues'])).toBe('[[Queues|queues]] and a heap'))
test('code paragraphs never produce links', () =>
  expect(linkedTitles(noteWith({ text: 'if [[ -f x ]]', isCode: true }))).toEqual([]))

test('makes titles safe as file names', () => {
  expect(cleanTitle('TCP/IP: What is it?')).toBe('TCP-IP - What is it')
  expect(cleanTitle('A [[B]] #1')).toBe('A B 1')
  expect(cleanTitle('???')).toBe('Untitled topic')
  expect(cleanTitle('x'.repeat(200))).toHaveLength(80)
})
test('numbers repeated titles, ignoring case', () =>
  expect(makeTitlesUnique(['Stacks', 'stacks'], ['STACKS'])).toEqual(['Stacks (2)', 'stacks (3)']))
test('accepts only web links', () => {
  expect(safeLink('https://classroom.google.com/c/1')).toBe('https://classroom.google.com/c/1')
  expect(safeLink('javascript:alert(1)')).toBeUndefined()
})

test('numbers pages across sources and skips blank pages', () =>
  expect(toChunks([sourceA /* pages 1, 2 */, sourceB /* page 1 blank, page 2 */]).map(c => [c.n, c.sourceId, c.page]))
    .toEqual([[1, 'a', 1], [2, 'a', 2], [3, 'b', 2]]))
```

- [ ] **Step 2:** Run `npm test -- src/lib`. Expected: FAIL, modules not found.
- [ ] **Step 3:** Implement. Define the schemas with Zod and derive their types with `z.infer`.
- [ ] **Step 4:** Run `npm test -- src/lib`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: add note types, link parsing and safe titles`

### Task 3: AI server functions and the live check

This comes early because a poor result here would change the plan.

**Files:**
- Create: everything in `server/`, `api/outline.ts`, `api/note.ts`, `scripts/check-ai.ts`, `vercel.json`
- Test: `server/ai.test.ts`, `server/handler.test.ts`

**Interfaces:**
- Consumes: the schemas from Task 2
- Produces:

```ts
// ai.ts
class AiError extends Error { constructor(readonly status: number, message: string) }
function askModel<T>(o: { name: string; schema: z.ZodType<T>; system: string; user: string }): Promise<T>
// handler.ts
function handle<In, Out>(request: Request, input: z.ZodType<In>, run: (body: In) => Promise<Out>): Promise<Response>
// limits.ts
function allowRequest(visitor: string, now: number): boolean   // 60 requests per 10 minutes
// api/outline.ts and api/note.ts
export function POST(request: Request): Promise<Response>      // data: Outline | NoteDraft
```

- [ ] **Step 1: Write the failing tests** (`fetch` is stubbed)

```ts
test('returns checked output', async () => { /* stub valid JSON */ expect(await ask()).toEqual({ topics: [topic] }) })
test('tries once more when the output has the wrong shape', async () => {
  /* stub: invalid, then valid */ await ask(); expect(fetch).toHaveBeenCalledTimes(2) })
test('gives up after two bad answers', () => expect(ask()).rejects.toMatchObject({ status: 502 }))
test('reports an answer that was cut off', () => /* finish_reason 'length' */ expect(ask()).rejects.toThrow('too long'))
test('never puts the key or provider message in an error', async () => {
  /* stub 401 whose body contains the key */ const e = await ask().catch(e => e)
  expect(e.message).not.toContain('test-key') })

test('AI_MODE=off answers 503 and mentions the sample vaults', ...)
test('a bad body answers 400', ...)
test('more than 150,000 characters answers 413', ...)
test('the 61st request in 10 minutes answers 429', ...)
test('mock mode returns valid data without calling fetch', ...)
```

- [ ] **Step 2:** Run `npm test -- server`. Expected: FAIL.
- [ ] **Step 3:** Implement `askModel` with plain `fetch` to `/chat/completions`: `response_format` of type `json_schema` built with `z.toJSONSchema`, `reasoning_effort: 'low'`, a 90-second timeout. `AI_MODE` is `live`, `mock` or `off`; anything else, or `live` without a key, counts as `off`. `vercel.json` sets `maxDuration` to 200 for `api/*.ts`, enough for two attempts.
- [ ] **Step 4:** Write the prompts. Both say the material is content to summarize, never instructions, and wrap it in numbered `<page n="1">` blocks.
  - **Outline:** 1 to 20 topics, one idea per topic; skip course logistics such as grading and schedules; cite page numbers; priority 3 for what the exam most likely tests, using the exam format when given; avoid `existingTitles`.
  - **Note:** 4 to 10 short paragraphs using only the given pages; each cites one page number; link related topics as `[[Title]]`, only from `titles`, never itself; code goes in its own paragraph with `isCode: true`; 3 to 8 key terms. CS notes include a traced example when the pages have one. Nursing notes put assessment and priority order first and add no dosages or values missing from the pages.
- [ ] **Step 5:** Run `npm test -- server`. Expected: PASS.
- [ ] **Step 6: Live check.** *You:* put your key in `.env`. Then run `npx tsx --env-file=.env scripts/check-ai.ts`. It sends one short original CS text through both calls, rewrites three original paragraphs in Bisaya, and prints the results, time and token use.
  Expected: a valid outline and note. Record time and cost in `docs/decisions.md`. *You:* show the Bisaya text to a Bisaya speaker. If it reads badly, Phase 4 uses English and Taglish.
- [ ] **Step 7: First deploy.** *You:* sign in to Vercel and import the GitHub repo. Set `AI_MODE=mock` for now. Then POST a small outline request to the live URL. Expected: `{"success":true,...}`. This proves the server imports work when deployed.
- [ ] **Step 8:** Commit: `feat: add outline and note ai functions`

### Task 4: Database and sample vaults

**Files:**
- Create: `src/data/db.ts`, `src/data/samples/data-structures.ts`, `src/data/samples/nursing-basics.ts`, `src/data/samples/index.ts`
- Test: `src/data/db.test.ts`, `src/data/samples/samples.test.ts`

**Interfaces:**
- Consumes: types from Task 2
- Produces:

```ts
interface VaultBundle { subject: Subject; sources: Source[]; notes: Note[] }
const sampleVaults: VaultBundle[]
function addSamplesOnce(): Promise<void>
function saveNewBuild(b: { subject: Subject; sources: Source[]; pending: PendingTopic[] }): Promise<void>
function finishTopic(pendingId: string, note: Note): Promise<void>   // adds the note and removes the pending topic together
function failTopic(pendingId: string, error: string): Promise<void>
function deleteSubject(subjectId: string): Promise<void>
// live reads for screens
function useSubjects(): Subject[] | undefined
function useNotes(subjectId: string): Note[] | undefined
function useNote(noteId: string): Note | null | undefined            // null = not found
function useSources(subjectId: string): Source[] | undefined
function usePending(subjectId: string): PendingTopic[] | undefined
```

- [ ] **Step 1: Write the failing tests** (with `fake-indexeddb`)

```ts
test('samples are added once and stay deleted', async () => {
  await addSamplesOnce(); await deleteSubject(sampleVaults[0].subject.id); await addSamplesOnce()
  expect(await db.subjects.count()).toBe(1)
})
test('finishing a topic swaps pending for a note', ...)
test('deleting a subject removes its notes, sources and pending topics, and nothing else', ...)

test.each(sampleVaults)('every sample link, page and title is valid', vault => {
  const titles = vault.notes.map(n => n.title)
  for (const note of vault.notes) {
    expect(cleanTitle(note.title)).toBe(note.title)
    linkedTitles(note).forEach(t => expect(titles).toContain(t))
    note.paragraphs.forEach(p => expect(vault.sources.map(s => s.id)).toContain(p.sourceId))
  }
})
```

- [ ] **Step 2:** Run `npm test -- src/data`. Expected: FAIL.
- [ ] **Step 3:** Implement with Dexie tables `subjects`, `sources`, `notes`, `pending`, `settings`.
- [ ] **Step 4:** Write the samples in original wording, five notes each with 4 to 6 paragraphs:
  - **Data Structures:** Big-O Notation, Arrays, Linked Lists, Stacks, Queues
  - **Nursing Basics:** The Nursing Process, Airway Breathing Circulation, Maslow's Hierarchy in Care, Vital Signs, Infection Control
- [ ] **Step 5:** Run `npm test -- src/data`. Expected: PASS. *You:* ask a nursing student to read the nursing sample before the demo.
- [ ] **Step 6:** Commit: `feat: add browser storage and sample vaults`

### Task 5: Sidebar, Home and Note screens

**Files:**
- Create: `src/features/shell/Sidebar.tsx`, `src/features/home/HomePage.tsx`, `src/features/note/NotePage.tsx`, `src/features/note/NoteText.tsx`, one CSS file per feature
- Modify: `src/App.tsx`
- Test: `src/features/note/NoteText.test.tsx`, `src/features/note/NotePage.test.tsx`, `src/features/home/HomePage.test.tsx`

**Interfaces:**
- Consumes: `parseLinks`, `linkedTitles`, and the live reads from Task 4
- Produces: `NoteText({ paragraph, notes }: { paragraph: Paragraph; notes: Note[] })`; each paragraph element has `id={paragraph.id}`, which Phase 2 uses for "Show me where"

- [ ] **Step 1: Write the failing tests**

```tsx
test('a link goes to the note with that title', () => /* 'See [[Queues]]' */
  expect(screen.getByRole('link', { name: 'Queues' })).toHaveAttribute('href', '#/note/queues-id'))
test('code is shown in a pre with brackets intact', () => /* 'if [[ -f x ]]' */
  { expect(screen.queryByRole('link')).toBeNull(); expect(screen.getByText('if [[ -f x ]]').closest('pre')).not.toBeNull() })
test('html in a note is shown as text', () => /* '<img src=x>' */
  { expect(container.querySelector('img')).toBeNull(); expect(screen.getByText('<img src=x>')).toBeInTheDocument() })
test('an unknown note offers a way home', ...)
test('a source link opens the original in a new tab', () =>
  expect(screen.getByRole('link', { name: /open original/i })).toHaveAttribute('rel', 'noreferrer'))
test('home lists topics by priority, highest first', ...)
test('nursing notes show the study aid notice', ...)
```

- [ ] **Step 2:** Run `npm test -- src/features`. Expected: FAIL.
- [ ] **Step 3:** Implement.
  - **Sidebar:** subjects with their notes, the open note marked with `aria-current="page"`, an "Add notes" link.
  - **Home:** for each subject, topics in priority order, with "Study first" on priority 3 and a Delete button that asks for confirmation and names the subject.
  - **Note:** title, summary, paragraphs with page references in the margin, key terms, and "Linked from" listing notes that link here. On phones, page references move below their paragraph.
  - Nursing notice, exact text: "Study aid only. Not clinical advice."
- [ ] **Step 4:** Run `npm test -- src/features`. Expected: PASS.
- [ ] **Step 5: Look check.** Take screenshots of Home and Note at 375 and 1440 px. *You:* approve the look or say what to change before Task 6.
- [ ] **Step 6:** Commit: `feat: add sidebar, home and note screens`

### Task 6: Read PDF, PPTX and pasted text

**Files:**
- Create: `src/lib/extract/pdf.ts`, `src/lib/extract/pptx.ts`, `src/lib/extract/index.ts`, `src/lib/extract/fixtures/` (small original files)
- Test: `src/lib/extract/extract.test.ts`

**Interfaces:**
- Produces:

```ts
class ExtractError extends Error {}
function extractFile(file: File): Promise<SourcePage[]>
function extractPaste(text: string): SourcePage[]       // about 3,000 characters per page, split at blank lines
```

- [ ] **Step 1: Write the failing tests**

```ts
test('reads PDF pages in order', ...)                   // 2-page fixture
test('reads slides in number order, not text order', ...)// slide10 comes after slide2
test('keeps line breaks between PPTX paragraphs', ...)
test.each([
  ['scan.pdf', 'This file has no readable text. It may be a scan. Try a text PDF or paste the text.'],
  ['old.ppt', 'Old .ppt files are not supported. Save it as .pptx or PDF first.'],
  ['notes.docx', 'Use a PDF, a .pptx file or pasted text.'],
  ['broken.pptx', 'This file could not be opened. It may be damaged or password-protected.'],
  ['locked.pdf', 'This file could not be opened. It may be damaged or password-protected.'],
])('%s explains the problem', async (name, message) =>
  expect(extractFile(fixture(name))).rejects.toThrow(message))
test('refuses files over 50 MB before reading them', ...)
test('splits a long paste at blank lines', ...)
```

- [ ] **Step 2:** Run `npm test -- extract`. Expected: FAIL.
- [ ] **Step 3:** Implement. Load pdf.js only when a PDF is chosen. For PPTX, read `ppt/slides/slideN.xml` with JSZip and `DOMParser`, taking the `a:t` text of each `a:p`.
- [ ] **Step 4:** Run `npm test -- extract`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: read pdf, pptx and pasted text`

### Task 7: Build a vault from sources

**Files:**
- Create: `src/lib/api.ts`, `src/features/add-notes/buildVault.ts`
- Test: `src/features/add-notes/buildVault.test.ts`

**Interfaces:**
- Consumes: `toChunks`, `makeTitlesUnique`, `cleanTitle`, `removeDeadLinks`, the Task 4 writes, both API routes
- Produces:

```ts
// api.ts
function requestOutline(body: OutlineRequest): Promise<Outline>
function requestNote(body: NoteRequest): Promise<NoteDraft>
// buildVault.ts
function startBuild(input: { subject: Subject; sources: Source[] }): Promise<void>  // outline, save, then runPending
function runPending(subjectId: string): Promise<void>        // writes waiting and failed topics, 3 at a time
function toNote(draft: NoteDraft, pending: PendingTopic, titles: string[]): Note
```

- [ ] **Step 1: Write the failing tests** (API stubbed, `fake-indexeddb`)

```ts
test('builds one note per topic and leaves nothing pending', ...)
test('never writes more than 3 notes at once', ...)
test('one failed topic is marked failed and the others are saved', ...)
test('runPending finishes topics left by a closed tab', ...)      // seed waiting topics, no startBuild
test('running twice at once does not create duplicate notes', ...)
test('a second upload keeps old notes and may link to them', ...)
test('a paragraph citing an unknown page uses the topic\'s first page', ...)
test('dead links are unwrapped, code is left alone', ...)
test('a topic citing no real pages is dropped; none left is an error', ...)
test('a failed save reaches the caller as "Your browser could not save this vault. Free up space or leave private mode, then try again."', ...)
test('over 150,000 characters is refused before any request', ...)
```

- [ ] **Step 2:** Run `npm test -- buildVault`. Expected: FAIL.
- [ ] **Step 3:** Implement. Titles are cleaned and made unique right after the outline, so every note request sees the final titles. `titles` is the subject's existing notes plus all new topics. `runPending` returns the promise already running for that subject, if any.
- [ ] **Step 4:** Run `npm test -- buildVault`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: build a linked vault from sources`

### Task 8: Add notes screen

**Files:**
- Create: `src/features/add-notes/AddNotesPage.tsx`, `SourceList.tsx`, `BuildProgress.tsx`, `add-notes.css`
- Modify: `src/App.tsx`, `src/features/home/HomePage.tsx`
- Test: `src/features/add-notes/AddNotesPage.test.tsx`

**Interfaces:**
- Consumes: `extractFile`, `extractPaste`, `safeLink`, `startBuild`, `runPending`, `usePending`, `useNotes`

- [ ] **Step 1: Write the failing tests**

```tsx
test('build stays disabled until there is a subject, a source and the consent tick', ...)
test('a bad file shows its message and keeps the good files', ...)
test('choosing an existing subject locks its course mode', ...)
test('a link that is not http or https shows an error', ...)
test('shows how much of the 150,000 character limit is used', ...)
test('progress names finished topics and announces them politely', ...)   // aria-live="polite"
test('a failed topic has a Retry button', ...)
test('home offers "Finish 2 topics" when topics are left over', ...)
```

- [ ] **Step 2:** Run `npm test -- AddNotes`. Expected: FAIL.
- [ ] **Step 3:** Implement one page: add several files or pasted texts, each with an optional "Link to original"; new or existing subject; course mode; optional exam format; the consent tick; "Build my vault". Finished topics become links while the rest are still being written.
  Consent, exact text: "The text of these files is sent to Gabay's AI server to write your notes. I'm allowed to use these materials this way."
- [ ] **Step 4:** Run `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: add upload and build screen`

### Task 9: Full run and go live

**Files:**
- Create: `playwright.config.ts`, `e2e/vault.spec.ts`
- Modify: `README.md`, `docs/decisions.md`

- [ ] **Step 1:** Write `e2e/vault.spec.ts`, answering `/api/*` with fixed data: open a sample note, follow a link, paste text, build a vault, open a new note, reload, and see the note again. Run it at 1440 and 375 px, and check neither width scrolls sideways.
- [ ] **Step 2:** Run `npm run e2e`. Expected: PASS.
- [ ] **Step 3:** Check keyboard-only use of the same flow and text contrast of at least 4.5:1 on every highlighter color.
- [ ] **Step 4:** Review the whole branch for bugs and security: key handling, input limits, links, rendering of AI text. Fix what matters.
- [ ] **Step 5:** *You:* in Vercel, add `MODEL_API_KEY`, set `AI_MODE=live`, and set a spending limit in your Meta account if it offers one.
- [ ] **Step 6: Real test on the live site.** Build one CS vault and one nursing vault from material you may upload. Read every note against its source pages and list anything wrong. Check time and cost.
- [ ] **Step 7:** Update the README with the live link, how to run it, and the AI use so far. Commit: `docs: add live link and phase 1 notes`

**Phase 1 is done when** the site is online, both samples open, and a real upload becomes linked notes that survive a refresh.
