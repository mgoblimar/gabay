# Gabay

**Your study guide that reads with you.**

Gabay turns lecture notes and slides into a linked study vault with flashcards
inside each note. When you miss a card, it asks why and takes you back to the
paragraph that answers it.

Built for Cosmo Hacks (College division), theme "Tech for Student & Community
Life".

**Try it:** https://gabay-theta.vercel.app

> **Status:** The vault and flashcards work. The weak topics map, reading
> tools and exports come next. See
> [docs/design.md](docs/design.md).

## What works now

- Turn a PDF, a .pptx or pasted text into linked notes, one per topic
- Every note shows the file and page it came from
- Every note gets flashcards. Good brings a card back after 1, 2, then 4 days
- Miss a card and Gabay asks why, then shows the paragraph that answers it
- Computer Science and Nursing modes, with a sample vault for each
- Notes stay in your browser. No account needed
- Works with a keyboard and on a phone

The AI sleeps when nobody is using it, so the first build after a quiet spell can
take a few minutes to start. The sample vaults open right away.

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
npm test            # unit tests
npm run typecheck
npm run e2e         # full run in Chrome, laptop and phone sizes
```

## How it is organized

| Folder | What is in it |
|---|---|
| `src/features` | One folder per screen |
| `src/lib` | Plain logic: the card schedule, links, titles, reading files |
| `src/data` | Browser storage and the sample vaults |
| `api`, `server` | The three AI routes, their prompts and limits |
| `ai-server` | Gemma on Modal |

[docs/decisions.md](docs/decisions.md) explains why things are built this way.

## AI use

- **While building:** Claude Code (Anthropic) helped write the design, the code,
  the tests and the text and cards of both sample vaults.
- **Inside the app:** Gemma 4, an open model we run on Modal, writes the notes
  and flashcards. Simpler explanations are planned.

We looked at apps on Mobbin for layout ideas. The visual design is our own.

An earlier prototype was made with MeDo. None of its code or design is used in
this repository.
