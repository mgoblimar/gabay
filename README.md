# Gabay

**Your study guide that reads with you.**

Gabay turns lecture notes and slides into a linked study vault with flashcards
inside each note. When you miss a card, it asks why and takes you back to the
paragraph that answers it.

Built for Cosmo Hacks (College division), theme "Tech for Student & Community
Life".

**Try it:** https://gabay-theta.vercel.app

## What works now

- Turn a PDF, a .pptx or pasted text into linked notes, one per topic
- Every note shows the file and page it came from
- Every note gets flashcards. Good brings a card back after 2, 4, then 8 days
- Give a subject its exam date, and every card comes back before it, with a daily number
  of new cards that fits the days left
- Miss a card and Gabay asks why, then shows the paragraph that answers it
- A map shows your weak topics, and one button reviews the weakest one
- Read to me: a note is read aloud and the current sentence is marked
- Easier to read: cream page, wider spacing and bigger text on every page
- Explain simpler: any paragraph of text in simple English, Taglish or Bisaya
- Tidy my notes: rough pasted notes become clear lines before you add them
- Explain my mistake: the AI compares your wrong answer with the note
- Check what you remember: write facts from memory, and the AI shows which ones may
  not match the note, next to the note's own line
- Choose your AI: ours, a small one inside your browser, Ollama or LM Studio, your own
  server, or none
- Back up everything in one file, and restore it on any device, review dates included
- Take everything with you as an Obsidian vault or an Anki deck
- Computer Science and Nursing modes, with a sample vault for each, and general cards for
  any other course
- Notes stay in your browser. No account needed
- Works with a keyboard and on a phone

The AI sleeps when nobody is using it, so the first build after a quiet spell can
take a few minutes to start. The sample vaults open right away.

"Pick from Google Drive" is built but stays hidden until a Google project is set up.
See [docs/google-drive.md](docs/google-drive.md).

## Run it

You need Node 22.12 or newer and, for the end-to-end tests, Google Chrome.

```sh
npm install
cp .env.example .env
npm run dev
```

It starts in mock mode, which uses fixed answers and needs no AI. To use the real
AI, deploy `ai-server/gemma.py` to your own Modal account and fill in `.env`.

```sh
npm run check       # typecheck, lint and unit tests
npm run look        # clicks through the app and saves screenshots in look/
npm run e2e         # full run in Chrome, laptop and phone sizes
```

## How it is organized

| Folder | What is in it |
|---|---|
| `src/features` | One folder per screen |
| `src/lib` | Plain logic: the card schedule, topic scores, links, reading aloud, exports |
| `src/data` | Browser storage and the sample vaults |
| `src/lib/ai` | Every AI job, its prompt, and who runs it |
| `api`, `server` | The AI routes and their limits |
| `ai-server` | Gemma on Modal |

[docs/decisions.md](docs/decisions.md) explains why things are built this way.
[docs/submission/code-walkthrough.md](docs/submission/code-walkthrough.md) is a
10-minute tour of the code.

## AI use

- **While building:** Claude Code (Anthropic) helped write the design, the code,
  the tests and the text and cards of both sample vaults.
- **Inside the app:** Gemma 4, an open model we run on Modal, writes the notes,
  the flashcards and the simpler explanations. AI can be wrong, so every paragraph
  shows the page it came from.
  In Settings a student can pick another AI. The small ones that run in the browser
  are Qwen3.5 2B and 0.8B (Apache 2.0), through wllama. "Read to me" uses the voices of the browser.

We looked at apps on Mobbin for layout ideas. The visual design is our own.

An earlier prototype was made with MeDo. None of its code or design is used in
this repository.
