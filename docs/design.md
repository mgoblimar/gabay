# Gabay design

Status: approved 2026-12-22. Build plan for Phase 1: [plans/phase-1-vault.md](plans/phase-1-vault.md)
Date: 2026-12-22

## 1. What and why

**Gabay is your study guide that reads with you.** A student pastes or uploads
lecture material. Gabay turns it into a linked vault of topic notes with
flashcards inside each note, quizzes the student in the style of their exam,
and reads the notes aloud with them.

The idea comes from a workflow I repeated by hand for several exams: collect
the sources, build an Obsidian vault with one note per topic, write an Anki
deck, then work out what I was still weak at. The setup took hours each time.

**Hackathon:** Cosmo Hacks, theme "Tech for Student & Community Life",
College division, solo. Due Jan 19, 2027, 6:00 AM Manila.

### Goals

1. From one upload to a usable vault without manual formatting.
2. A missed card always leads back to the paragraph that answers it.
3. Reading support is part of the main flow, not a settings extra.
4. Notes and cards leave the app in formats Obsidian and Anki open directly.
5. Every rule can be explained to a judge in a sentence or two.

### Not in this version

- Accounts, sync between devices, sharing vaults
- Photos, scanned PDFs, old `.ppt` files (the app asks for a PDF or `.pptx`)
- Law and Engineering modes
- Worked problem sets and generated diagrams
- Reading Gmail, Classroom or Canvas accounts directly (see section 13)

### What would make it a failure

- The demo depends on a live AI call that fails while judges watch.
- Cards look right but cite a paragraph that doesn't answer them.
- The code works but I can't explain it.

## 2. Approaches considered

| Approach | Good | Cost |
|---|---|---|
| **A. React + Vite, data in the browser, small server functions for AI (chosen)** | No login, few parts, fast to try | No sync between devices |
| B. Next.js + Supabase | Accounts and sync | Login and access rules take time and add no must-have |
| C. Browser only, each user brings an AI key | No server | Judges would need a key |

A was chosen because judges can open a link and start immediately.

## 3. Stack

| Part | Choice | Reason |
|---|---|---|
| UI | React, TypeScript, Vite | Types catch mistakes in the note and card data |
| Storage | IndexedDB through Dexie | Holds whole vaults; survives refresh |
| PDF text | pdf.js | Runs in the browser, so files never leave the device; only their text does |
| PPTX text and vault zip | JSZip | A `.pptx` is a zip of XML, so one library does both jobs |
| Map layout | d3-force, drawn as SVG | Positions the bubbles; React draws them |
| Checking AI output | Zod | Bad AI output is rejected before it is saved |
| AI | Gemma 4 (26B), an open model we run on Modal | Course text isn't handed to an AI company's own service; output can be constrained to a JSON schema |
| Hosting | Vercel | Hosts the site and the server functions together |
| Tests | Vitest, plus one Playwright run of the main flow | |

Every AI feature calls one function, `runJob` in `src/lib/ai`. Settings decide who does
the work: our server, a small model in the browser, Ollama or LM Studio, or the
student's own server. Our server's provider is swapped with environment variables. Muse Spark through Meta's API is the backup. The Gemma
server sleeps when idle to save credits, so the first build after a quiet period
waits a few minutes; the app says so and keeps checking. A mock mode returns fixed answers for development and tests.

## 4. Data

```ts
type CourseMode = 'cs' | 'nursing' | 'other'

Subject   { id, name, mode, examFormat }          // examFormat: optional free text
Note      { id, subjectId, title, summary, priority /* 1-3 */, paragraphs, keyTerms }
Paragraph { id, text, isCode, sourceId, page }
Source    { id, subjectId, name, link?, pages }   // link: where the student got the file
Card      { id, subjectId, noteId, paragraphId, kind, question, code?, choices?,
            answer, rationale?, gapDays, dueDate, startedOn?, reviewedAt? }
Review    { id, cardId, noteId, subjectId, rating, reason?, reviewedAt }
```

- **Links are not stored separately.** They are read from the `[[Title]]` text
  inside paragraphs, so the note page, the map and the export cannot disagree.
- **A source link is only a bookmark.** It opens the original in the student's
  own browser. Gabay never fetches it or sends it to the AI, and accepts only
  `http` and `https` addresses.
- **Scores are not stored.** They are worked out from reviews when needed.

## 5. From upload to vault

1. **Extract** (browser): pull text from the PDF, PPTX or paste, keeping page or
   slide numbers. No text found means a clear message, not an empty vault.
