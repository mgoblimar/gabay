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
- Explains your mistake by comparing your wrong answer with your note
- Checks what you remember: write facts from memory, even in Taglish, and Gabay shows the
  line in your note that disagrees
- Maps your weak topics, so you know what to study next
- Reads notes aloud, with a display that is easier to read
- Explains a paragraph in simple English, Taglish or Bisaya
- Tidies rough pasted notes, and leaves a part alone if the AI may have changed a fact
- Exports to Obsidian and Anki

It has modes for Computer Science and Nursing. There is no account, and notes are stored
only in the browser. When you use an AI feature, the text it needs goes to the AI you chose.

You choose that AI: ours, Ollama or LM Studio on your own computer, your own server, or
none. A small model can also run inside the browser for the small jobs, so that text
never leaves your device. Reviews, the map and exports work with no AI at all.

## How we built it

React and TypeScript, with notes stored in the browser's own database. By default, small
server routes on Vercel send text to Gemma 4, an open model we run on Modal. The browser
model is Qwen3.5, which runs with wllama. Every AI feature goes through one function, so
every model gets the same checks: its answer must fit a fixed shape before we use it.

Claude Code helped write the code, tests and design. Inside the app, the
notes, cards and explanations come from the AI the student chose, which is Gemma by default.

## Challenges we ran into

- The AI sometimes cited a page number printed in the book instead of the real page. We
  gave every page a label, and the AI can only choose from those labels.
- It could skip a whole chapter. Gabay now checks which pages were left out and asks again.
- Our first prompt for finding mistakes was useless on small models: it called every
  correct sentence wrong. Now the AI checks one fact at a time and must quote the note.
  Our code looks for that quote, and a second question must agree. If not, Gabay says it
  is not sure.
- The small browser model still missed too many mistakes, so Gabay only checks facts with
  a bigger AI, and says so.
- The browser model used more memory with every answer until Chrome closed the page. It
  now restarts after every 8 answers.
- Nursing cards are hard. Some wrong choices could also be defended, so we say clearly
  that they are for study only. This is not solved yet.

## Accomplishments that we're proud of

A missed card leads to the exact paragraph that answers it.

We tested the fact check on 64 sentences we wrote about the sample notes, 24 of them in
Taglish or Bisaya. With Gemma 4 it judged all 64 correctly. That is a small test, so the
app still says "may not match" and shows the note's own line. [Add the part you are most
proud of.]

## What we learned

[Your own words. For example: what surprised you about checking AI answers.]

## What's next for Gabay

- Better nursing cards, checked by nursing students
- Working fully offline, like Obsidian and Anki
- Checking facts against trusted sources online
- Reading photos of handwritten notes
- Study vaults shared by a class

## Built with

react, typescript, vite, dexie, vercel, modal, gemma, qwen, wllama, ollama, playwright
