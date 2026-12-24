# Devpost text (draft)

Change anything that doesn't sound like you. Parts in [brackets] need your own words.
Check the character limits and required questions on the Devpost page.

**Tagline:** Your study guide that reads with you.

## Inspiration

Before an exam I collect my slides and notes, turn them into linked Obsidian notes, then
make Anki cards from them. It works, but preparing takes time I could spend studying.
Gabay does the preparing. [One sentence about a real exam week.]

"Gabay" means "guide" in Filipino.

## What it does

- Turns a PDF, a PowerPoint file or pasted text into linked notes, one per topic
- Shows the page each paragraph came from
- Makes flashcards for every note and brings them back after 1, 2, then 4 days
- Asks why you missed a card, then shows the paragraph that answers it
- Maps your weak topics, so you know what to study next
- Reads notes aloud, with a display that is easier to read
- Explains a paragraph in simple English, Taglish or Bisaya
- Exports to Obsidian and Anki

It has modes for Computer Science and Nursing. There is no account, and notes stay in
the browser.

## How we built it

React and TypeScript, with notes stored in the browser's own database. Small server
routes on Vercel send text to Gemma 4, an open model we run on Modal. Every AI answer
must fit a fixed shape, and our code checks it before using it.

Claude Code helped write the code, tests and design. Gemma writes the notes, cards and
simpler explanations inside the app.

## Challenges we ran into

- The AI sometimes cited a page number printed in the book instead of the real page. We
  gave every page a label, and the AI can only choose from those labels.
- It could skip a whole chapter. Gabay now checks which pages were left out and asks again.
- Nursing cards are hard. Some wrong choices could also be defended, so we say clearly
  that they are for study only. This is not solved yet.

## Accomplishments that we're proud of

A missed card leads to the exact paragraph that answers it. [Add the part you are most
proud of.]

## What we learned

[Your own words. For example: what surprised you about checking AI answers.]

## What's next for Gabay

- Better nursing cards, checked by nursing students
- Reading photos of handwritten notes
- Study vaults shared by a class

## Built with

react, typescript, vite, dexie, vercel, modal, gemma, playwright