2. **Outline** (one AI call): return the topics, each with a title, summary,
   priority and the source pages it uses.
3. **Write** (one AI call per topic, a few at a time): return the paragraphs,
   and key terms. The call receives only that topic's pages plus the list of all
   topic titles.
4. **Make cards** (one AI call per finished note): return 4 to 8 cards, each
   citing the paragraph that answers it. If this fails the note stays, and its page
   offers "Make cards".
5. **Check** (code, not AI):
   - A `[[link]]` to a title that doesn't exist becomes plain text.
   - A card citing a paragraph that doesn't exist is dropped.
   - A nursing card needs exactly four choices, one of them correct.
   - Titles are cleaned so they are valid file names.
6. **Save** each note as it arrives. Unfinished topics are saved too, so closing
   the tab doesn't lose them. One failed topic shows a Retry button and
   does not lose the others.

Separate calls keep each request short, shows progress, and limits the
damage when a call fails.

### Card styles

- **Computer Science:** what does this print, find the bug, what is the big-O,
  definitions.
- **Nursing:** a patient situation, "what should the nurse do first?", four
  choices, the answer and a rationale.
- **Other course:** what a term means, why or how, and problems the note works through.
- The optional exam format box ("mostly essay", "problem solving") is added to
  the prompt to shift the mix.

## 6. Rules

### Spaced repetition

A new card is due today with a gap of 0. At most 20 new cards come up a day, unless
the student reviews one note.

| Rating | New gap | Due |
|---|---|---|
| Good | double the gap, counting it as at least 1 day | today + gap |
| Hard | same gap, at least 1 day | today + gap |
| Again | 0 | today, at the end of this session |

Good three times in a row gives gaps of 2, 4 and 8 days. Good is always later than Hard. Dates use the
student's local calendar day.

### Why you missed it

| Reason | What happens |
|---|---|
| Misread | Show me where opens the paragraph with Read to me ready |
| Didn't know | Counts against the topic score |
| Careless | The card is only queued again |

### Topic score

The share of Good answers over the topic's last 10 counted reviews. Misread and
careless misses are not counted, because they don't mean the topic is unknown.
A topic gets its score with its third counted answer.

Under 50% is red, 50 to 79% amber, 80% and up green, no score yet grey.
Color is never the only signal: each bubble also shows its percentage, as "67% Good".

## 7. Screens

```
+----------------+------------------------------------------+
| Gabay          |  Stacks                                  |
|                |  [Read to me] [Explain simpler] [Display]|
| Data Structures|                                          |
|  * Stacks      |  Summary                                 |
|  * Queues      |  A stack is last in, first out. See      |
|  * Big-O       |  [[Queues]] for the opposite.            |
|                |                                          |
| Nursing Basics |  Key terms                               |
|  * Priorities  |  Cards (6)                               |
|----------------|                                          |
| Review (12)    |                                          |
| Map            |                                          |
| Export         |                                          |
+----------------+------------------------------------------+
```

1. **Home:** cards due today, the three weakest topics, topics by priority.
2. **Add notes:** upload or paste, optional link to the original (Google
   Classroom, Gmail, Canvas or any LMS), subject, course mode, exam format,
   progress.
3. **Note:** as above, with "Open original" when the source has a link. Tap a paragraph to select it for Explain simpler.
4. **Review:** question, Show answer, Again / Hard / Good, then the reason and
   Show me where. Nursing cards are answered by tapping a choice; a wrong one counts
   as Again.
5. **Map:** bubbles colored by score, lines for links, a "Review these" button
   for the weakest topics. The same information is available as a list for
   keyboard and screen reader users.
6. **Export:** two buttons.

**Look:** "highlighter on a photocopied reviewer": white sheets, dark ink, and
highlighter colors that always mean something (source, link, weak, strong). It
replaces the look of the earlier MeDo prototype. On a phone the sidebar becomes
a drawer.

## 8. Reading support

- **Read to me:** the browser's Web Speech API, one sentence at a time, with
  play, pause, speed and voice choice. The current word is highlighted. Some
  voices don't report word positions; then the sentence is highlighted instead.
- **Explain simpler:** rewrites one paragraph in English, Taglish or Bisaya and
  keeps technical terms in English. It shows a note that dialect text is
  AI-made. Results are saved so the same request isn't paid for twice.
- **Display:** larger text, wider letter and line spacing, left-aligned, no
  italics, cream background. The choice is remembered. It is folded up under the main
  links in the menu.

