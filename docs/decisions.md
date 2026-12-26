# Decisions

Short answers to "why did you do it this way?"

## Pages use a # in their address
A page address looks like `/#/note/123`. The part after `#` never reaches the
server, so refreshing any page works without server rules. The alternative,
clean addresses, needs a rewrite rule that must not catch `/api`.

## Highlighter colors carry meaning
Blue is a link, yellow the source paragraph, pink weak, green strong. The app is
about finding the right paragraph again, which is what a highlighter is for.
Color is always paired with text or a line, never used alone.

## A note's title is its identity for links
`[[Stacks]]` finds a note by title, as Obsidian does. So titles are cleaned and
made unique once, before any note is written. Links are read from the text each
time and never stored separately, so the note, the map and the export always agree.

## The AI cites one number per paragraph
Pages from all files are numbered 1, 2, 3 and so on. The AI returns one label, like
`c3`, and our code looks up the file and page. Asking it for a file name and a page
gives it two chances to be wrong.

## Gemma 4 on Modal writes the notes
Gemma is an open model, so we run it ourselves on a rented GPU instead of sending
course text to an AI company's own service. The compressed 26B version fits a
48 GB GPU, which costs less than the 80 GB one the full version needs. The
trade-off: the server sleeps when idle, so the first build after a quiet period
waits for it to wake. `server/ai.ts` uses a common request format, so moving to
another provider only changes environment variables.

## AI answers are checked twice
The AI server is told to follow a JSON schema, and our code checks the answer again
before using it. A wrong shape gets one more try with more variety, then a clear error. The schema
lists the labels of the pages we sent, so the AI can't cite a page that isn't there.

## Two kinds of AI request per vault
The first lists topics, one request per 20 or so pages. The second writes one note
per topic. Each is short, progress is visible, and one failure costs one note
instead of the vault.

## Uploaded text can't give the AI orders
Pages are wrapped in labelled blocks and the AI is told to treat them as material.
That lowers the risk but can't remove it, so the AI has no tools and its answer is
only ever shown as text.

## Notes live in the student's browser
IndexedDB is a database built into every browser. It means no accounts, nothing to
sign up for, and no student notes on our server. The cost is that notes don't follow
you to another device, which is one reason the Obsidian export matters.

## Unfinished topics are saved too
As soon as the topics are known, each one is stored as "waiting". When its note is
written, the two swap in a single database step. Closing the tab halfway loses
nothing that was finished, and the rest can be continued.

## Every screen has one obvious next step
Home offers "Start with" the most important topic, and every note ends with "Next
topic", in the same order as the list. Key terms stay beside the text on wide
screens so you can check a word without losing your place. Page references moved from
the margin to under their paragraph to make room. We compared layouts on Mobbin
(Matter for reading, Uxcel and Circle for where to start) and borrowed ideas about
structure only. The colors, type and highlighter look are our own.

## Files are read in the browser
Gabay takes the text out of a PDF or .pptx on the student's own device and sends only
that text to the AI. Uploads never sit on our server, and big files don't hit its size
limits. The cost: scans have no text to read, so Gabay says so instead of guessing.

## A build has its own page
Building happens in the browser tab, three notes at a time, and its progress has its
own address. A student can read finished notes, refresh or come back tomorrow, then
press "Finish 2 topics". The alternative, building on a server, would need accounts
and would store course text there.

## Leaving the form does not lose a build
Finding the topics takes a while and nothing is saved until it ends. If a student
opens another page meanwhile, a line at the top says how it is going. If it fails,
"Try again" uses the same files. Closing the tab at that point asks first.

## The browser is asked to keep the notes
Browsers may clear stored data when space runs low, and Safari can after seven days
without a visit. After the first build Gabay asks for storage that stays. The browser
can refuse, so Home reminds the student to download a backup.

## A backup is restored by whole subjects
A subject that is different here and in the file is either kept or replaced. Merging two
review histories is easy to get subtly wrong, and a wrong review date is hard to notice.
The side reviewed last is picked first, and nothing changes until Restore is pressed.

