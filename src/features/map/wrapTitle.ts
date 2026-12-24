const MAX_LINES = 3

/** SVG text doesn't wrap by itself, so this splits a title into lines that fit a bubble. */
export function wrapTitle(title: string, maxChars: number): string[] {
  const lines: string[] = []
  for (const word of title.split(' ').map((word) => shorten(word, maxChars))) {
    const longer = `${lines.at(-1)} ${word}`
    if (lines.length > 0 && longer.length <= maxChars) lines[lines.length - 1] = longer
    else lines.push(word)
  }
  if (lines.length <= MAX_LINES) return lines
  return [...lines.slice(0, MAX_LINES - 1), shorten(`${lines[MAX_LINES - 1]}…`, maxChars)]
}

const shorten = (text: string, maxChars: number) => (text.length <= maxChars ? text : `${text.slice(0, maxChars - 1)}…`)
