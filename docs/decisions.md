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