The file is checked completely before any of it is used, and saved in one step, so a
damaged file or a full disk changes nothing. Gabay also reads each backup back before
handing it out. AI keys are left out, because students may share or upload the file.

## The live site may only load from a short list
`vercel.json` tells browsers to run scripts and send data only to our own address and
to the few Google addresses the Drive button needs. Injected code from anywhere else
is refused. A browser test opens the real
build with these headers, because `npm run dev` doesn't use them.

## The form says what is missing
"Build my vault" stays off until the form is complete, and the line under it lists
what is left. The course has no default, because a wrong guess would shape every note.
The one-page layout with a file list, a size total and a tip about selectable text
follows Chatbase; the status for each topic follows Fireflies (both seen on Mobbin).

## What a fresh review changed
A second reviewer read all of Phase 1 before release. Each fix started with a failing
test:
- Code inside a sentence, like `grid[[0]]`, was mistaken for a link. It is now kept
  and shown as code.
- Two builds into one subject could make two notes with one title. Titles are now made
  unique in the same step that saves them.
- Older iPhones could not build a vault, because they lack one newer browser function.
- One build now takes 150,000 characters, down from 200,000, so number-heavy text fits
  the AI. If it still doesn't fit, the message says to use fewer pages.
- The visitor limit now has room for a class sharing one school network, and waiting
  for the AI to start no longer counts.

## What the first tests with the real AI changed
Practice answers can't show how a real AI misbehaves. Running Gemma did:
- **It cited the wrong pages.** A textbook prints its own page numbers. Our page 1 had
  "31" on it, and Gemma cited page 31, so notes pointed to the wrong place or lost
  their pages. Pages are now labelled `c1`, `c2` and so on, and the AI server refuses
  any label we didn't send.
- **A long file was barely read.** Given 93 textbook pages at once, it returned one
  topic about the first two. Long files are now read in parts of about 20 pages, and
  each part is told which topics already exist.
- **Chapters could go missing without a word.** Our code now finds pages no topic
  covers and asks once more about those. Topics with the same title are merged, and
  the number of topics is limited by how much text there is.
- **Notes wandered.** A note on medication safety began with shortness of breath,
  because both were on one pasted page. Each note is now told to leave out what
  belongs to other topics.
- **An answer could get stuck.** Gemma sometimes missed a closing quotation mark and
  wrote spaces, or started LaTeX math and repeated one symbol, until it ran out. It is
  now told to use curly quotes and plain-text math. Answers are capped at 4,000 tokens
  (a normal note is about 1,000), and a second try varies more. In a replay of the note
  that failed, stuck answers fell from 5 in 6 to 1 in 6, and the second try saved that one.
- **Writing was slow.** We had skipped a speed-up to start faster. With it on, the
  same test note took 6.6 seconds instead of 33. Waking up still took under 4 minutes.
- **Some habits ignore instructions.** Gemma repeats links and adds page labels like
  "(c1)" even when told not to, so our code removes them.

## How we checked the Bisaya
Three checks, before any student sees it:
1. **Against people.** Gemma translated 60 sentences from FLORES-200, which also has
   translations by professionals. The overlap score (chrF++, 0 to 100) was 60.3 for
   Cebuano and 60.9 for Tagalog. Real Tagalog scored as if it were Cebuano gets 35.7,
   so Gemma is not just writing Tagalog.
2. **Against a dictionary.** A script looked up each word in John Wolff's *A Dictionary
   of Cebuano Visayan* (Project Gutenberg 40074) and flagged Tagalog ones. It flags 2%
   of the words in text written by people, and 2% in Gemma's.
3. **Translated back.** Each study paragraph was turned back into English and compared.

They are not enough: a sentence can pass all three and still sound odd to a speaker.
So a Bisaya speaker has the last word, and the app will say the text is AI-made.

