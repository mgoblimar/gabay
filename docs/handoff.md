# Handoff for the next session

Written 2026-12-25. Read this first, then `docs/decisions.md` (why things are the way
they are) and `docs/design.md` (look and wording). `README.md` has setup.

## The goal
Gabay turns a student's lecture files into linked notes, flashcards and a map of weak
topics. It is a solo entry for Cosmo Hacks (Devpost, College division).
**Due January 19, 2027, 6 AM Manila time.** Judge every change by one question: does it
help a tired student the week before an exam?

## Rules from the owner
- Ask before every push. A push to `main` goes live on https://gabay-theta.vercel.app.
- Never put the hosted key in browser code. Hosted calls go through `api/`. Keys for
  "My own server" stay in the browser. Never print or commit `.env`.
- Ask before using hosted AI credits, and before installing anything outside the project.
- The samples, reviews, map and exports must work with no AI at all.
- Never show or commit a professor's slides. Use original text.
- Write tests first. Small commits (`feat:`, `fix:`, `docs:`), no attribution lines.
- Plain words in the app and in reports. Say what was not tested.

## State
- Live: everything up to `fb8a8eb`.
- **Committed but not pushed:** the demo script edit, the page warning and picture
  reading, and this file. Run `git log origin/main..` to see them.
- 590 unit tests and 36 browser tests passed on the picture reading commit.
- The hosted AI (Gemma 4 on Modal, `ai-server/gemma.py`) sleeps after 3 idle minutes and
  takes about 3 minutes to wake.
- Demo file: `private/demo/Searching and Sorting.pdf` (`private/` is not in git).

## Commands
```
npm test
npm run typecheck
npm run e2e        # also builds, and tests with the live site's security headers
npm run dev
```
To go faster, run `npx vitest run --shard=1/3` (2/3, 3/3) side by side, then the e2e.
Useful scripts in `private/bench/`: `build-demo.mjs` (builds the demo PDF on the live
site, **uses credits**), `codecheck-demo.mjs`, `ocrreal.mjs`, `messy.ts`, `holes.mjs`.

## Where things are
| Part | Files |
|---|---|
| Reading files | `src/lib/extract/` (`pdf.ts`, `pdfText.ts`, `pptx.ts`, `readPictures.ts`) |
| Add notes and build | `src/features/add-notes/` (`buildVault.ts`, `makeCards.ts`, `PicturePages.tsx`) |
| AI jobs and prompts | `src/lib/ai/` (`jobs.ts`, `prompts/`) |
| Storage | `src/data/db.ts` (all reads and writes) |
| Review dates and scores | `src/lib/schedule.ts`, `src/lib/score.ts` |

## Holes, most important first
"Seen" means it was checked in the running app or the code on 2026-12-25.

### Fix before submitting
1. **A wrong note or card can't be corrected.** Seen: the only delete in the app is for a
   whole subject. The AI does make mistakes. In the demo build it called insertion sort a
   "linear method". The student would keep memorizing it.
   *Done when:* a paragraph can be edited, and a card can be edited or deleted, from the
   note and during review. Export uses the edited text.
2. **Gabay doesn't know when the exam is.** Seen: `examFormat` is stored, a date is not.
   After three Good answers the next review is 4 days away, which may be after the exam.
   New cards stop at 20 a day across all subjects, and there is no way to review one
   whole subject. This is the exact case the demo opens with.
   *Done when:* a subject can have an exam date, no card is scheduled past it, the daily
   number of new cards spreads over the days left, and "Review this subject" exists.
3. **Notes can be lost, and can't move to another device.** Seen: everything is in one
   browser. Export goes to Obsidian and Anki, but nothing comes back in. Safari can clear
   a site's storage after 7 days without a visit.
   *Done when:* "Download a backup" and "Restore a backup" work, including review dates.
   Check the file with Zod, and never overwrite without asking.
4. **Leaving Add notes loses the files.** Seen: choose a PDF, open Settings, go back, and
   the form is empty. Text read from pictures is lost too.
   *Done when:* the form survives moving between pages in the same tab.
5. **The scores confuse.** Seen: a topic with nothing right shows "0% weak", which reads as
   "not weak". One Good answer gives "100% strong" and "No weak topics right now". On a
   new card, Hard and Good both say "1 day".
   *Done when:* the wording can't be misread ("0% right"), a topic needs about 3 answers
   before it gets a verdict, and Hard differs from Good on a new card.
6. **Only two courses.** Seen: a statistics or biology student must choose Computer
   Science or Nursing, which changes the cards they get.
   *Done when:* there is an "Other" course with general cards. Test its prompt on real text.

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
1. **Trust:** holes 1, 4 and 5.
2. **The exam promise:** hole 2, then holes 3 and 6. Aim to have 1 and 2 done by January 4.
3. **Watch 2 or 3 classmates** use it with their own files. Fix what stops them first.
4. **Better notes and a better first visit:** holes 7 to 17, ordered by what the
   classmates struggled with. Measure prompt changes before keeping them.
5. **Stop adding features on January 12.** Then test phones and browsers, record the
   video, finish Devpost, and submit by January 17, two days early.

For each hole: agree on the behaviour with the owner, write a failing test, fix it, look
at it at 375 px and 1440 px, run every test, and commit. Then ask before pushing.