Bisaya scored well in automatic checks (see `docs/decisions.md`), but those miss
unnatural word choices. It is still tested with a Bisaya speaker before it goes
in the demo. If it isn't good enough, the demo uses English and Taglish.

## 9. Export

- **Obsidian (.zip):** `Home.md` plus one Markdown file per topic. Links stay
  as `[[Title]]`. Each paragraph has a block id, so each card links to its exact
  source paragraph inside Obsidian too.
- **Anki (.txt):** tab-separated card id, deck, front, back and tags, with Anki's
  header lines for separator, HTML, note type and columns. The card id lets a second
  import update cards instead of adding copies. Text is HTML-escaped and line
  breaks become `<br>`.

## 10. Safety and privacy

- Our AI key exists only in server environment variables. A key a student types for
  their own server stays in their browser and goes only to that server.
- Server functions check input shape and size and limit requests per visitor.
  That limit is basic and can be bypassed, so there is also a switch that turns
  AI off. The sample vaults keep working when it is off.
- The app says that text is sent to an AI service before the first upload, and
  tells students to check that they may upload their course materials.
- Uploaded text is treated as material to summarize, never as instructions.
  AI output is shown as text, never as raw HTML.
- To reach a student's own AI, the live site may connect to any https address and to
  the student's computer. That makes the security policy looser than before, so AI
  text is never shown as HTML.
- Nursing content carries a note that it is a study aid, not clinical advice.
- Sample vaults and the demo use only original or openly licensed material.

## 11. Code layout

```
src/
  features/   home, add-notes, note, review, map, export, reading,
              settings
  lib/        ai/, schedule.ts, score.ts, links.ts, extract/, export/
  data/       database and sample vaults
api/          one file per AI job
server/       ai.ts, handler.ts, limits.ts
docs/         design.md, decisions.md
```

`lib/` has no React in it. The rules in sections 5, 6 and 9 live there with
unit tests. `docs/decisions.md` gets a short entry for each choice a judge
might ask about.

## 12. Phases

| Phase | Dates | Done when |
|---|---|---|
| 1. Vault | Dec 24-28 | The site is online; both sample vaults open; an upload becomes linked notes that survive a refresh |
| 2. Cards | Dec 29-Jan 3 | Good moves a card 2, 4, 8 days; a missed card opens its exact paragraph |
| 3. Map, export, Drive | Jan 4-8 | The map is readable with 20 topics; the files open in real Obsidian and Anki; a file picked from Drive becomes notes |
| 4. Reading | Jan 9-12 | Read to me works in Chrome on laptop and phone; Bisaya is checked by a speaker |
| 5. Finish | Jan 13-18 | README, code walkthrough, video, submission |

Two checks happen at the start of Phase 1 because they could change the plan:
a real Gemma call that returns a valid note, and three Bisaya samples.

**If a phase ends early,** the additions are, in order: a practice exam with an
answer key, then pasting a public web link as a source through Firecrawl.

**If a phase runs late,** the fallbacks are colored topic chips instead of the
map, sentence highlighting instead of words, and two languages instead of three.

## 13. Google Drive, Gmail, Classroom and Canvas

- **Links to private pages, in this version:** the student can attach the link
  to a Classroom post, email or Canvas page. The link alone can't give Gabay the
  content, because those pages need the student's login. The student downloads
  the file and uploads it; the link stays with the notes as "Open original".
  Gabay never asks for a school password or login cookies.

- **Drive, in the plan (Phase 3):** a "Pick from Google Drive" button using the Google
  Picker with the `drive.file` permission. Gabay sees only the files the student
  picks. Google classes this permission as non-sensitive, so it avoids the
  heavier review. Picked files go through the same extraction as uploads.
  Signing in to Google is needed only for this button.
- **Gmail, not in this version:** reading mail needs a restricted permission.
  A public app using it must pass Google's review, including a security
  assessment. Without it, only a limited number of test users can sign in. Students can download the attachment
  and upload it, or save it to Drive and pick it.
- **Classroom, not in this version:** its API can list class materials, but a
  public app needs Google's approval for that access. Classroom files that sit
  in Drive may be reachable with the Drive button; this is tested in Phase 3.
- **Canvas, not in this version:** each school has to enable the app for its own
  Canvas. Asking students to paste a personal access token instead breaks
  Canvas's API policy.
- **MCP isn't needed here:** MCP lets an AI assistant choose and call tools. In
  Gabay the student chooses the file, so a normal Google API call is simpler. An
  MCP server would still need the same Google permissions.