## Cards get their own AI request
The note is written and saved first, and a second request turns its paragraphs into
cards. The AI can then only point to paragraphs that exist, which "Show me where"
depends on. If cards fail, the note is safe and its page offers "Make cards". The
cost is one more short request per topic.

## A review has no session to lose
There is no saved "session". The next card is always worked out from the cards'
due dates: older cards first, then new ones in study order, then the ones missed
today. So a refresh, or a visit to a note through "Show me where", loses nothing.
The finish page is worked out from today's reviews in the same way.

## At most 20 new cards a day
A 90-page upload makes over 200 cards. Seeing "Review 276 cards" on the first day
makes people quit. Reviewing from inside a note ignores the limit, because there the
student asked for exactly those cards.

## The exam date bends the schedule, but is never saved into it
Doubling gaps can put a card's next review after the exam. With an exam date, such a card
comes back once in the last 3 days before it instead, spread over those days so they
don't all land on the last night. This is worked out from the card's saved dates each
time, so moving or removing the exam date loses nothing.

New cards are spread evenly and end 2 days before the exam. This number replaces the
limit of 20, and may be higher: a late start means big days, and we show the real number
instead of hiding cards. After the exam the subject leaves the daily review until it
gets a new date, because the next exam's cards matter more.

## Gaps are calendar days
A card due "tomorrow" is due when the date changes where the student is, not 24 hours
later. Studying at 11 PM and again at 8 AM works, and clock changes don't matter.

## Nursing cards grade themselves
Tapping a wrong choice counts as Again without asking. A right choice still asks
Hard or Good, because it may have been a guess. The AI gives the answer and three
wrong choices separately and our code mixes them, because an AI tends to put the
right one first.

## A miss leads somewhere
Misread and Didn't know point to the paragraph; Careless points to the next card. The
reason is optional. The layout borrows four ideas seen on Mobbin: the next step stays
at the bottom (Speechify), the explanation sits with the right choice (Nibble), missed
cards return at the end (Uxcel), and the last page lists topics, not points (Codecademy).

## Known limit: nursing cards are not checked yet
Read by hand, 81 of 82 cards the AI wrote point to a paragraph that answers them. But
some nursing cards have a wrong choice that is also defensible, and one gave a poor
answer for an unclear dose order. A stricter prompt and a second AI pass did not
reliably catch these, so we left both out. The sample
cards were written with Claude Code, not by Gemma.
Until this is solved, AI-written nursing cards need to be checked against the class material.

## Google Drive gives us only the picked files
"Pick from Google Drive" uses Google's own sign-in and file window. We ask only for
the `drive.file` permission, which covers the files a student picks and nothing else
in their Drive. The file goes from Google to the browser, never to our server. The
access token stays in memory and is not saved. The button stays hidden until the
three Google settings exist, so the app works without them.
This is also why the live site may load scripts and frames from Google, and why
inline styles are allowed: Google's sign-in script adds its own. Links to other sites
pass on Gabay's address, but never which note was open, because Google checks that
address. When Drive is set up, Google's scripts load with the Add notes page, since
browsers block a sign-in window that opens too long after the click.

## Explain simpler never replaces the note
The simpler text appears under the original paragraph, labelled as written by AI, so
a student can compare. Each version is saved in the browser and is not asked for
twice. A rewrite may only use numbers that are in the original paragraph. If it adds
another one, the AI is asked once more, because a changed dose in a nursing note is
dangerous. `n²` and `n^2`, or "two" and "2", count as the
same number. The check can't see a wrong word, a missing number or two swapped ones,
so the note's own text always stays above it.

## Exported cards keep their id
Each Anki row carries our card id as Anki's own id (GUID). A second import then
updates a card and keeps its schedule, even if the question changed. We tested this
with Anki's own import code: 45 sample cards went in, a second import added none, and
an edited card was updated in place.

## Exported links stay readable
Links in the Obsidian vault stay plain, like `[[Stacks]]`. They get a folder path only
when two topics share a name. Each paragraph has a short block id, such as `p2`, so a
card's "Show me where" opens the right paragraph in Obsidian too.

