# Features

Where to look when someone reports a bug. Each screen: how to reach it, what to click,
and the main files. Addresses follow `/#`. Files are in `src/features/` unless they start with `src/`.
On a phone, open **Menu** first to see the sidebar.

To try things without AI, use the samples: `/note/sample-cs-note-4`, `/map/sample-cs`,
`/note/sample-nursing-note-4` (a nursing note with multiple-choice cards).
`npm run look` clicks through the screens marked * and saves pictures in `look/`.

## Home * `/`
- **Reach:** open the site, or sidebar > Your vault. Unknown addresses land here too.
- **Click:** Review N cards, Add notes, Start with (first topic), any topic title,
  Review this subject, Add (or Change) exam date, Finish N topics (if a build stopped), Delete subject > Yes, delete.
- **Shows:** weakest topics, then each subject's topics in study order.
- **Files:** `home/HomePage.tsx`, `home/ExamDate.tsx`, `map/WeakTopics.tsx`

## Add notes * `/add`
- **Reach:** sidebar > Add notes, or the button on Home.
- **Click:** Choose files or drop them (PDF, .pptx), or Paste text instead > Tidy my notes >
  Add this text. Pages that are pictures offer to be read. Then pick a subject and Course, set the exam date if wanted,
  tick the permission box, and press Build my vault.
- **Notes:** what was typed stays while visiting other pages, but not after a refresh.
  Pick from Google Drive is hidden until its keys are set.
- **Files:** `add-notes/AddNotesPage.tsx`, `SourcePicker.tsx`, `PasteBox.tsx`,
  `PicturePages.tsx`, `formStore.ts`, `src/lib/extract/` (reading files)

## Build progress `/build/:subjectId`
- **Reach:** opens after Build my vault, or Home > Finish N topics.
- **Click:** a finished topic, Retry on a failed one.
- **Files:** `add-notes/BuildPage.tsx`, `buildVault.ts` (notes), `makeCards.ts` (cards)

## Note * `/note/:noteId`
- **Reach:** any topic title on Home, in the sidebar or on the map.
- **Click:**
  - Read to me: a bar with Back, Pause, Next, Stop, Speed and Voice (`reading/`)
  - The buttons beside a paragraph: read from here, explain simpler in simple English, Taglish
    or Bisaya (`simplify/`), edit (`note/EditParagraph.tsx`)
  - Edit beside the summary or key terms (`note/EditNoteParts.tsx`)
  - Check what you remember > Check my facts (`note/CheckMemory.tsx`)
  - Review these N cards; See all N cards > Edit card or Delete card (`note/NoteCards.tsx`, `cards/`)
  - Next topic
- **Files:** `note/NotePage.tsx`, `NoteRow.tsx`, `NoteText.tsx`

## Review * `/review`, or `/review/:noteId` for one note, `/review/subject/:subjectId` for one subject
- **Reach:** sidebar > Review, Review N cards on Home, Review these on a note or
  the map, or Review this subject on Home or the map.
- **Click:** Show answer (Space), then Again, Hard or Good. A card with choices is answered
  by picking one (1 to 4).
- **After a miss:** pick why, then Show me where opens the note at the answering paragraph
  * (`/note/:noteId?card=…`), and Back to review returns. Explain my mistake asks the AI.
- **With an exam date:** the ratings show the real gap, and "done" if the card won't come back
  before the exam.
- **At the end:** what was reviewed, and when cards come back.
- **Files:** `review/ReviewPage.tsx`, `CardView.tsx`, `WhyMissed.tsx`, `ReviewDone.tsx`,
  `note/AnswerParagraph.tsx`, `src/lib/schedule.ts` (dates and exam plan)

## Map * `/map`, or `/map/:subjectId`
- **Reach:** sidebar > Map.
- **Click:** a subject name to switch, a bubble to open its note, Review these for the weakest
  topic. A topic has no score until it has 3 answers.
- **Files:** `map/MapPage.tsx`, `TopicMap.tsx`, `NextToReview.tsx`, `src/lib/score.ts`

## Backup and export * `/export`
- **Reach:** sidebar > Backup and export, or the reminder on Home (7 days after the last backup,
  if the student's own notes changed).
- **Backup:** Download backup (.json). Choose a backup file shows what is in it. For a subject that
  differs, pick Keep what's here or Use the backup, then Restore.
- **Export:** What to export, then Download vault (Obsidian .zip) or Download deck (Anki .txt).
- **Files:** `export/ExportPage.tsx`, `ExportChoice.tsx`, `RestorePart.tsx`, `RestorePlan.tsx`,
  `src/lib/backup.ts` (file and checks), `src/data/backup.ts` (reading and saving), `src/lib/export/`

## Settings * `/settings`
- **Reach:** sidebar > Settings.
- **Click:** a Bigger AI choice (None turns it off), Test connection, and Download or Delete
  for the small AI on this device.
- **Files:** `settings/SettingsPage.tsx`, `BiggerAi.tsx`, `BrowserAi.tsx`, `src/lib/ai/`

## On every screen
- **Sidebar and phone menu:** `shell/Shell.tsx`, `Sidebar.tsx`. Page addresses: `src/App.tsx`.
- **Display** (in the sidebar): Easier to read, Text size. `reading/DisplaySettings.tsx`
- **Saved data:** all in this browser, through `src/data/`.
