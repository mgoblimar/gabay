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