## The map never moves
The layout is worked out before anything is drawn, and the notes are sorted first. So
the same vault gives the same map at the same width, and only the colors change as
scores change. A phone gets a taller map, not smaller text. Screen readers skip the
drawing, because the list beside it says the same things in order.

## "Review these" never opens an empty review
It picks the weakest topic that has cards for today. If no weak topic has any, the
button offers to read the weakest note again instead.

## The word being read is marked with ink
Highlighter colors say something about the content: yellow means "this answers your
card". So the sentence being read is underlined and the word is white on ink, like the
open page in the menu. Some voices don't report words. Then only the line shows.

## Pause repeats the sentence
On Android, the browser's own pause ends the speech. So we stop the voice and later
start the same sentence again. That is one rule everywhere. Sentences are also kept
short, because some of Chrome's online voices are reported to go silent on long ones.

## Voices on the device come first
An online voice sends the note's text to the company that made the voice. So Gabay
starts with a voice on the device when there is one, and labels the online ones.

## The display choice is not in the database
It must be known before the first page is drawn, and the database answers too late.
So it is in localStorage, a small storage the browser can read at once.

## One function for every AI job
Each job has a prompt, a shape for the answer, and a size. "Explain my mistake"
and "Tidy my notes" are small. Notes, cards and Taglish are big. Small jobs run in the browser when that model
is on. Big ones go to the bigger AI in Settings, and the app says so if there is none.

## Two browser models, and the bigger one is the default
Both run on the processor with wllama. Measured in Chrome with 8 threads (Ryzen 7 4800H):

| Model | Download | Start | Writes |
|---|---|---|---|
| Qwen3.5 2B | 1.28 GB | 2 to 3 s | 11 to 14 words or word parts a second |
| Qwen3.5 0.8B | 0.53 GB | 2 to 5 s | 10 to 32 |

The graphics card did not make writing faster, so we don't use it. The 0.8B model once
told a student the reverse of the note, so Settings warns about it. The right answer
from the card always stays on screen above the AI's text.

The download can be cancelled and carries on later. If the browser clears the file,
Gabay asks before it downloads again. Safari would need code from another site, so
the browser model is not offered a way to run there.

Every answer leaves 20 to 40 MB behind in the tab, and only a restart gives it back.
Chrome closed the page during long tests. So the model restarts after every 8 answers,
which takes a few seconds.

## A header that allows more threads
Chrome only gives a page several threads when it is isolated. The usual headers for
that break Google's sign-in window. `Document-Isolation-Policy` does not, but only
Chrome and Edge know it. Other browsers use one thread, which is about 3 times slower.

## "Explain my mistake" needs the student's answer
Without it, the small model only repeated the right answer. So a card without choices
asks what the student answered. The explanation may not contain a number that is not on
the card or in the note.

## "Tidy my notes" asks the AI for little
When we asked the 2B model for nice full sentences, it added facts, turned Taglish into
English and changed the meaning of a nursing note. So it only fixes typos and puts each
fact on its own line. Plain code writes out sure shorthand, such as "w/" and "b4".

An answer is refused if a number, a "not" or a longer word is missing, or if too much is
new. That part then stays as the student wrote it. Text that looks like code never goes
to the AI. The check can't see two swapped facts or a lost short word, so the student
sees both versions and adds the text themselves.

## "Check what you remember" is only for the bigger AI
We tested 40 sentences about the sample notes: 18 wrong, 18 right, and 4 about things
the note does not mention.

| Model | Mistakes found | Right sentences called wrong |
|---|---|---|
| Gemma 4 26B, our server | 18 of 18 | 0 of 18 |
| Gemma 3 4B, Ollama, two looks | 13 of 18 | 1 of 18 |
| Qwen3.5 2B, in the browser | 11 of 18 | 2 of 18 |

The first two rows were measured with the finished feature, the 2B row with one of its
two questions before it was built in. Our server's model also got 20 Taglish and 4
Bisaya sentences right, in 1 to 3 seconds each. We wrote all the sentences ourselves
about the sample notes, so real notes may score lower.

