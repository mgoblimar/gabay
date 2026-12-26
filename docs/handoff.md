# Handoff for the next session

Updated 2026-12-26. Read this first, then `docs/decisions.md` (why things are the way
they are) and `docs/design.md` (look and wording). `README.md` has setup.

## The goal
Gabay turns a student's lecture files into linked notes, flashcards and a map of weak
topics. It is a solo entry for Cosmo Hacks (Devpost, College division).
**Due January 19, 2027, 6 AM Manila time.** Judge every change by one question: does it
help a tired student the week before an exam?

The owner's rules are in `CLAUDE.md`. Every screen, and how to reach it, is in `FEATURES.md`.

## State
- Live: everything up to hole 6 (`f7c7986`). Run `git log origin/main..` to see what is not pushed.
- 700 unit tests and 48 browser tests passed after hole 6.
- The hosted AI (Gemma 4 on Modal, `ai-server/gemma.py`) sleeps after 3 idle minutes and
  takes about 3 minutes to wake.
- Demo file: `private/demo/Searching and Sorting.pdf` (`private/` is not in git).

## Commands
```
npm run check      # typecheck, lint and unit tests side by side
npm run look       # clicks through the app and saves pictures in look/
npm run e2e        # also builds, and tests with the live site's security headers
npm run dev
```
Useful scripts in `private/bench/`: `build-demo.mjs` (builds the demo PDF on the live
site, **uses credits**), `codecheck-demo.mjs`, `ocrreal.mjs`, `messy.ts`, `holes.mjs`.

## Where things are
| Part | Files |
|---|---|
| Reading files | `src/lib/extract/` (`pdf.ts`, `pdfText.ts`, `pptx.ts`, `readPictures.ts`) |
| Add notes and build | `src/features/add-notes/` (`buildVault.ts`, `makeCards.ts`, `PicturePages.tsx`) |
| AI jobs and prompts | `src/lib/ai/` (`jobs.ts`, `prompts/`) |
| Storage | `src/data/db.ts` (all reads and writes) |
| Corrections | `src/features/editing/`, `src/features/cards/`, `src/lib/cardDraft.ts` |
| The kept form | `src/features/add-notes/formStore.ts`, `picturesBeingRead.ts` |
| Review dates and scores | `src/lib/schedule.ts`, `src/lib/score.ts` |

## Holes, most important first
"Seen" means it was checked in the running app or the code on 2026-12-25.

### Fix before submitting
1. **Done (2026-12-25): a wrong note or card can be corrected.** Paragraphs, the summary, key
   terms and cards can be edited, and cards deleted, from the note and during review.
   Exports use the new text. A card deleted here stays in Anki if it was imported before.
2. **Done (2026-12-26): Gabay plans around the exam.** A subject can have an exam date (Add
   notes, or Home). No card is planned for exam day or later, new cards are spread over
   the days left, and "Review this subject" is on Home and the map. After the exam its
   cards leave the daily review. See "The exam date bends the schedule" in `decisions.md`.
3. **Done (2026-12-26): backup and restore.** "Backup and export" saves everything in one
   .json file and restores it, review dates included. A subject that differs is only replaced
   if the student picks the backup. Home reminds after 7 days if something changed. Reviews
   made on two devices are not merged. A change to what is stored also needs a change in
   `src/lib/backup.ts`, or it is missing from backups.
4. **Done (2026-12-25): the Add notes form survives moving between pages.** Files and
   pictures go on being read meanwhile. A refresh or a closed tab still empties it.
5. **Done (2026-12-25): clearer scores.** A label says "Weak: 0% Good", a topic gets a score
   after 3 answers, and on a new card Hard means 1 day and Good 2 days (then 4, 8).
   The demo needs 3 answers in a topic before the map shows it.
6. **Done (2026-12-26): "Other course".** Question-and-answer cards for any subject, tested
   on statistics, biology and history text (`private/other/`, results in `decisions.md`).
   Left out: multiple choice, and changing the course of a subject that already exists.

### Fix after those
7. **Pages with a title and a picture are not flagged.** Only pages with no text at all
   are. Two of the real decks tested had 5 and 26 pages with under 60 characters.
8. **Code read from a picture loses its indentation**, so Python breaks. `pdfText.ts`
   solves this for normal PDFs by position. Tesseract also gives each word's position.
9. **Repeated footers are kept.** In one textbook deck they were 18% of all text, which
   uses up the 150,000 character limit. Drop lines that repeat on most pages.
10. **Speaker notes and SmartArt in PowerPoint are skipped.** One deck had about 1,500
    characters of speaker notes.
11. **Dropped cards are not replaced.** The Binary Search note got 2 cards in the demo
    build. The new check in `printsNothing.ts` may be why, but this is not confirmed.
    Consider asking once more when fewer than 4 are left.
12. **Links push the AI to compare things badly.** The wrong claim in hole 1 was in a
    sentence written around a link. See `linkRule` in `prompts/note.ts`. Measure first.
13. **The list of unused pages is only on the build screen**, which nothing links to later.
14. **Sample cards mix into the daily review** once the student's own new cards run out.
15. **A first visitor isn't told what Gabay does.** Home says "Your vault" and lists the
    samples. One sentence and a clear first step would help judges too.
16. **"Check what you remember" leads nowhere.** Wrong facts don't affect the map or
    make a card.
17. **The form is long.** "Link to original" is shown for every file. It could be folded.

### Before recording and submitting
- `docs/submission/devpost.md`: fill in the [bracketed] parts, and check the line "64
  sentences we wrote" (Claude wrote them). It doesn't mention picture reading yet.
- `docs/submission/code-walkthrough.md` doesn't cover the newest features.
- A judge may arrive while the AI sleeps and wait 3 minutes. Decide whether to keep it
  awake during judging (it costs credits) or to say so on the first screen. Also check
  that credits last until judging ends.
- Read the notes shown in the video first. Each build is a little different.

## Not tested
- Real students. **This matters most.** Ask 2 or 3 classmates to use it for 10 minutes
  with their own files while you watch and say nothing.
- Safari, Firefox, a real phone, and picture reading on a phone with little memory.
- A screen reader, and an automatic accessibility check.
- Making notes from picture text with the hosted AI. Only the reading was tested.
- Google Drive sign-in, "My own server", and Adaption as the host.

## The bar
The owner does not want the bare minimum. "It works in the demo" is not enough. Gabay is
ready when a student could rely on it for a real exam week:
- They can fix anything the AI got wrong.
- They never lose files, notes or review dates.
- It plans reviews around their exam date.
- Every score and message means what it seems to mean.
- Classmates finish the whole path, from file to first review, without help.
- It has been used on a real phone and in Safari and Firefox.

More features don't raise the bar. Making these true does.

## Order of work
The dates are proposed targets, not promises.
1. **Trust:** holes 1, 4 and 5. Done.
2. **The exam promise:** holes 2 and 3 are done. Next, hole 6. Aim to have 1 and 2 done by January 4.
3. **Watch 2 or 3 classmates** use it with their own files. Fix what stops them first.
4. **Better notes and a better first visit:** holes 7 to 17, ordered by what the
   classmates struggled with. Measure prompt changes before keeping them.
5. **Stop adding features on January 12.** Then test phones and browsers, record the
   video, finish Devpost, and submit by January 17, two days early.

For each hole: agree on the behaviour with the owner, write a failing test, fix it, look
at it at 375 px and 1440 px, run every test, and commit. Then ask before pushing.
