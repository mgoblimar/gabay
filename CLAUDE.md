# Gabay

Judge every change by one question: does it help a tired student the week before an exam?
State and next steps: `docs/handoff.md`. Bug reports: find the screen in `FEATURES.md`.

## Ask first
- Before every push. A push to `main` goes live on https://gabay-theta.vercel.app.
- Before using hosted AI credits, or installing anything outside the project.

## Never
- Put the hosted key in browser code. Hosted calls go through `api/`. Keys for "My own
  server" stay in the browser. Never print or commit `.env`.
- Show or commit a professor's slides. Use original text.
- Make the samples, reviews, map or exports need an AI.

## Working here
- Write the failing test first. Small commits (`feat:`, `fix:`, `docs:`), no attribution lines.
- `npm run check` before each commit. After a visible change, `npm run look` and open the
  pictures it saves. `npm run e2e` before asking to push.
- A lint rule that blocks you is a decision, not an obstacle. Don't disable it without asking.
- Plain words in the app and in reports. Say what was not tested.