Telling a student that a right answer is wrong does the most harm. So the AI checks one
fact at a time and must quote the note. Plain code looks for that quote in the note. If
it is there, a second, differently worded question must agree. Otherwise the app says
that the AI is not sure. It never says "correct", only "No difference found".

## Code in a PDF gets its spaces back
A PDF stores where a line of code starts on the page, not the spaces in front of it. Our
first reader lost them, and Python code without them does not run. Now we divide the
distance from the left edge of the code by the width of one letter. This is only done for
fonts whose letters are all equally wide. Word doesn't mark those fonts, so we measure
them. Tested with PDFs from Chrome, Word and PowerPoint.

## Pages without a note are listed
The AI can skip a page. We ask it again only when the skipped pages hold about two full
pages of text, so a short page could disappear without a word. The finished build screen
now lists every page that no note cites. It compares the saved notes with the saved
files, so it needs no AI. Title pages show up too, because we can't tell which pages
matter to the student.

## Pictures of text are read in the browser
In seven real lecture PDFs, 104 of 241 pages had no text: screenshots, pasted slides and
handwriting. A student only found out after the build. Now the form says which pages have
no text, and can read the printed ones with Tesseract. It is free, runs in the browser
and is served from our own site, so the file never leaves the computer.
Tesseract scores each line. Lines under 75 out of 100 are dropped, and so is a page that
is mostly such lines. Without this, handwriting became nonsense. One 49-page lecture went
from 24 readable pages to 47. All 18 handwritten pages in another were left out, as they
should be. Numbers in tables can still be wrong, so the student is told to check them.

## A mistake is fixed where the student sees it
A paragraph, the summary, the key terms and a card can each be changed in place. One
big "Edit note" page would take the student away from what they were reading. After a
paragraph is corrected, Gabay shows the cards made from it, because they may repeat the
mistake. Card buttons appear only once the answer is visible.
An edited card keeps its review date. Deleting one also deletes its past answers, so a
bad card doesn't lower the topic's score. If a student picked the right choice and the
card was wrong, correcting the card takes the miss back.

## The Add notes form is kept outside the page
Files, typed text and text read from pictures live next to React, not in the page. So a
visit to Settings loses nothing, and files go on being read meanwhile. It is not saved in
the database: a refresh or a closed tab empties it. Once a build starts, the form is
empty again, so the same files aren't built twice. The permission tick belongs to one AI.
If the student chooses another in Settings, Gabay asks again.

## A score says its verdict first, and waits for three answers
"0% weak" could be read as "not weak". Now it says "Weak: 0% Good". Good is the name of
the button, so the number means what it says. "0% right" would be untrue for a student
who answered Hard. One or two answers say more about luck than about the topic, so a
topic shows "Score after 2 more answers" until the third.
On a new card, Hard and Good both meant tomorrow. Now Good on a new card means 2 days, so
the three buttons always give three different days.

## Other courses get questions and answers, and no new numbers
One general course, not a mode for each subject: the prompt can't be tested by hand for
twenty subjects. It has no multiple choice, because in Nursing the AI wrote wrong choices
that could be defended. A card may only use numbers that are in its note; one that doesn't
is dropped (`makeCards.ts`). In Computer Science this check would be wrong, since tracing
code gives numbers the note never had. A number in the note can still be used wrongly.

Tested on 2026-12-26 with hosted Gemma 4 and three Wikibooks chapters (statistics, biology,
history). All 69 cards, 41 and then 28, are answered by the paragraph they point to, and
none had a new number. After the first 41 the prompt changed: worked examples were almost
never asked, 4 cards used another topic's title as an ordinary word, and one sum had lost
its brackets. None of these came back in the 28. This is a small test on three subjects.
The Computer Science and Nursing prompts did not change; `courses.test.ts` keeps them so.

OpenStax books were not used: they may not be put into AI tools without written permission.
Wikibooks is CC BY-SA.
