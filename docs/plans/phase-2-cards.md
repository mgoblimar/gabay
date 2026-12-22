# Phase 2: Cards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every note has flashcards. Good moves a card 1, 2, then 4 days away, and a missed card opens the exact paragraph that answers it.

**Architecture:** After a note is saved, a second AI request turns its paragraphs into cards. The schedule is plain functions in `src/lib`. The review page has no session of its own: the next card is always worked out from storage, so a refresh or a visit to a note loses nothing.

**Tech Stack:** unchanged from Phase 1. No new packages.

**Spec:** [docs/design.md](../design.md), sections 4 to 7. This plan changes three points of it, listed next.

## Changes to the design

1. **Cards get their own AI request**, not the same one as the note. The AI then cites paragraphs that already exist, a failure costs only the cards, and notes made before Phase 2 can get cards too. The cost is one more short request per topic.
2. **At most 20 new cards a day.** A 90-page upload makes over 200 cards, and "Review (276)" on day one makes people quit. Reviewing from inside a note ignores the limit.
3. **Nursing cards are answered by tapping a choice.** A wrong choice counts as Again without asking the student to grade themselves.

## Global Constraints

- All Phase 1 constraints still apply (`docs/plans/phase-1-vault.md`), except its Meta ones.
- No buttons for later phases: no map, no Read to me, no export.
- Dates are the student's local calendar day, stored as `YYYY-MM-DD`.
- Rating names are exactly Again, Hard, Good. Reasons are exactly Misread, Didn't know, Careless.
- Color is never the only signal. Right and wrong also have words.
- Highlighter meanings stay: `--mark-source` for the paragraph that answers a card, `--mark-weak` for missed, `--mark-strong` for correct.

## Review Focus

1. **The student opens "Show me where" mid-review, or refreshes.** Coming back continues with the right card. (Tasks 1, 6)
2. **Vaults made before this phase.** Old notes and samples still open, samples gain cards, and other notes offer "Make cards". (Tasks 2, 4)
3. **The AI's correct choice is usually the first one.** Choices are shuffled in code. (Task 3)
4. **A review around midnight or a daylight saving change.** Gaps count calendar days, not 24-hour blocks. (Task 1)
5. **A double tap on Good.** It counts once. (Task 5)

## Screens

```
Question                                Missed
+--------------------------------+      +--------------------------------+
| Stacks              7 left  X  |      | Stacks              7 left  X  |
|                                |      |                                |
| What does this print?          |      | What does this print?          |
| +----------------------------+ |      | Answer: 3                      |
| | s = [1, 2, 3]              | |      |                                |
| | print(s.pop())             | |      | Why did you miss it?           |
| +----------------------------+ |      | [Misread][Didn't know][Careless]|
|                                |      |  then:                         |
| [ Show answer ]                |      | [Show me where]  [Next card]   |
+--------------------------------+      +--------------------------------+

Answer shown: [Again: today] [Hard: 1 day] [Good: 2 days]
Nursing: four choices. Tapping one shows right, wrong and the rationale.
```

Ideas taken from Mobbin, structure only: the next step stays in one place at the bottom (Speechify, Nibble), the reason shows beside the right choice (Nibble), missed cards come back at the end (Uxcel), and the finish page lists topics instead of points (Codecademy).

## Data

```ts
interface Card {
  id: string; subjectId: string; noteId: string; paragraphId: string
  kind: 'definition' | 'output' | 'bug' | 'big-o' | 'situation'
  question: string
  code?: string                                   // shown as code under the question
  choices?: string[]                              // nursing: exactly 4, includes the answer
  answer: string
  rationale?: string
  gapDays: number; dueDate: string                // 'YYYY-MM-DD'
  startedOn?: string                              // day of the first review
  reviewedAt?: number                             // puts missed cards at the end
}
interface Review {
  id: string; cardId: string; noteId: string
  rating: 'again' | 'hard' | 'good'
  reason?: 'misread' | 'unknown' | 'careless'
  reviewedAt: number
}
```

