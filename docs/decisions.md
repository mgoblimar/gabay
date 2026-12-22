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
Pages from all files are numbered 1, 2, 3 and so on. The AI returns one number
and our code looks up the file and page. Asking it for a file name and a page
gives it two chances to be wrong.

## Gemma 4 on Modal writes the notes
Gemma is an open model, so we run it ourselves on a rented GPU instead of sending
course text to an AI company's own service. The compressed 26B version is meant to
fit a 48 GB GPU, which costs less than the 80 GB one the full version needs. The
trade-off: the server sleeps when idle, so the first build after a quiet period
waits for it to wake. `server/ai.ts` uses a common request format, so moving to
another provider only changes environment variables.

## AI answers are checked twice
The AI server is told to follow a JSON schema, and our code checks the answer again
before using it. A wrong shape gets one more try, then a clear error. The schema can
prove a page number is a number, but not that the page exists, so our code checks that.

## Two kinds of AI request per vault
One request lists the topics, then one request per topic writes its note. Each is
short, progress is visible, and one failure costs one note instead of the vault.

## Uploaded text can't give the AI orders
Pages are wrapped in numbered blocks and the AI is told to treat them as material.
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
