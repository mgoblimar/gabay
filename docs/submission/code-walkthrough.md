# Code walkthrough

A path through the code in about 10 minutes, for judges and for practising answers.
Open the files in this order. The reasons behind each choice are in
[decisions.md](../decisions.md).

## The whole app in one picture

```text
 file or pasted text
   │  read in the browser               src/lib/extract
   ▼
 pages, numbered 1, 2, 3...             src/lib/chunks.ts
   │  1. list the topics                api/outline.ts
   │  2. write one note per topic       api/note.ts
   │  3. write that note's cards        api/cards.ts
   ▼
 the student's browser storage          src/data/db.ts
   │
   ├─ notes and links                   src/lib/links.ts
   ├─ reviews                           src/lib/schedule.ts
   ├─ weak topics map                   src/lib/score.ts
   ├─ read to me                        src/lib/reading
   └─ Obsidian and Anki files           src/lib/export
```

The server keeps no notes. It passes text to the AI and returns the answer.

## 1. A build: `src/features/add-notes/buildVault.ts`

- `startBuild` asks for the topics and saves them as "waiting" before any note is written.
- `runPending` starts three workers. Each takes the next waiting topic until none are left.
- `finishTopic` in `db.ts` swaps "waiting" for the finished note in one step. Closing the
  tab loses nothing that was finished.
- `toNote` checks the AI's work. A link to a note that doesn't exist becomes plain words.

## 2. Asking the AI: `server/ai.ts`

- The only file that talks to our AI. The answer must be JSON in a fixed shape.
- The shape lists the labels of the pages we sent, so the AI can't cite a page that
  isn't there.
- Our code checks the shape again. A wrong answer gets one more try, then a clear error.
- `server/handler.ts` holds the checks every route shares: is the AI on, too many
  requests, is the request valid, is it too long.

### Who runs a job: `src/lib/ai/runJob.ts`
- Every AI feature calls `runJob`. It reads Settings and picks the provider.
- Small jobs go to the browser model when it is on. Big jobs never do.
- `askJson.ts` checks every answer the same way, whoever wrote it.

## 3. The card schedule: `src/lib/schedule.ts`

| Answer | Days until the card returns |
|---|---|
| Good | 2, then 4, 8 and so on |
| Hard | The same gap again, at least 1 |
| Again | 0, so it returns today |

`gapAfter` is the whole rule. `reviewQueue` puts older cards first, then up to 20 new
ones, then the ones missed today.

## 4. "Show me where"

Every card stores a `paragraphId`. The AI picks it from the paragraphs we sent, so it
always exists. The button opens the note at that paragraph and marks it.

## 5. The weak topics map: `src/lib/score.ts`

- A score is the share of Good answers in a topic's last 10 reviews. It appears after 3 answers. Misread and careless
  misses don't count, because they don't mean the topic is unknown.
- Scores are never stored. They are worked out from the reviews each time, so they can't
  go out of date.
- `layoutMap.ts` places the bubbles before drawing, so nothing moves on screen.

## 6. Read to me: `src/lib/reading`

- `sentences.ts` cuts the text, `player.ts` keeps the place, and `speech.ts` talks to the
  browser's voices.
- Pause stops the voice and later repeats the sentence, because the browser's own pause is
  not reliable on Android.

## 7. Explain simpler: `src/lib/ai/prompts/simplify.ts`

A rewrite with a number that is not in the original paragraph is refused. The original
always stays above it.

## 8. Exports: `src/lib/export`

- **Obsidian:** one Markdown file per note, with the same `[[links]]`.
- **Anki:** a text file. Each card keeps its id, so importing twice makes no copies.

## Questions a judge may ask

**What did AI do, and what did you do?** Claude Code helped write the code, tests and
design, and Gemma writes the notes inside the app. *Add in your own words what you
decided, tested and changed.*

**How do you know the notes are right?** We can't promise it. Every paragraph shows its
page so the student can check, and nursing notes say they are for study only.

**What is the weakest part?** AI-written nursing cards. Some have a wrong choice that could
also be defended. The sample nursing cards were not written by Gemma.

**Can a file trick the AI?** It can try. The AI has no tools and its answer is only shown
as text, so the damage is limited.

**Why no accounts?** Notes stay in the student's browser. The cost is that they don't
follow the student to another device, so the exports matter.

**What happens with many users?** Reading files and reviewing run on each student's own
device. The AI server is the limit. Our request limit is basic and lives in memory.

**How is it tested?** Unit tests cover the logic and the screens. Browser tests run the main
paths at laptop and phone sizes.

## Practise these three

Explain them without reading: `gapAfter` in `schedule.ts`, `topicScore` in `score.ts`, and
`writeNotes` in `buildVault.ts`.