---

### Task 1: The schedule

**Files:** Create `src/lib/schedule.ts`, `src/lib/schedule.test.ts`. Modify `src/lib/types.ts` (the types above).

**Produces:**
- `localDay(date: Date): string`, `addDays(day: string, count: number): string`
- `rate(card: Card, rating: Rating, now: Date): Card`
- `reviewQueue(cards: Card[], priorities: Map<string, Priority>, today: string): Card[]`
- `NEW_CARDS_A_DAY = 20`

- [ ] **Step 1: Write failing tests**
  - Good three times from gap 0 gives gaps 1, 2, 4 and due dates to match.
  - Hard keeps the gap, at least 1. Again gives gap 0, due today.
  - `rate` returns a new card, and sets `startedOn` only the first time.
  - `addDays('2026-12-31', 1)` is `'2027-01-01'`. A review at 23:59 local time uses that local day.
  - Queue: due cards only; cards already started come before new ones; new ones by note priority; a card just rated Again comes last.
  - Queue: 30 new cards give 20; with 5 started today, 15 new ones remain.
- [ ] **Step 2: Run** `npx vitest run src/lib/schedule.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** `addDays` uses calendar parts (`new Date(y, m - 1, d + count)`), never milliseconds.
- [ ] **Step 4: Run again.** Expected: PASS. **Step 5: Commit** `feat: add the card schedule`

### Task 2: Storage and sample cards

**Files:** Modify `src/data/db.ts`, `db.test.ts`, `src/data/samples/*`.

**Produces:** `saveCards(note, cards)`, `reviewCard(card, rating, now): Promise<string>` (returns the review id), `explainMiss(reviewId, reason)`, `useCards(subjectId?)`, `useCardsOf(noteId)`. `SampleNote.cards: SampleCard[]`, where `SampleCard` names its paragraph by position.

- [ ] **Step 1: Write failing tests**
  - Opening a version 1 database keeps its notes and gives sample subjects their cards; a deleted sample stays deleted.
  - `reviewCard` saves the new card and the review in one step. Called twice with the same stored card, it counts once.
  - `deleteSubject` also deletes its cards and reviews.
  - Samples: every note has 4 to 6 cards; each cites a real paragraph; nursing cards have 4 different choices including the answer.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement** with `db.version(2)` and an upgrade step. Write about 25 cards per sample vault by hand, original text, answered by the cited paragraph.
- [ ] **Step 4: Run, expect PASS. Step 5: Commit** `feat: store cards and reviews, and add sample cards`

### Task 3: The AI writes cards

**Files:** Create `api/cards.ts`, `server/prompts/cards.ts`. Modify `src/lib/schemas.ts`, `src/lib/api.ts`, `server/mock.ts`, `server/limits.ts`, `dev/apiPlugin.ts`, and the tests beside them.

**Produces:** `requestCards(body: CardsRequest): Promise<CardsDraft>`. The request holds `mode`, `examFormat`, `title` and the numbered paragraphs. Each draft card holds the content fields and `paragraph: number`.

- [ ] **Step 1: Write failing tests**
  - Paragraph labels work like page labels: only ones we sent are allowed.
  - CS answers need `kind`, `question`, `answer`. Nursing answers need 4 different choices and a rationale.
  - The nursing prompt forbids doses and values that are not in the note, and asks for "what should the nurse do first" situations. The CS prompt asks for output, bug and big-O cards when the note has code.
  - A class of 20 can each build a vault with cards: `MAX_REQUESTS` becomes 600.
- [ ] **Step 2: Run, expect FAIL. Step 3: Implement. Step 4: Run, expect PASS.**
- [ ] **Step 5: Commit** `feat: ask the AI for cards about a finished note`

### Task 4: Cards during a build, and for older notes

**Files:** Create `src/features/add-notes/makeCards.ts` and its test. Modify `buildVault.ts`, `BuildPage.tsx`, `NotePage.tsx`.

**Produces:** `makeCards(note: Note): Promise<void>`

- [ ] **Step 1: Write failing tests**
  - A build saves cards after each note. A failed card request keeps the note and does not mark the topic failed.
  - Choices are shuffled: over 40 cards, the answer is not always in the same place.
  - Duplicate questions within a note are dropped.
  - A note without cards shows "Make cards"; while waiting it says so; a failure shows the reason and the button again.
  - The build page shows "6 cards" beside a finished note.
- [ ] **Step 2: Run, expect FAIL. Step 3: Implement. Step 4: Run, expect PASS.**
- [ ] **Step 5: Commit** `feat: make cards for new and older notes`

### Task 5: The review page

**Files:** Create `src/features/review/ReviewPage.tsx`, `CardView.tsx`, `review.css`, `ReviewPage.test.tsx`. Modify `src/App.tsx`.

**Routes:** `/review` (everything due, new-card limit applies) and `/review/:noteId` (that note's due cards, no limit).

- [ ] **Step 1: Write failing tests**
  - Show answer reveals the answer and three buttons, each saying when the card returns.
  - Nursing: tapping the right choice offers Hard and Good; a wrong one shows "Not quite", marks the right choice in words and color, shows the rationale, and counts as Again.
  - Two quick taps on Good save one review.
  - Keyboard only: focus moves to the new card's question; 1, 2, 3 rate; 1 to 4 pick a choice. The keys work only while focus is inside the card.
  - Nothing due: says when the next card is due and links to the vault.
  - The finish page lists the topics reviewed and which had misses.
- [ ] **Step 2: Run, expect FAIL. Step 3: Implement. Step 4: Run, expect PASS.**
- [ ] **Step 5: Commit** `feat: review cards`

### Task 6: Why you missed it, and Show me where

**Files:** Create `src/features/review/MissedCard.tsx` and its test. Modify `NotePage.tsx`, `NoteText.tsx`, `note.css`.

**Address:** `/note/:noteId?card=:cardId`

- [ ] **Step 1: Write failing tests**
  - After Again, three reasons appear. Choosing one saves it on that review.
  - Misread and Didn't know make "Show me where" the main button. Careless makes it "Next card".
  - The note opens with the cited paragraph highlighted, scrolled into view and focused, labelled "This answers: <question>", with "Back to review".
  - Back to review continues with the next card, and the missed one is last.
  - An unknown card in the address opens the note as normal.
- [ ] **Step 2: Run, expect FAIL. Step 3: Implement**, respecting reduced motion when scrolling. **Step 4: Run, expect PASS.**
- [ ] **Step 5: Commit** `feat: ask why a card was missed and show the paragraph that answers it`

### Task 7: Ways in

**Files:** Modify `HomePage.tsx`, `Sidebar.tsx`, `NotePage.tsx`, and their tests.

- [ ] **Step 1: Write failing tests**
  - Home's main button is "Review 12 cards" when cards are due, with "Add notes" second. With none due, "Add notes" is main again.
  - The sidebar shows "Review (12)". The number is the length of `reviewQueue`, so it matches the session.
  - A note ends with its card count and "Review these cards", above "Next topic".
- [ ] **Step 2: Run, expect FAIL. Step 3: Implement. Step 4: Run, expect PASS.**
- [ ] **Step 5: Commit** `feat: put reviewing one tap away`

### Task 8: Check it for real

- [ ] Browser test at laptop and phone sizes: open a sample, miss a card, choose a reason, Show me where, go back, finish.
- [ ] Look at screenshots of every state at 375 and 1440 px, and check text contrast.
- [ ] Real AI: the nursing sample and 20 textbook pages. Read 30 cards by hand. Pass: at least 27 are answered by their cited paragraph, and no nursing card adds a value that isn't in the note. If not, fix the prompt and repeat.
- [ ] Review of the whole branch, `docs/decisions.md`, `docs/design.md` sections 4 to 7, README.
- [ ] Pull request, then test its private preview before it goes live.
